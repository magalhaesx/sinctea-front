import { ErroServico } from '@sinctea/compartilhado'
import {
  ENTIDADE_SUPERVISAO, ESCRITA_EXIGE_EQUIPE, FORA_DA_EQUIPE, SO_LEITURA_NA_SUPERVISAO, fimDaSupervisao,
  inicioDaJanelaDaSupervisao, motivoDaConcessao,
} from '@sinctea/compartilhado/dominio/supervisao'
import { Negacao, SEM_PERMISSAO } from '../acesso/negacao.js'
import type { ServicoBanco } from '../banco/servico-banco.js'
import type { SessaoServidor, SupervisaoVigente } from '../http/tipos-http.js'
import { exigirUuid } from '../http/validacao.js'

/**
 * Alcance clinico (docs/07, D7; item 27), o mesmo de src/servicos/mock/acesso.ts.
 *
 * O profissional da clinica e a coordenacao alcancam os pacientes de cuja
 * equipe fazem parte: a autoridade e da equipe, e nao do perfil. Fora dela, a
 * coordenacao
 *  - le com a supervisao vigente: o motivo escrito, a concessao na trilha, 8
 *    horas, so leitura (POST /api/pacientes/:id/supervisao);
 *  - le e decide, sem motivo, o plano que aguarda validacao (tela 12).
 * Responsavel, professor e administrador nunca alcancam dado clinico (regra 3).
 */

const daClinica = (sessao: SessaoServidor) => sessao.perfilAtivo === 'TERAPEUTA' || sessao.perfilAtivo === 'COORDENADOR'

/** Quem pede e da equipe do paciente, com um perfil da clinica. E o alcance das listas. */
export function daEquipe(sessao: SessaoServidor, equipeIds: string[]): boolean {
  return daClinica(sessao) && equipeIds.includes(sessao.usuario.id)
}

/** A concessao de supervisao de quem pede para o paciente, se ainda vale. */
export async function supervisaoVigente(
  banco: ServicoBanco, usuarioId: string, pacienteId: string, agora = new Date(),
): Promise<Omit<SupervisaoVigente, 'pacienteId'> | null> {
  const linha = await banco.registroAuditoria.findFirst({
    where: {
      acao: 'CONCESSAO_ACESSO', entidade: ENTIDADE_SUPERVISAO, usuarioId, pacienteId, perfil: 'COORDENADOR',
      ocorridoEm: { gt: inicioDaJanelaDaSupervisao(agora), lte: agora },
    },
    orderBy: [{ ocorridoEm: 'desc' }, { id: 'desc' }],
  })
  if (!linha) return null
  return { concedidaEm: linha.ocorridoEm, ate: fimDaSupervisao(linha.ocorridoEm), motivo: motivoDaConcessao(linha.detalhe) }
}

export interface OpcoesDoAlcance {
  /**
   * A operacao so le. A coordenacao fora da equipe passa com a supervisao
   * vigente. Sem isto, e escrita, que exige a equipe: esquecer de marcar uma
   * leitura nega a coordenacao, e nunca deixa escrever.
   */
  leitura?: boolean
  /** Tela 12: a coordenacao le e decide o plano que aguarda validacao, sem motivo. */
  validacao?: (pacienteId: string) => boolean | Promise<boolean>
}

/**
 * O paciente, se existe e se quem pede o alcanca para esta operacao. A
 * negativa leva o paciente para a trilha; a da coordenacao sem supervisao sai
 * com o motivo SUPERVISAO_NECESSARIA, para a tela pedir o motivo do acesso.
 * Lido com supervisao, a sessao da requisicao fica marcada, e a trilha da
 * leitura diz "(supervisão)".
 */
export async function exigirPacienteClinico(
  banco: ServicoBanco, sessao: SessaoServidor, pacienteId: string, opcoes: OpcoesDoAlcance = {},
) {
  const id = exigirUuid(pacienteId, 'Paciente')
  const paciente = await banco.paciente.findUnique({ where: { id }, include: { equipe: true } })
  if (!paciente) throw new ErroServico('NAO_ENCONTRADO', 'Paciente não encontrado.')
  if (daEquipe(sessao, paciente.equipe.map((e) => e.profissionalId))) return paciente
  if (sessao.perfilAtivo !== 'COORDENADOR') {
    throw new Negacao(SEM_PERMISSAO, { pacienteId: id, detalhe: 'Paciente fora do alcance do perfil.' })
  }
  if (opcoes.validacao && await opcoes.validacao(id)) return paciente
  const supervisao = await supervisaoVigente(banco, sessao.usuario.id, id)
  if (supervisao && opcoes.leitura) {
    sessao.supervisao = { pacienteId: id, ...supervisao }
    return paciente
  }
  if (supervisao) {
    throw new Negacao(SO_LEITURA_NA_SUPERVISAO, { pacienteId: id, detalhe: 'Escrita durante a supervisão: escrever exige estar na equipe.' })
  }
  if (!opcoes.leitura) throw new Negacao(ESCRITA_EXIGE_EQUIPE, { pacienteId: id, detalhe: 'Escrita fora da equipe do paciente.' })
  throw new Negacao(FORA_DA_EQUIPE, { pacienteId: id, detalhe: 'Fora da equipe, sem supervisão vigente.' }, 'SUPERVISAO_NECESSARIA')
}

/** So leitura: o atalho das rotas que nao escrevem. */
export const lerPacienteClinico = (banco: ServicoBanco, sessao: SessaoServidor, pacienteId: string, opcoes: Omit<OpcoesDoAlcance, 'leitura'> = {}) =>
  exigirPacienteClinico(banco, sessao, pacienteId, { ...opcoes, leitura: true })
