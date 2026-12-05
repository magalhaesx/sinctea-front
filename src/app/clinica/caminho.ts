import { useEffect, useState } from 'react'
import { servicos } from '../../servicos'
import type { ItemDoCaminho } from '../LayoutApp'

/**
 * A trilha das telas do paciente: Pacientes › nome do paciente › tela (item 7).
 * Cada passo e um link de volta.
 */
export const PACIENTES: ItemDoCaminho = { rotulo: 'Pacientes', para: '/app/clinica/pacientes' }

export const doPaciente = (pacienteId: string, nome: string | null): ItemDoCaminho =>
  ({ rotulo: nome ?? 'Paciente', para: `/app/clinica/pacientes/${pacienteId}` })

/**
 * O nome do paciente, para a trilha das telas que nao o carregam. E a leitura
 * da ficha, e entra na trilha de auditoria como ela (regra 6). Enquanto nao
 * chega, ou se a leitura falhar, a trilha diz "Paciente". Sem paciente (o
 * filtro vazio da tela 13), nao le nada.
 */
export function usarNomeDoPaciente(pacienteId: string): string | null {
  return usarNome(pacienteId, (id) => servicos.pacientes.obter(id).then((p) => p.nome))
}

/**
 * O nome pela lista de pacientes, e nao pela ficha: a coordenacao ve a lista
 * de todos, mas abre a ficha de fora da equipe so com supervisao (item 27). E
 * o nome do filtro "Paciente" da tela 13.
 */
export function usarNomeNaLista(pacienteId: string): string | null {
  return usarNome(pacienteId, (id) => servicos.pacientes.listar({ id, porPagina: 1 }).then((p) => p.itens[0]?.nome ?? null))
}

function usarNome(pacienteId: string, ler: (id: string) => Promise<string | null>): string | null {
  const [nome, setNome] = useState<string | null>(null)
  useEffect(() => {
    let ativo = true
    setNome(null)
    if (!pacienteId) return
    ler(pacienteId)
      .then((nome) => { if (ativo) setNome(nome) })
      .catch(() => { /* a tela mostra o proprio erro; a trilha fica com "Paciente" */ })
    return () => { ativo = false }
  }, [pacienteId])
  return nome
}
