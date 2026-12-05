import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Aviso } from '../ui/Aviso'
import { Botao } from '../ui/Botao'
import { Campo } from '../ui/Campo'
import { Cartao } from '../ui/Cartao'
import { Titulo } from '../ui/Titulo'
import { usarPreferencias, type Preferencias } from '../contexto/Preferencias'
import { usarSessao } from '../contexto/Sessao'
import { ErroServico, servicos, type DadosProfissionais, type Perfil } from '../servicos'
import { Tela } from './LayoutApp'
import { AREA_DO_PERFIL, NOME_DO_PERFIL, PAINEL_DO_PERFIL, papelNaTela } from './perfis'
import { ORDEM_DE_ENTRADA } from '@sinctea/compartilhado/dominio/perfis'

/**
 * Tela 21 · Perfil e preferências · /app/conta
 *
 * Dados da conta, troca do perfil ativo quando ha mais de um, preferencias
 * sensoriais persistidas e sair.
 *
 * Especialidade e registro no conselho se editam aqui, e nao na tela de
 * administracao: quem responde pelo registro e quem o possui. Sem ele
 * preenchido, o relatorio de evolucao (UC09) nao e emitido — o documento
 * clinico carrega a identificacao de quem assina.
 */

const PREFERENCIAS: { chave: keyof Preferencias; rotulo: string; efeito: string }[] = [
  { chave: 'textoMaior', rotulo: 'Texto maior', efeito: 'Amplia todo o texto em 22%, sem quebrar o leiaute.' },
  { chave: 'altoContraste', rotulo: 'Alto contraste', efeito: 'Troca as cores por um conjunto de contraste mais alto.' },
  { chave: 'semAnimacao', rotulo: 'Reduzir animação', efeito: 'Zera as transições e as animações da interface.' },
]

