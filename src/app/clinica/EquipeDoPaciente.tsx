import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Aviso } from '../../ui/Aviso'
import { Botao } from '../../ui/Botao'
import { Campo } from '../../ui/Campo'
import { EstadoCarregando } from '../../ui/EstadoCarregando'
import { EstadoErro } from '../../ui/EstadoErro'
import { Etiqueta } from '../../ui/Etiqueta'
import { usarSessao } from '../../contexto/Sessao'
import { comEspecialidade } from '../perfis'
import { ErroServico, servicos, type MembroDaEquipe, type Profissional } from '../../servicos'

/**
 * A equipe do paciente, gerida pela coordenacao (item 27): na tela 4, pela
 * acao "Equipe" de cada linha, e na ficha (tela 5). Nao exige supervisao e nao
 * mostra nada clinico — so nome e especialidade. "Incluir profissional" traz os
 * profissionais da clinica ativos de fora da equipe, sem a propria
 * coordenacao; "Retirar da equipe" nao aparece para o responsavel pelo caso.
 * Quem sai perde o acesso no pedido seguinte.
 */

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'pronto'; membros: MembroDaEquipe[]; candidatos: Profissional[] }
  | { tipo: 'erro'; erro: unknown }

export function EquipeDoPaciente({ pacienteId, nomeDoPaciente, aoMudar }: {
  pacienteId: string
  nomeDoPaciente: string
  aoMudar?: () => void
}) {
  const { usuario } = usarSessao()
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' })
  const [tentativa, setTentativa] = useState(0)
  const [escolhido, setEscolhido] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const regiao = useRef<HTMLDivElement>(null)
  const idDoSeletor = useId()

  useEffect(() => {
    let ativo = true
    Promise.all([servicos.pacientes.listarEquipe(pacienteId), servicos.profissionais.listar({ porPagina: 100 })])
      .then(([membros, profissionais]) => {
        if (!ativo) return
        const naEquipe = new Set(membros.map((m) => m.id))
        const candidatos = profissionais.itens.filter((p) =>
          p.ativo && p.perfis.includes('TERAPEUTA') && !naEquipe.has(p.id) && p.id !== usuario?.id)
        setEstado({ tipo: 'pronto', membros, candidatos })
        setEscolhido((atual) => (candidatos.some((c) => c.id === atual) ? atual : ''))
      })
      .catch((e) => { if (ativo) setEstado({ tipo: 'erro', erro: e }) })
    return () => { ativo = false }
  }, [pacienteId, tentativa, usuario?.id])

  const depois = (mensagem: string) => {
    setAviso(mensagem)
    setTentativa((t) => t + 1)
    aoMudar?.()
    regiao.current?.focus()
  }

  const falhou = (e: unknown) => {
    setErro(e instanceof ErroServico ? (Object.values(e.campos)[0] ?? e.message) : 'Não foi possível concluir agora. Tente de novo em alguns segundos.')
    regiao.current?.focus()
  }

  const incluir = async (evento: FormEvent, candidatos: Profissional[]) => {
    evento.preventDefault()
    setAviso(null); setErro(null)
    const alvo = candidatos.find((c) => c.id === escolhido)
    if (!alvo) { setErro('Escolha o profissional que vai entrar na equipe.'); return }
    setOcupado(true)
    try {
      await servicos.pacientes.incluirNaEquipe(pacienteId, alvo.id)
      setEscolhido('')
      depois(`${alvo.nome} entrou na equipe de ${nomeDoPaciente}.`)
    } catch (e) {
      falhou(e)
    } finally {
      setOcupado(false)
    }
  }

  const retirar = async (membro: MembroDaEquipe) => {
    setAviso(null); setErro(null)
    setOcupado(true)
    try {
      await servicos.pacientes.retirarDaEquipe(pacienteId, membro.id)
      depois(`${membro.nome} saiu da equipe de ${nomeDoPaciente} e perde o acesso no próximo pedido.`)
    } catch (e) {
      falhou(e)
    } finally {
      setOcupado(false)
    }
  }

  if (estado.tipo === 'carregando') return <EstadoCarregando forma="lista" linhas={3} rotulo="Carregando a equipe do paciente" />
  if (estado.tipo === 'erro') {
    return <EstadoErro erro={estado.erro} oQue="a equipe do paciente" nivel={3} aoTentarDeNovo={() => setTentativa((t) => t + 1)} />
  }
  const campo = 'min-h-11 w-full min-w-0 max-w-md rounded-lg border-2 border-linha bg-sup px-3 py-2.5 text-tinta'
  return (
    <div className="mt-3 flex flex-col gap-4">
      <ul className="grid gap-2 [&>*]:min-w-0 lg:grid-cols-2 2xl:grid-cols-3">
        {estado.membros.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-linha bg-sup px-3 py-2.5">
            <span>
              <b>{m.nome}</b>
              <span className="block text-sm text-tinta2">{m.especialidade}</span>
            </span>
            {m.responsavelPeloCaso
              ? <Etiqueta tom="ok" simbolo="✓">Responsável pelo caso</Etiqueta>
              : (
                <Botao area="cli" variante="secundaria" disabled={ocupado} onClick={() => void retirar(m)}>
                  Retirar da equipe<span className="sr-only">: {m.nome}</span>
                </Botao>
              )}
          </li>
        ))}
      </ul>

      <div ref={regiao} tabIndex={-1} aria-live="polite" className="flex flex-col gap-3">
        {aviso && <Aviso tom="ok" titulo="Pronto">{aviso}</Aviso>}
        {erro && <Aviso tom="cr" titulo="Não foi possível concluir">{erro}</Aviso>}
      </div>

      {estado.candidatos.length === 0 ? (
        <p className="max-w-[65ch] text-sm text-tinta2">
          Todos os profissionais da clínica ativos já estão na equipe. A coordenação não se inclui: outra pessoa da
          coordenação faz a inclusão.
        </p>
      ) : (
        <form onSubmit={(e) => void incluir(e, estado.candidatos)} noValidate className="flex flex-wrap items-end gap-3">
          <Campo id={idDoSeletor} rotulo="Incluir profissional" dica="Profissionais da clínica ativos, de fora da equipe.">
            <select id={idDoSeletor} className={campo} value={escolhido} aria-describedby={`${idDoSeletor}-dica`}
              onChange={(e) => setEscolhido(e.target.value)}>
              <option value="">Escolha o profissional</option>
              {estado.candidatos.map((c) => <option key={c.id} value={c.id}>{comEspecialidade(c)}</option>)}
            </select>
          </Campo>
          <Botao area="cli" type="submit" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Incluir'}</Botao>
        </form>
      )}
    </div>
  )
}
