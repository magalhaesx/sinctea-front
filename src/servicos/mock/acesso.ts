import type { Paciente } from '@sinctea/compartilhado'
import {
  ENTIDADE_SUPERVISAO, ESCRITA_EXIGE_EQUIPE, FORA_DA_EQUIPE, SO_LEITURA_NA_SUPERVISAO, fimDaSupervisao,
  inicioDaJanelaDaSupervisao, motivoDaConcessao,
} from '@sinctea/compartilhado/dominio/supervisao'
import { banco, exigirSessao, naoEncontrado, negar, relogio, type SessaoServidor } from './infra'

/**
 * Regras de alcance por perfil, aplicadas pelo "servidor" simulado, as mesmas
 * de servidor/src/clinica/alcance.ts (item 27). O profissional da clinica e a
 * coordenacao alcancam os pacientes de cuja equipe fazem parte; fora dela, a
 * coordenacao le com a supervisao vigente e le e decide o plano que aguarda
 * validacao. O responsavel alcanca apenas os proprios filhos. Professor e
 * administrador nunca alcancam dado clinico.
 */

/** Quem pede e da equipe do paciente, com um perfil da clinica. E o alcance das listas. */
export function daEquipe(sessao: SessaoServidor, paciente: Paciente): boolean {
  return (sessao.perfilAtivo === 'TERAPEUTA' || sessao.perfilAtivo === 'COORDENADOR') &&
    paciente.equipeIds.includes(sessao.usuario.id)
}

export function ehResponsavelDe(sessao: SessaoServidor, paciente: Paciente): boolean {
  return sessao.perfilAtivo === 'RESPONSAVEL' &&
    banco.vinculosFamiliares.some((v) => v.pacienteId === paciente.id && v.responsavelId === sessao.usuario.id)
}

function buscarPaciente(pacienteId: string): Paciente {
  return banco.pacientes.find((p) => p.id === pacienteId) ?? naoEncontrado('Paciente')
}

/** A concessao de supervisao de quem pede para o paciente, se ainda vale: a linha mais recente da trilha. */
export function supervisaoVigente(usuarioId: string, pacienteId: string): NonNullable<SessaoServidor['supervisao']> | null {
  const agora = relogio.agora()
  const desde = inicioDaJanelaDaSupervisao(agora).toISOString()
  const linha = banco.auditoria
    .filter((r) => r.acao === 'CONCESSAO_ACESSO' && r.entidade === ENTIDADE_SUPERVISAO && r.usuarioId === usuarioId &&
      r.pacienteId === pacienteId && r.perfil === 'COORDENADOR' && r.ocorridoEm > desde && r.ocorridoEm <= agora.toISOString())
    .sort((a, b) => b.ocorridoEm.localeCompare(a.ocorridoEm))[0]
  if (!linha) return null
  return { pacienteId, concedidaEm: linha.ocorridoEm, ate: fimDaSupervisao(linha.ocorridoEm).toISOString(), motivo: motivoDaConcessao(linha.detalhe) }
}

export interface OpcoesDoAlcance {
  /** A operacao so le: a coordenacao de fora passa com a supervisao. Sem isto, e escrita, que exige a equipe. */
  leitura?: boolean
  /** Tela 12: a coordenacao le e decide o plano que aguarda validacao, sem motivo. */
  validacao?: (paciente: Paciente) => boolean
}

/** Acesso a dado clinico do paciente. A negacao entra na auditoria. */
export function exigirPacienteClinico(
  pacienteId: string, entidade: string, opcoes: OpcoesDoAlcance = {},
): { sessao: SessaoServidor; paciente: Paciente } {
  const sessao = exigirSessao()
  const paciente = buscarPaciente(pacienteId)
  if (daEquipe(sessao, paciente)) return { sessao, paciente }
  if (sessao.perfilAtivo !== 'COORDENADOR') {
    negar(sessao, { entidade, pacienteId, detalhe: 'Paciente fora do alcance do perfil.' })
  }
  if (opcoes.validacao?.(paciente)) return { sessao, paciente }
  const supervisao = supervisaoVigente(sessao.usuario.id, paciente.id)
  if (supervisao && opcoes.leitura) return { sessao: { ...sessao, supervisao }, paciente }
  if (supervisao) {
    negar(sessao, { entidade, pacienteId, detalhe: 'Escrita durante a supervisão: escrever exige estar na equipe.' }, SO_LEITURA_NA_SUPERVISAO)
  }
  if (!opcoes.leitura) negar(sessao, { entidade, pacienteId, detalhe: 'Escrita fora da equipe do paciente.' }, ESCRITA_EXIGE_EQUIPE)
  return negar(sessao, { entidade, pacienteId, detalhe: 'Fora da equipe, sem supervisão vigente.' }, FORA_DA_EQUIPE, 'SUPERVISAO_NECESSARIA')
}

/** So leitura: o atalho das operacoes que nao escrevem. */
export const lerPacienteClinico = (pacienteId: string, entidade: string, opcoes: Omit<OpcoesDoAlcance, 'leitura'> = {}) =>
  exigirPacienteClinico(pacienteId, entidade, { ...opcoes, leitura: true })

/** Acesso do responsavel aos dados do proprio filho. */
export function exigirPacienteDaFamilia(pacienteId: string, entidade: string): { sessao: SessaoServidor; paciente: Paciente } {
  const sessao = exigirSessao()
  const paciente = buscarPaciente(pacienteId)
  if (!ehResponsavelDe(sessao, paciente)) {
    negar(sessao, { entidade, pacienteId, detalhe: 'Responsável não vinculado ao paciente.' })
  }
  return { sessao, paciente }
}

/**
 * Ampliar o acesso de quem esta fora da clinica exige autoridade legal sobre a
 * crianca (regra 1; LGPD, art. 14, § 1º). Quem decide e o `responsavelLegal`
 * do VinculoFamiliar, e nao o perfil: a mesma pessoa pode responder
 * legalmente por um filho e nao por outro.
 */
export function exigirResponsavelLegal(sessao: SessaoServidor, paciente: Paciente, entidade: string): void {
  const legal = banco.vinculosFamiliares.some((v) =>
    v.pacienteId === paciente.id && v.responsavelId === sessao.usuario.id && v.responsavelLegal)
  if (!legal) {
    negar(
      sessao,
      { entidade, pacienteId: paciente.id, detalhe: 'Responsável sem responsabilidade legal pelo paciente.' },
      'Somente o responsável legal pode autorizar o acesso da escola.',
    )
  }
}

/** Para ler: a clinica, pelo alcance clinico, ou a familia do paciente — usado em atividades e consentimentos. */
export function exigirPacienteClinicoOuFamilia(pacienteId: string, entidade: string): { sessao: SessaoServidor; paciente: Paciente } {
  const sessao = exigirSessao()
  const paciente = buscarPaciente(pacienteId)
  if (ehResponsavelDe(sessao, paciente)) return { sessao, paciente }
  if (sessao.perfilAtivo === 'RESPONSAVEL') {
    negar(sessao, { entidade, pacienteId, detalhe: 'Paciente fora do alcance do perfil.' })
  }
  return lerPacienteClinico(pacienteId, entidade)
}
