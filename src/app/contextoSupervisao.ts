import { createContext, useContext } from 'react'
import { diaDoAgendamento, horaEmManaus } from '@sinctea/compartilhado/dominio/agenda'

/**
 * O acesso de supervisao da coordenacao, para as telas clinicas do paciente
 * (item 27). Fora da equipe, a coordenacao le com o motivo escrito, ate `ate`,
 * e so le: cada tela esconde o que escreveria, e o servidor recusa de todo
 * jeito. Nulo: quem pede e da equipe, e nada muda.
 */
export interface Supervisao {
  ate: string
  motivo: string
}

export const ContextoSupervisao = createContext<Supervisao | null>(null)

/** A supervisao vigente do paciente da tela, ou nulo para a equipe. */
export const usarSupervisao = (): Supervisao | null => useContext(ContextoSupervisao)

/**
 * "Acesso de supervisão até 22:15: motivo." O fim e a hora de Manaus; se cair
 * em outro dia, com o dia: "até 02:15 de 06/12".
 */
export function textoDaFaixa({ ate, motivo }: Supervisao, agora = new Date()): string {
  const dia = diaDoAgendamento(ate)
  const outroDia = dia !== diaDoAgendamento(agora)
  const hora = horaEmManaus(ate) + (outroDia ? ` de ${dia.slice(8, 10)}/${dia.slice(5, 7)}` : '')
  return `Acesso de supervisão até ${hora}: ${motivo}`
}
