import { Injectable } from '@nestjs/common'
import { ErroServico, type AcessoDeSupervisao, type AlcanceDoPaciente } from '@sinctea/compartilhado'
import {
  ENTIDADE_SUPERVISAO, JA_DA_EQUIPE, erroDoMotivoDaSupervisao, fimDaSupervisao, inicioDaTransparencia, motivoDaConcessao,
} from '@sinctea/compartilhado/dominio/supervisao'
import { Negacao, SEM_PERMISSAO } from '../acesso/negacao.js'
import { ServicoBanco } from '../banco/servico-banco.js'
import type { SessaoServidor } from '../http/tipos-http.js'
import { exigirUuid } from '../http/validacao.js'
import { daEquipe, lerPacienteClinico } from './alcance.js'

/**
 * O acesso de supervisao da coordenacao (item 27). A concessao nao tem
 * tabela: e a propria linha da trilha de auditoria (CONCESSAO_ACESSO,
 * entidade "Supervisao", com o paciente, quem pediu e o motivo no detalhe),
 * gravada pelo interceptador e imutavel pelo gatilho do banco. Vale 8 horas,
 * so para ler; quem decide se vale e alcance.ts, a cada pedido.
 */
@Injectable()
export class ServicoSupervisao {
  constructor(private readonly banco: ServicoBanco) {}

  /**
   * Como quem pede alcanca o paciente, para a tela saber o que mostrar antes
   * de abrir: a equipe, a supervisao vigente, ou a negativa — da coordenacao,
   * com o motivo SUPERVISAO_NECESSARIA. Nao le dado do paciente.
   */
  async obterAlcance(sessao: SessaoServidor, pacienteId: string): Promise<AlcanceDoPaciente> {
    await lerPacienteClinico(this.banco, sessao, pacienteId)
    const supervisao = sessao.supervisao
    if (!supervisao) return { via: 'EQUIPE' }
    return { via: 'SUPERVISAO', concedidaEm: supervisao.concedidaEm.toISOString(), ate: supervisao.ate.toISOString(), motivo: supervisao.motivo }
  }

  /**
   * So a coordenacao, so para paciente de fora da equipe dela, e so com o
   * motivo. A resposta diz ate quando vale; a linha que o interceptador grava
   * e a concessao. Pedir de novo, com outro motivo, abre outra janela de 8
   * horas: as duas ficam na trilha.
   */
  async pedir(sessao: SessaoServidor, pacienteId: string, motivo: unknown): Promise<AlcanceDoPaciente> {
    const id = exigirUuid(pacienteId, 'Paciente')
    if (sessao.perfilAtivo !== 'COORDENADOR') {
      throw new Negacao(SEM_PERMISSAO, { pacienteId: id, detalhe: 'Acesso de supervisão: só a coordenação pede.' })
    }
    const paciente = await this.banco.paciente.findUnique({ where: { id }, include: { equipe: true } })
    if (!paciente) throw new ErroServico('NAO_ENCONTRADO', 'Paciente não encontrado.')
    if (daEquipe(sessao, paciente.equipe.map((e) => e.profissionalId))) throw new ErroServico('CONFLITO', JA_DA_EQUIPE)
    const texto = typeof motivo === 'string' ? motivo.trim() : ''
    const erro = erroDoMotivoDaSupervisao(texto)
    if (erro) throw new ErroServico('VALIDACAO', erro, { motivo: erro })
    const agora = new Date()
    return { via: 'SUPERVISAO', concedidaEm: agora.toISOString(), ate: fimDaSupervisao(agora).toISOString(), motivo: texto }
  }

  /** Os acessos dos ultimos 30 dias, para a equipe do paciente ver na ficha. */
  async acessosRecentes(pacienteId: string, agora = new Date()): Promise<AcessoDeSupervisao[]> {
    const linhas = await this.banco.registroAuditoria.findMany({
      where: {
        acao: 'CONCESSAO_ACESSO', entidade: ENTIDADE_SUPERVISAO, pacienteId,
        ocorridoEm: { gte: inicioDaTransparencia(agora), lte: agora },
      },
      orderBy: [{ ocorridoEm: 'desc' }, { id: 'desc' }],
    })
    return linhas.map((l) => ({
      coordenador: { id: l.usuarioId, nome: l.usuarioNome ?? 'Coordenação' },
      concedidoEm: l.ocorridoEm.toISOString(),
      ate: fimDaSupervisao(l.ocorridoEm).toISOString(),
      motivo: motivoDaConcessao(l.detalhe),
    }))
  }
}
