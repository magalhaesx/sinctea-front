import type { DataIso } from '../tipos.js'

/**
 * O acesso de supervisao da coordenacao (item 27). A coordenacao alcanca dado
 * clinico so dos pacientes de cuja equipe faz parte, como o profissional da
 * clinica. Fora dela, abre a ficha escrevendo o motivo: a concessao e a
 * propria linha da trilha de auditoria (CONCESSAO_ACESSO, entidade
 * "Supervisao"), imutavel pelo gatilho do banco, e vale 8 horas, so para ler.
 * A equipe do paciente ve, na ficha, quem abriu, quando e por que.
 *
 * O mesmo modulo serve ao mock, ao servidor e a tela: a validacao do motivo,
 * a validade e o texto da trilha de onde o motivo se le de volta.
 */

/** A entidade da linha de concessao na trilha. */
export const ENTIDADE_SUPERVISAO = 'Supervisao'

export const HORAS_DA_SUPERVISAO = 8
const MS_HORA = 3_600_000

/** Quanto tempo a ficha mostra os acessos de supervisao a equipe. */
export const DIAS_DA_TRANSPARENCIA = 30

export const MOTIVO_SUPERVISAO_MINIMO = 10
export const MOTIVO_SUPERVISAO_MAXIMO = 500

export const FORA_DA_EQUIPE = 'Este paciente não é da sua equipe.'
export const SO_LEITURA_NA_SUPERVISAO = 'Durante a supervisão, só leitura. Escrever exige estar na equipe do paciente.'
export const ESCRITA_EXIGE_EQUIPE = 'Escrever exige estar na equipe do paciente.'
export const JA_DA_EQUIPE = 'Este paciente é da sua equipe: o acesso já é seu, sem supervisão.'

/** Erro do campo "Motivo do acesso de supervisão", ou nulo. Conta o texto sem os espacos das pontas. */
export function erroDoMotivoDaSupervisao(motivo: string): string | null {
  const texto = motivo.trim()
  if (texto.length < MOTIVO_SUPERVISAO_MINIMO) {
    return `Escreva o motivo, com pelo menos ${MOTIVO_SUPERVISAO_MINIMO} caracteres: ele fica na trilha de auditoria, e a equipe do paciente o vê.`
  }
  if (texto.length > MOTIVO_SUPERVISAO_MAXIMO) return `O motivo pode ter no máximo ${MOTIVO_SUPERVISAO_MAXIMO} caracteres.`
  return null
}

const PREFIXO_DO_MOTIVO = 'Motivo: '

/** O detalhe da linha de concessao. O motivo vai por ultimo, como foi escrito, para se ler de volta. */
export function detalheDaConcessao(motivo: string): string {
  return `Acesso de supervisão por ${HORAS_DA_SUPERVISAO} horas, só leitura. ${PREFIXO_DO_MOTIVO}${motivo.trim()}`
}

/** O motivo, lido do detalhe da linha de concessao. */
export function motivoDaConcessao(detalhe: string): string {
  const i = detalhe.indexOf(PREFIXO_DO_MOTIVO)
  return i < 0 ? detalhe : detalhe.slice(i + PREFIXO_DO_MOTIVO.length)
}

/** Ate quando vale a concessao feita em `concedidaEm`. */
export function fimDaSupervisao(concedidaEm: DataIso | Date): Date {
  return new Date(new Date(concedidaEm).getTime() + HORAS_DA_SUPERVISAO * MS_HORA)
}

/** A concessao feita depois deste instante ainda vale em `agora`. */
export function inicioDaJanelaDaSupervisao(agora: Date): Date {
  return new Date(agora.getTime() - HORAS_DA_SUPERVISAO * MS_HORA)
}

/** Os acessos que a ficha mostra a equipe: os concedidos depois deste instante. */
export function inicioDaTransparencia(agora: Date): Date {
  return new Date(agora.getTime() - DIAS_DA_TRANSPARENCIA * 24 * MS_HORA)
}

// ---------------------------------------------------------------- A equipe do paciente

export const SO_A_COORDENACAO_GERE_A_EQUIPE = 'Só a coordenação inclui e retira profissionais da equipe.'
export const NAO_SE_INCLUI = 'Você não se inclui na equipe: outra pessoa da coordenação faz a inclusão.'
export const RESPONSAVEL_NAO_SAI = 'O responsável pelo caso não sai da equipe.'
export const ESCOLHA_PROFISSIONAL = 'Escolha um profissional da clínica ativo.'

/** O detalhe da linha da trilha que inclui ou retira alguem da equipe. */
export function detalheDaEquipe(como: 'INCLUSAO' | 'RETIRADA', nome: string, especialidade: string, agendamentosCancelados = 0): string {
  const quem = especialidade ? `${nome} · ${especialidade}` : nome
  if (como === 'INCLUSAO') return `Inclusão na equipe: ${quem}.`
  const cancelados = agendamentosCancelados === 0 ? '' : ` Agendamentos com o paciente cancelados junto: ${agendamentosCancelados}.`
  return `Retirada da equipe: ${quem}.${cancelados}`
}

/** O detalhe da leitura feita durante a supervisao, na trilha: "Ficha do paciente. (supervisão)". */
export function comMarcaDeSupervisao(detalhe: string): string {
  return `${detalhe} (supervisão)`
}
