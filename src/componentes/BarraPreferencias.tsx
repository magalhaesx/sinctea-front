import { useId } from 'react'
import { usarPreferencias, type Preferencias } from '../contexto/Preferencias'

const opcoes: { chave: keyof Preferencias; rotulo: string }[] = [
  { chave: 'textoMaior', rotulo: 'Texto maior' },
  { chave: 'altoContraste', rotulo: 'Alto contraste' },
  { chave: 'semAnimacao', rotulo: 'Reduzir animação' },
]

/**
 * As tres preferencias de leitura, antes e depois de entrar.
 *
 * Em tela estreita (abaixo de sm, 640 px), o rotulo fica numa linha e os tres
 * botoes embaixo, em tres colunas iguais: na linha unica, sobravam dois botoes
 * numa linha e um na outra, desalinhados do rotulo. A partir de sm, tudo numa
 * linha, como antes. `estreita` fixa a grade em qualquer largura: a gaveta do
 * menu e estreita mesmo no computador.
 */
export function BarraPreferencias({ estreita = false }: { estreita?: boolean }) {
  const prefs = usarPreferencias()
  // Um id por barra: a gaveta do menu e a tela de ajuda podem mostrar duas ao mesmo tempo.
  const rotulo = useId()
  const emLinha = !estreita
  return (
    <div className={`flex w-full flex-col gap-2 ${emLinha ? 'sm:w-auto sm:flex-row sm:items-center' : ''}`}>
      <span id={rotulo} className="text-[11px] uppercase tracking-widest text-cromo-tinta2">
        Preferências
      </span>
      <div className={`grid grid-cols-3 gap-2 ${emLinha ? 'sm:flex sm:flex-wrap sm:items-center' : ''}`}>
        {opcoes.map(({ chave, rotulo: texto }) => {
          const ativo = prefs[chave]
          return (
            <button
              key={chave}
              onClick={() => prefs.alternar(chave)}
              aria-pressed={ativo}
              aria-describedby={rotulo}
              className={`min-h-11 min-w-0 rounded-xl border px-2 py-2 text-center text-[13px] leading-tight cursor-pointer ${
                emLinha ? 'sm:min-h-10 sm:rounded-full sm:px-3.5' : ''
              } ${
                ativo
                  ? 'bg-[#7fd6de] text-[#0b2b2f] border-[#7fd6de] font-bold'
                  : 'bg-cromo2 text-cromo-tinta border-cromo-linha'
              }`}
            >
              {ativo ? '✓ ' : ''}{texto}
            </button>
          )
        })}
      </div>
    </div>
  )
}
