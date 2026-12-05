import { Injectable } from '@nestjs/common'
import { ErroServico, type MembroDaEquipe } from '@sinctea/compartilhado'
import { jsonCanonico } from '@sinctea/compartilhado/dominio/hash'
import {
  ESCOLHA_PROFISSIONAL, NAO_SE_INCLUI, RESPONSAVEL_NAO_SAI, SO_A_COORDENACAO_GERE_A_EQUIPE, detalheDaEquipe,
} from '@sinctea/compartilhado/dominio/supervisao'
import { Negacao } from '../acesso/negacao.js'
import { ServicoBanco, type TransacaoBanco } from '../banco/servico-banco.js'
import { porNome } from '../http/paginacao.js'
import type { SessaoServidor } from '../http/tipos-http.js'
import { exigirUuid, exigirValido } from '../http/validacao.js'

/** O que a rota de alteracao entrega a trilha: a lista nova, a anterior e o detalhe. */
export interface EquipeAlterada { resultado: MembroDaEquipe[]; valorAnterior: string; detalhe: string }

const DA_EQUIPE = { equipe: { include: { profissional: { include: { usuario: true } } } } } as const

/**
 * A equipe do paciente, gerida pela coordenacao (item 27). Nao exige
 * supervisao e nao mostra dado clinico: so nome e especialidade de quem esta
 * nela. E a equipe que decide quem alcanca o prontuario (alcance.ts): quem
 * entra alcanca, e quem sai perde o acesso no pedido seguinte.
 *
 * A coordenacao nao se inclui: se pudesse, a supervisao, com o motivo que a
 * equipe ve, deixaria de ser o unico caminho dela ate a ficha de fora — como
 * quem escreveu o plano nao o valida.
 */
@Injectable()
export class ServicoEquipe {
  constructor(private readonly banco: ServicoBanco) {}

  private exigirCoordenacao(sessao: SessaoServidor, pacienteId: string): string {
    const id = exigirUuid(pacienteId, 'Paciente')
    if (sessao.perfilAtivo !== 'COORDENADOR') {
      throw new Negacao(SO_A_COORDENACAO_GERE_A_EQUIPE, { pacienteId: id, detalhe: 'Equipe do paciente: só a coordenação gere.' })
    }
    return id
  }

  private async buscar(tx: TransacaoBanco | ServicoBanco, pacienteId: string) {
    const paciente = await tx.paciente.findUnique({ where: { id: pacienteId }, include: DA_EQUIPE })
    if (!paciente) throw new ErroServico('NAO_ENCONTRADO', 'Paciente não encontrado.')
    return paciente
  }

  async listar(sessao: SessaoServidor, pacienteId: string): Promise<MembroDaEquipe[]> {
    return membros(await this.buscar(this.banco, this.exigirCoordenacao(sessao, pacienteId)))
  }

  async incluir(sessao: SessaoServidor, pacienteId: string, profissionalId: unknown): Promise<EquipeAlterada> {
    const id = this.exigirCoordenacao(sessao, pacienteId)
    const alvo = typeof profissionalId === 'string' && /^[0-9a-f-]{36}$/i.test(profissionalId)
      ? await this.banco.profissional.findUnique({ where: { usuarioId: profissionalId.toLowerCase() }, include: { usuario: true } })
      : null
    // "Profissionais da clinica ativos": a conta ativa com o perfil da clinica.
    if (!alvo || !alvo.usuario.ativo || !alvo.usuario.perfis.includes('TERAPEUTA')) exigirValido({ profissionalId: ESCOLHA_PROFISSIONAL })
    if (alvo!.usuarioId === sessao.usuario.id) throw new ErroServico('CONFLITO', NAO_SE_INCLUI, { profissionalId: NAO_SE_INCLUI })
    return this.banco.$transaction(async (tx) => {
      await travarPaciente(tx, id)
      const antes = await this.buscar(tx, id)
      if (antes.equipe.some((e) => e.profissionalId === alvo!.usuarioId)) {
        throw new ErroServico('CONFLITO', `${alvo!.usuario.nome} já é da equipe deste paciente.`)
      }
      await tx.equipePaciente.create({ data: { pacienteId: id, profissionalId: alvo!.usuarioId } })
      return {
        resultado: membros(await this.buscar(tx, id)),
        valorAnterior: listaAnterior(antes),
        detalhe: detalheDaEquipe('INCLUSAO', alvo!.usuario.nome, alvo!.especialidade),
      }
    })
  }

  /**
   * O responsavel pelo caso nunca sai. Quem sai perde o acesso no pedido
   * seguinte; os agendamentos dele com o paciente sao cancelados junto, porque
   * ninguem mais os iniciaria nem os cancelaria. A sessao que ele deixou em
   * andamento ou pausada fica como esta.
   */
  async retirar(sessao: SessaoServidor, pacienteId: string, profissionalId: string): Promise<EquipeAlterada> {
    const id = this.exigirCoordenacao(sessao, pacienteId)
    const quem = exigirUuid(profissionalId, 'Profissional')
    return this.banco.$transaction(async (tx) => {
      await travarPaciente(tx, id)
      const antes = await this.buscar(tx, id)
      const membro = antes.equipe.find((e) => e.profissionalId === quem)
      if (!membro) throw new ErroServico('NAO_ENCONTRADO', 'Este profissional não é da equipe deste paciente.')
      if (antes.profissionalResponsavelId === quem) throw new ErroServico('CONFLITO', RESPONSAVEL_NAO_SAI)
      await tx.equipePaciente.delete({ where: { pacienteId_profissionalId: { pacienteId: id, profissionalId: quem } } })
      const cancelados = await tx.sessao.updateMany({
        where: { pacienteId: id, profissionalId: quem, situacao: 'AGENDADA' }, data: { situacao: 'CANCELADA' },
      })
      return {
        resultado: membros(await this.buscar(tx, id)),
        valorAnterior: listaAnterior(antes),
        detalhe: detalheDaEquipe('RETIRADA', membro.profissional.usuario.nome, membro.profissional.especialidade, cancelados.count),
      }
    })
  }
}

/** A mesma trava do inicio da sessao: incluir, retirar e iniciar nao se cruzam. */
async function travarPaciente(tx: TransacaoBanco, pacienteId: string): Promise<void> {
  await tx.$queryRaw`SELECT 1 FROM "paciente" WHERE "id" = ${pacienteId}::uuid FOR NO KEY UPDATE`
}

interface ComEquipe {
  profissionalResponsavelId: string
  equipe: Array<{ profissionalId: string; profissional: { especialidade: string; usuario: { nome: string } } }>
}

function membros(paciente: ComEquipe): MembroDaEquipe[] {
  return paciente.equipe
    .map((e) => ({
      id: e.profissionalId, nome: e.profissional.usuario.nome, especialidade: e.profissional.especialidade,
      responsavelPeloCaso: e.profissionalId === paciente.profissionalResponsavelId,
    }))
    .sort(porNome)
}

/** A lista anterior, para a trilha: quem estava, por id e nome, na ordem do nome. */
function listaAnterior(paciente: ComEquipe): string {
  return jsonCanonico({ equipe: membros(paciente).map(({ id, nome }) => ({ id, nome })) })
}
