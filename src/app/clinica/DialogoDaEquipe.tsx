import { useEffect, useId, useRef } from 'react'
import { Botao } from '../../ui/Botao'
import { EquipeDoPaciente } from './EquipeDoPaciente'
import type { PacienteResumo } from '../../servicos'

/**
 * A acao "Equipe" da tela 4 (item 27): a gestao da equipe num dialogo modal,
 * sem abrir a ficha. O <dialog> nativo, aberto com showModal: o resto da
 * pagina fica inerte, o foco fica dentro, e o Esc fecha. Fechado, o foco volta
 * ao botao da linha (quem abriu o passa em aoFechar).
 */
export function DialogoDaEquipe({ paciente, aoFechar }: { paciente: PacienteResumo; aoFechar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const titulo = useId()

  // Sem close() na limpeza: o evento "close" chegaria depois e fecharia o
  // dialogo recem-aberto (o React, no modo estrito, monta o efeito duas vezes).
  // Desmontado, o <dialog> sai do DOM e da camada do topo junto.
  useEffect(() => {
    const d = dialogo.current
    if (d && !d.open) d.showModal()
  }, [])

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={titulo}
      onClose={aoFechar}
      className="m-auto w-[min(100%-2rem,56rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-cromo-linha bg-fundo p-5 text-tinta backdrop:bg-black/50 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={titulo} className="text-xl font-bold leading-tight">Equipe de {paciente.nome}</h2>
          <p className="mt-1 max-w-[65ch] text-sm text-tinta2">
            Quem está na equipe abre a ficha e registra. Quem sai perde o acesso no pedido seguinte. Gerir a equipe não
            abre o prontuário.
          </p>
        </div>
        <Botao area="cli" variante="secundaria" onClick={() => dialogo.current?.close()}>Fechar</Botao>
      </div>
      <EquipeDoPaciente pacienteId={paciente.id} nomeDoPaciente={paciente.nome} />
    </dialog>
  )
}