export function Conta() {
  const { usuario, perfilAtivo, especialidade, trocarPerfil, sair } = usarSessao()
  const prefs = usarPreferencias()
  const navegar = useNavigate()
  const [aviso, setAviso] = useState<string | null>(null)
  const [trocando, setTrocando] = useState(false)

  const [dados, setDados] = useState<DadosProfissionais | null>(null)
  const [formulario, setFormulario] = useState<DadosProfissionais>({ especialidade: '', registroConselho: '' })
  const [salvando, setSalvando] = useState(false)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [recado, setRecado] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    servicos.usuarios.meusDadosProfissionais()
      .then((d) => {
        if (!ativo) return
        setDados(d)
        if (d) setFormulario(d)
      })
      .catch(() => { if (ativo) setDados(null) })
    return () => { ativo = false }
  }, [])

  const salvarDados = async (evento: FormEvent) => {
    evento.preventDefault()
    setErros({})
    setRecado(null)
    setSalvando(true)
    try {
      const atualizado = await servicos.usuarios.atualizarMeusDadosProfissionais(formulario)
      setDados(atualizado)
      setRecado('Dados atualizados. Eles vão impressos nos relatórios que você emitir.')
    } catch (e) {
      const erro = e as ErroServico
      setErros(erro instanceof ErroServico && Object.keys(erro.campos).length > 0
        ? erro.campos
        : { geral: (erro as Error).message ?? 'Não foi possível salvar agora.' })
    } finally {
      setSalvando(false)
    }
  }

  if (!usuario || !perfilAtivo) return null

  const campoTexto = 'min-h-11 w-full min-w-0 rounded-lg border-2 border-linha bg-sup px-3 py-2.5 text-tinta'

  const trocar = async (perfil: Perfil) => {
    setTrocando(true)
    try {
      await trocarPerfil(perfil)
      setAviso(`Perfil ativo agora: ${NOME_DO_PERFIL[perfil]}.`)
    } catch {
      setAviso('Não foi possível trocar de perfil agora. Tente de novo em alguns segundos.')
    } finally {
      setTrocando(false)
    }
  }

  const encerrar = async () => {
    await sair()
    navegar('/app/entrar', { replace: true })
  }

  return (
    <Tela
      area={AREA_DO_PERFIL[perfilAtivo]}
      nome={usuario.nome}
      papel={papelNaTela(perfilAtivo, especialidade)}
      caminho={['Apoio', 'Perfil e preferências']}
    >
      <Titulo sub="Seus dados, o perfil com que você está trabalhando e o ajuste da interface">
        Perfil e preferências
      </Titulo>

      {/* Item 11: em tela larga, os cartoes em duas colunas, na mesma ordem. */}
      <div className="grid items-start gap-4 [&>*]:min-w-0 lg:grid-cols-2">
      <Cartao>
        <h2 className="text-lg font-bold">Dados da conta</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
          <dt className="font-bold">Nome</dt><dd>{usuario.nome}</dd>
          <dt className="font-bold">E-mail</dt><dd className="break-words">{usuario.email}</dd>
          <dt className="font-bold">Perfis</dt>
          <dd>{usuario.perfis.map((p) => NOME_DO_PERFIL[p]).join(' · ')}</dd>
        </dl>
      </Cartao>

      {dados && (
        <Cartao>
          <h2 className="text-lg font-bold">Dados profissionais</h2>
          <p className="mt-1 max-w-[65ch] text-sm text-tinta2">
            Vão impressos no relatório de evolução que você emitir, com o seu nome. Sem o registro
            no conselho preenchido, o relatório não é emitido — o documento precisa identificar
            quem o assina.
          </p>
          <form onSubmit={(e) => void salvarDados(e)} className="mt-3 flex flex-col gap-3">
            <Campo id="especialidade" rotulo="Especialidade">
              <input
                id="especialidade"
                className={campoTexto}
                value={formulario.especialidade}
                onChange={(e) => setFormulario((f) => ({ ...f, especialidade: e.target.value }))}
                aria-invalid={erros.especialidade ? true : undefined}
              />
            </Campo>
            {erros.especialidade && <p className="text-sm font-bold text-cr">{erros.especialidade}</p>}

            <Campo id="registro" rotulo="Registro no conselho" dica="Como ele aparece no documento: CRFa 1001, CRP 06/1234.">
              <input
                id="registro"
                className={campoTexto}
                value={formulario.registroConselho}
                onChange={(e) => setFormulario((f) => ({ ...f, registroConselho: e.target.value }))}
                aria-invalid={erros.registroConselho ? true : undefined}
              />
            </Campo>
            {erros.registroConselho && <p className="text-sm font-bold text-cr">{erros.registroConselho}</p>}

            <div>
              <Botao area={AREA_DO_PERFIL[perfilAtivo]} type="submit" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar dados profissionais'}
              </Botao>
            </div>
          </form>

          <div aria-live="polite" className="mt-3">
            {recado && <Aviso tom="ok" titulo="Pronto">{recado}</Aviso>}
            {erros.geral && <Aviso tom="cr" titulo="Não foi possível salvar">{erros.geral}</Aviso>}
          </div>
        </Cartao>
      )}

      <Cartao>
        <h2 className="text-lg font-bold">Perfil ativo</h2>
        {usuario.perfis.length > 1 ? (
          <>
            <p className="mt-1 max-w-[65ch] text-sm text-tinta2">
              Você tem mais de um perfil. Ao entrar, a conta abre no de menor alcance: o profissional da clínica antes
              da coordenação. O perfil ativo define as telas que aparecem no menu, e a troca é aqui.
            </p>
            <fieldset className="mt-3 flex flex-col gap-2" disabled={trocando}>
              <legend className="sr-only">Escolha o perfil ativo</legend>
              {[...usuario.perfis].sort((a, b) => ORDEM_DE_ENTRADA.indexOf(a) - ORDEM_DE_ENTRADA.indexOf(b)).map((perfil) => (
                <label
                  key={perfil}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-linha bg-sup px-3 py-2"
                >
                  <input
                    type="radio"
                    name="perfil"
                    className="h-5 w-5"
                    checked={perfil === perfilAtivo}
                    onChange={() => void trocar(perfil)}
                  />
                  <span className="font-bold">{NOME_DO_PERFIL[perfil]}</span>
                </label>
              ))}
            </fieldset>
            <p className="mt-3">
              <Botao
                variante="secundaria"
                area={AREA_DO_PERFIL[perfilAtivo]}
                onClick={() => navegar(PAINEL_DO_PERFIL[perfilAtivo])}
              >
                Ir para o painel de {NOME_DO_PERFIL[perfilAtivo].toLowerCase()}
              </Botao>
            </p>
          </>
        ) : (
          <p className="mt-1 text-[15px]">
            Sua conta tem um perfil: <b>{NOME_DO_PERFIL[perfilAtivo]}</b>.
          </p>
        )}
        <p role="status" aria-live="polite" className="mt-3 text-sm text-tinta2">{aviso}</p>
      </Cartao>

      <Cartao>
        <h2 className="text-lg font-bold">Preferências de leitura</h2>
        <p className="mt-1 max-w-[65ch] text-sm text-tinta2">
          Ficam guardadas neste aparelho e valem para todas as telas, inclusive a de entrada.
        </p>
        <ul className="mt-3 flex flex-col gap-2">
          {PREFERENCIAS.map(({ chave, rotulo, efeito }) => (
            <li key={chave}>
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-linha bg-sup px-3 py-2.5">
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5"
                  checked={prefs[chave]}
                  onChange={() => prefs.alternar(chave)}
                />
                <span>
                  <span className="block font-bold">{rotulo}</span>
                  <span className="block text-sm text-tinta2">{efeito}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </Cartao>

      <Cartao>
        <h2 className="text-lg font-bold">Sair</h2>
        <p className="mt-1 text-sm text-tinta2">
          Encerra a sessão neste aparelho. Nada do que você registrou se perde.
        </p>
        <p className="mt-3"><Botao variante="secundaria" area={AREA_DO_PERFIL[perfilAtivo]} onClick={encerrar}>Sair da conta</Botao></p>
      </Cartao>
      </div>
    </Tela>
  )
}
