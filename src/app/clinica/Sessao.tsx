import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Tela } from '../LayoutApp'
import { PACIENTES, doPaciente, usarNomeDoPaciente } from './caminho'
import { usarSupervisao } from '../contextoSupervisao'
import { dataIsoParaLocal, diaCivilEm } from '@sinctea/compartilhado/dominio/datas'
import { diaDoAgendamento, horaEmManaus, quandoEmManaus, recusaDoInicio } from '@sinctea/compartilhado/dominio/agenda'
import { Aviso } from '../../ui/Aviso'
import { Botao, BotaoLink } from '../../ui/Botao'
import { Campo } from '../../ui/Campo'
import { Cartao } from '../../ui/Cartao'
import { Etiqueta } from '../../ui/Etiqueta'
import { Medidor } from '../../ui/Medidor'
import { Titulo } from '../../ui/Titulo'
import { EstadoCarregando } from '../../ui/EstadoCarregando'
import { EstadoErro } from '../../ui/EstadoErro'
import { EVOLUCAO_MAXIMO, erroDaEvolucao, percentualIndependente } from '@sinctea/compartilhado/dominio/regras'
import { gerarUuidV7 } from '@sinctea/compartilhado/dominio/toque'
import { usarSessao } from '../../contexto/Sessao'
import { fila, usarPendentes } from '../../fila'
import { RecusasDaFila } from '../../fila/RecusasDaFila'
import {
  ErroServico, servicos, type Intensidade, type Objetivo, type RegistroAtividade, type Resultado, type Sessao,
} from '../../servicos'

/**
 * Tela 7 · Registro de sessao · /app/clinica/pacientes/:id/sessao
 * UC04, UC05, UC06
 *
 * Registro rapido, em tablet, com a crianca na frente: alvos grandes, uma
 * decisao por toque e desfazer que diz o que vai desfazer.
 *
 * SEM CONEXAO, SO OS TOQUES (item 22; docs/07, secao 3A). Todo toque do
 * "Como foi esta tentativa?" passa pela fila do aparelho (src/fila): ganha um
 * id e o instante ali, e gravado no IndexedDB e so depois enviado. Sem
 * conexao, o contador e o medidor seguem, com os toques guardados marcados.
 * Iniciar, pausar, encerrar e a ocorrencia ABC precisam de conexao e da fila
 * vazia. A sessao nao tem copia no aparelho, de proposito, para nao guardar
 * dado clinico: reabrir a tela sem conexao nao registra, e a tela diz isso.
 *
 * ENCERRAR EXIGE A EVOLUCAO (Resolucao CFP 001/2009, registro documental). O
 * campo abre vazio e assim fica ate o profissional escrever: nada aqui gera,
 * sugere ou pre-preenche o texto, no mesmo espirito da regra 4.
 *
 * O AGENDAMENTO (item 19b). A agenda da tela 3 abre esta tela com ?sessao=, e
 * ela mostra aquela sessao: a agendada de hoje se inicia com o id dela; a de
 * outro dia, nao. Sem o id, "Iniciar a sessao" inicia o agendamento de hoje
 * de quem esta na sessao para o paciente, se houver — quem decide e o
 * servidor. A pausada se retoma com o id dela, e nao vira outra sessao.
 */

const RESPOSTAS: { valor: Resultado; rotulo: string }[] = [
  { valor: 'INDEPENDENTE', rotulo: 'Independente' },
  { valor: 'AJUDA_GESTUAL', rotulo: 'Com ajuda gestual' },
  { valor: 'AJUDA_FISICA', rotulo: 'Com ajuda física' },
  { valor: 'SEM_RESPOSTA', rotulo: 'Sem resposta' },
]

const INTENSIDADES: { valor: Intensidade; rotulo: string }[] = [
  { valor: 1, rotulo: '1 · leve' },
  { valor: 2, rotulo: '2' },
  { valor: 3, rotulo: '3 · moderada' },
  { valor: 4, rotulo: '4' },
  { valor: 5, rotulo: '5 · intensa' },
]

const ABC_VAZIO = { antecedente: '', comportamento: '', consequencia: '', intensidade: '' }

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'erro'; erro: unknown }
  | { tipo: 'pronto'; objetivos: Objetivo[]; sessao: Sessao | null }

const hora = (iso: string) =>
  dataIsoParaLocal(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** A agendada e a cancelada ainda nao comecaram: nao tem numero, registro nem contagem. */
const comecou = (s: Sessao | null): s is Sessao => !!s && s.situacao !== 'AGENDADA' && s.situacao !== 'CANCELADA'

function descricaoDaSessao(s: Sessao): string {
  if (s.situacao === 'AGENDADA') return `Agendada para ${quandoEmManaus(s.inicioPrevistoEm)} · ${s.local}`
  if (s.situacao === 'CANCELADA') return `Agendamento cancelado · era para ${quandoEmManaus(s.inicioPrevistoEm)}`
  const situacao = s.situacao === 'ENCERRADA' ? 'encerrada' : s.situacao === 'PAUSADA' ? 'pausada' : 'em andamento'
  return `Sessão ${s.numero} · ${situacao}${s.inicio ? ` desde ${hora(s.inicio)}` : ''} · ${s.local}`
}

/**
 * Item 27: lida com a supervisao da coordenacao, a sessao nao se inicia nem se
 * registra — escrever exige estar na equipe. A tela diz isso e leva a ficha,
 * onde o historico de sessoes se le.
 */
export function RegistroSessao() {
  return usarSupervisao() ? <SessaoNaSupervisao /> : <RegistroSessaoDaEquipe />
}

function SessaoNaSupervisao() {
  const { id = '' } = useParams()
  const nomeDoPaciente = usarNomeDoPaciente(id)
  return (
    <Tela area="cli" caminho={['Área clínica', PACIENTES, doPaciente(id, nomeDoPaciente), 'Registro de sessão']}>
      <Titulo>Registro de sessão</Titulo>
      <Aviso tom="at" titulo="Durante a supervisão, só leitura">
        A sessão se inicia e se registra pela equipe do paciente. O histórico de sessões, com a evolução de cada
        uma, está na ficha.
      </Aviso>
      <p>
        <Link to={`/app/clinica/pacientes/${id}`} className="font-bold text-cli-ink underline">Voltar para a ficha</Link>
      </p>
    </Tela>
  )
}

function RegistroSessaoDaEquipe() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const sessaoPedida = params.get('sessao')
  const nomeDoPaciente = usarNomeDoPaciente(id)
  const { usuario } = usarSessao()
  const usuarioId = usuario?.id
  /** Os toques da conta que ainda nao subiram (de qualquer sessao). */
  const pendentes = usarPendentes(usuarioId)
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' })
  const [tentativa, setTentativa] = useState(0)
  const [objetivoId, setObjetivoId] = useState('')
  const [abc, setAbc] = useState(ABC_VAZIO)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [aviso, setAviso] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [online, setOnline] = useState(() => navigator.onLine)
  /** A segunda etapa do encerramento: a evolucao, escrita pelo profissional. */
  const [encerrando, setEncerrando] = useState(false)
  const [evolucao, setEvolucao] = useState('')
  const primeiraResposta = useRef<HTMLButtonElement>(null)
  const campoEvolucao = useRef<HTMLTextAreaElement>(null)
  const botaoEncerrar = useRef<HTMLButtonElement>(null)

  // Aberta a etapa da evolucao, o foco vai para o campo; fechada, volta ao botao.
  useEffect(() => {
    if (encerrando) campoEvolucao.current?.focus()
  }, [encerrando])

  useEffect(() => {
    const mudou = () => setOnline(navigator.onLine)
    window.addEventListener('online', mudou)
    window.addEventListener('offline', mudou)
    return () => { window.removeEventListener('online', mudou); window.removeEventListener('offline', mudou) }
  }, [])

  // O toque que o servidor confirmou entra na sessao, e sai da fila.
  useEffect(() => fila.aoConfirmar((toque, registro) => {
    setEstado((e) => {
      if (e.tipo !== 'pronto' || !e.sessao || e.sessao.id !== toque.sessaoId) return e
      if (e.sessao.registros.some((r) => r.id === registro.id)) return e
      return { ...e, sessao: { ...e.sessao, registros: [...e.sessao.registros, registro] } }
    })
  }), [])

  // Aberta sem conexao, a tela tenta de novo quando ela volta.
  useEffect(() => {
    if (estado.tipo !== 'erro') return undefined
    const deNovo = () => setTentativa((t) => t + 1)
    window.addEventListener('online', deNovo)
    return () => window.removeEventListener('online', deNovo)
  }, [estado.tipo])

  useEffect(() => {
    let ativo = true
    setEstado({ tipo: 'carregando' })
    setAviso(null)
    const carregar = async () => {
      const plano = await servicos.planos.obterPorPaciente(id)
      // A sessao que a agenda pediu, se for deste paciente.
      if (sessaoPedida) {
        const pedida = await servicos.sessoes.obter(sessaoPedida).catch((e: unknown) => {
          if (e instanceof ErroServico && e.codigo === 'NAO_ENCONTRADO') return null
          throw e
        })
        if (pedida?.pacienteId === id) return { objetivos: plano.objetivos, sessao: pedida }
      }
      // Retoma a sessao que ja estava aberta, em vez de comecar outra.
      const emAndamento = await servicos.sessoes.listarPorPaciente(id, { situacao: 'EM_ANDAMENTO', porPagina: 1 })
      const pausada = emAndamento.itens.length === 0
        ? await servicos.sessoes.listarPorPaciente(id, { situacao: 'PAUSADA', porPagina: 1 })
        : null
      return { objetivos: plano.objetivos, sessao: emAndamento.itens[0] ?? pausada?.itens[0] ?? null }
    }
    carregar()
      .then(({ objetivos, sessao }) => {
        if (!ativo) return
        setObjetivoId((atual) => atual || objetivos[0]?.id || '')
        setEstado({ tipo: 'pronto', objetivos, sessao })
      })
      .catch((erro) => { if (ativo) setEstado({ tipo: 'erro', erro }) })
    return () => { ativo = false }
  }, [id, sessaoPedida, tentativa])

  const atualizarSessao = (sessao: Sessao) =>
    setEstado((e) => (e.tipo === 'pronto' ? { ...e, sessao } : e))

  const comErro = async (acao: () => Promise<void>) => {
    setOcupado(true)
    try {
      await acao()
    } catch (e) {
      const erro = e as ErroServico
      setErros(erro instanceof ErroServico && Object.keys(erro.campos).length > 0
        ? erro.campos
        : { geral: erro.message ?? 'Não foi possível concluir agora.' })
    } finally {
      setOcupado(false)
    }
  }

  /**
   * A agendada e a pausada vao com o id delas; sem sessao, ou depois de uma
   * encerrada ou cancelada, sem id: o servidor inicia o agendamento de hoje,
   * se houver, ou cria uma sessao nova.
   */
  const iniciar = (atual: Sessao | null) => comErro(async () => {
    const comId = atual && (atual.situacao === 'AGENDADA' || atual.situacao === 'PAUSADA') ? atual.id : undefined
    const sessao = await servicos.sessoes.iniciar(id, comId)
    atualizarSessao(sessao)
    // O endereco passa a apontar para a sessao que esta aberta.
    if (sessao.id !== sessaoPedida) setParams({ sessao: sessao.id }, { replace: true })
    setAviso(atual?.situacao === 'PAUSADA'
      ? `Sessão ${sessao.numero} retomada.`
      : `Sessão ${sessao.numero} iniciada às ${hora(sessao.inicio ?? new Date().toISOString())}.`)
    primeiraResposta.current?.focus()
  })

  /** Um caminho so, com ou sem conexao: grava na fila do aparelho, depois envia. */
  const registrar = (sessaoId: string, resultado: Resultado) => comErro(async () => {
    setErros({})
    if (!usuarioId) return
    await fila.enfileirar({
      id: gerarUuidV7(), usuarioId, sessaoId, objetivoId, resultado, ocorridoEm: new Date().toISOString(),
    })
    void fila.enviarPendentes(usuarioId)
  })

  /** O ultimo toque ainda na fila sai dela, sem ir ao servidor; o que ja subiu, precisa de conexao. */
  const desfazer = (sessaoId: string) => comErro(async () => {
    setErros({})
    if (usuarioId && await fila.desfazerUltimo(usuarioId, sessaoId)) return
    if (!navigator.onLine) throw new ErroServico('INDISPONIVEL', 'Desfazer um toque que já subiu precisa de conexão.')
    atualizarSessao(await servicos.sessoes.desfazerUltimoRegistro(sessaoId))
  })

  const pausar = (sessaoId: string) => comErro(async () => {
    atualizarSessao(await servicos.sessoes.pausar(sessaoId))
    setAviso('Sessão pausada. Os registros continuam guardados.')
  })

  const encerrar = (evento: FormEvent, sessaoId: string) => {
    evento.preventDefault()
    // A mesma regra do servidor, antes de ir a ele: sem evolucao, nao se encerra.
    const erro = erroDaEvolucao(evolucao)
    if (erro) { setErros({ evolucao: erro }); campoEvolucao.current?.focus(); return }
    void comErro(async () => {
      setErros({})
      const sessao = await servicos.sessoes.encerrar(sessaoId, evolucao)
      atualizarSessao(sessao)
      setEncerrando(false)
      setEvolucao('')
      setAviso(`Sessão encerrada com ${sessao.registros.length} ${sessao.registros.length === 1 ? 'registro' : 'registros'} e a evolução. Ela aparece no histórico de sessões da ficha.`)
    })
  }

  const registrarOcorrencia = (evento: FormEvent, sessaoId: string) => {
    evento.preventDefault()
    void comErro(async () => {
      setErros({})
      await servicos.ocorrencias.registrarNaSessao(sessaoId, {
        antecedente: abc.antecedente,
        comportamento: abc.comportamento,
        consequencia: abc.consequencia,
        intensidade: Number(abc.intensidade) as Intensidade,
      })
      setAbc(ABC_VAZIO)
      setAviso('Ocorrência comportamental registrada nesta sessão.')
    })
  }

  const campo = 'min-h-11 w-full rounded-lg border-2 border-linha bg-sup px-3 py-2.5 text-tinta'
  const atributosDeErro = (chave: string) => erros[chave]
    ? { 'aria-describedby': `${chave}-erro`, 'aria-invalid': true as const }
    : {}
  const Erro = ({ chave }: { chave: string }) => erros[chave]
    ? <p id={`${chave}-erro`} className="text-sm font-bold text-cr">{erros[chave]}</p>
    : null

  const negado = estado.tipo === 'erro' && estado.erro instanceof ErroServico
    && estado.erro.codigo === 'ACESSO_NEGADO'
  const semServidor = estado.tipo === 'erro' && estado.erro instanceof ErroServico
    && estado.erro.codigo === 'INDISPONIVEL'

  /** Iniciar, pausar, encerrar e a ocorrencia ABC: so com conexao e com a fila vazia. */
  const bloqueado = !online || pendentes.length > 0
  const guardados = (n: number) => (n === 1 ? '1 toque guardado neste aparelho' : `${n} toques guardados neste aparelho`)

  return (
    <Tela area="cli" caminho={['Área clínica', PACIENTES, doPaciente(id, nomeDoPaciente), 'Registro de sessão']}>
      {estado.tipo === 'carregando' && (
        <>
          <Titulo>Registro de sessão</Titulo>
          <EstadoCarregando forma="cartoes" quantidade={2} rotulo="Carregando a sessão" />
        </>
      )}

      {semServidor && (
        <>
          <Titulo>Registro de sessão</Titulo>
          <Cartao>
            <h2 className="text-lg font-bold">Sem conexão com o servidor</h2>
            <p className="texto-corrido mt-1 text-tinta2">
              Para registrar, a tela da sessão precisa estar aberta: este aparelho não guarda cópia da
              sessão, para não guardar dado clínico.
              {pendentes.length > 0 && ` ${pendentes.length === 1 ? 'O toque guardado sobe' : `Os ${pendentes.length} toques guardados sobem`} quando a conexão voltar.`}
            </p>
            <p className="mt-3">
              <Botao area="cli" variante="secundaria" onClick={() => setTentativa((t) => t + 1)}>Tentar de novo</Botao>
            </p>
          </Cartao>
        </>
      )}

      {estado.tipo === 'erro' && !semServidor && (
        <>
          <Titulo>Registro de sessão</Titulo>
          <EstadoErro
            erro={estado.erro}
            oQue="esta sessão"
            titulo={negado ? 'Esta sessão não é do seu alcance' : undefined}
            texto={negado
              ? 'A sessão é de um paciente que você não acompanha. Se precisar registrar por ele, fale com a coordenação da clínica.'
              : undefined}
            aoTentarDeNovo={negado ? undefined : () => setTentativa((t) => t + 1)}
          />
        </>
      )}

      {estado.tipo === 'pronto' && (() => {
        const { objetivos, sessao } = estado
        const objetivo = objetivos.find((o) => o.id === objetivoId) ?? objetivos[0]
        // Os confirmados pelo servidor e, depois deles, os que ainda estao na fila.
        const confirmados = sessao?.registros ?? []
        const naFila = sessao ? pendentes.filter((t) => t.sessaoId === sessao.id && !confirmados.some((r) => r.id === t.id)) : []
        const registros: RegistroAtividade[] = [...confirmados, ...naFila.map((t, i) => ({
          id: t.id, objetivoId: t.objetivoId, ordem: confirmados.length + i + 1, resultado: t.resultado, ocorridoEm: t.ocorridoEm,
        }))]
        const ehDaFila = new Set(naFila.map((t) => t.id))
        const doObjetivo = registros.filter((r) => r.objetivoId === objetivo?.id)
        const ultimo = registros[registros.length - 1]
        const objetivoDoUltimo = ultimo && objetivos.find((o) => o.id === ultimo.objetivoId)
        const aberta = sessao?.situacao === 'EM_ANDAMENTO'
        const percentual = percentualIndependente(registros, objetivo?.id ?? '')
        // A agendada de outro dia nao se inicia: o servidor recusaria com estas palavras.
        const recusa = sessao?.situacao === 'AGENDADA' ? recusaDoInicio(sessao, new Date()) : null
        const agendadaHoje = sessao?.situacao === 'AGENDADA' && diaDoAgendamento(sessao.inicioPrevistoEm) === diaCivilEm(new Date())

        return (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <Titulo sub={sessao ? descricaoDaSessao(sessao) : 'Nenhuma sessão aberta para este paciente'}>
                Registro de sessão
              </Titulo>

              {/* Estado de conexao sempre visivel, e honesto: quantos toques
                  estao guardados no aparelho, e se estao subindo. */}
              {online
                ? <Etiqueta simbolo="●">
                    {pendentes.length > 0
                      ? `Enviando ${pendentes.length === 1 ? '1 toque' : `${pendentes.length} toques`}…`
                      : 'Conectado · cada toque é gravado no servidor'}
                  </Etiqueta>
                : <Etiqueta tom="at" simbolo="▲">
                    {pendentes.length > 0
                      ? `Sem conexão · ${guardados(pendentes.length)}, ${pendentes.length === 1 ? 'sobe' : 'sobem'} quando a conexão voltar`
                      : 'Sem conexão · os toques ficam guardados neste aparelho e sobem quando a conexão voltar'}
                  </Etiqueta>}
            </div>

            <div aria-live="polite">
              {aviso && <Aviso tom="ok" titulo="Pronto">{aviso}</Aviso>}
              {erros.geral && <Aviso tom="cr" titulo="Não foi possível concluir">{erros.geral}</Aviso>}
            </div>

            {/* A recusa do servidor tira o toque da fila: aqui ele aparece, e nunca some calado. */}
            <RecusasDaFila usuarioId={usuarioId} />

            {objetivos.length === 0 && (
              <Cartao>
                <p className="text-tinta2">
                  O plano deste paciente ainda não tem objetivos. Registre um objetivo antes de
                  iniciar a sessão.
                </p>
                <p className="mt-3">
                  <Link to={`/app/clinica/pacientes/${id}/plano`} className="font-bold text-cli-ink underline">
                    Abrir o plano terapêutico
                  </Link>
                </p>
              </Cartao>
            )}

            {objetivos.length > 0 && !aberta && (
              <Cartao>
                <h2 className="text-lg font-bold">
                  {sessao?.situacao === 'PAUSADA' ? 'Sessão pausada'
                    : sessao?.situacao === 'ENCERRADA' ? 'Sessão encerrada'
                      : sessao?.situacao === 'AGENDADA' ? 'Sessão agendada'
                        : sessao?.situacao === 'CANCELADA' ? 'Agendamento cancelado' : 'Nenhuma sessão aberta'}
                </h2>
                <p className="mt-1 text-tinta2">
                  {sessao?.situacao === 'PAUSADA'
                    ? 'Os registros feitos até aqui continuam guardados. Retome quando voltar para o atendimento.'
                    : sessao?.situacao === 'ENCERRADA'
                      ? 'Esta sessão foi encerrada. Para registrar de novo, inicie uma sessão nova.'
                      : agendadaHoje
                        ? `Agendada para hoje às ${horaEmManaus(sessao.inicioPrevistoEm)}, em ${sessao.local}. Inicie quando o atendimento começar.`
                        : recusa
                          ? `${recusa} Ele se inicia no dia.`
                          : sessao?.situacao === 'CANCELADA'
                            ? 'Este agendamento foi cancelado. Para atender agora, inicie uma sessão nova.'
                            : 'Inicie a sessão para começar a registrar as tentativas.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {!recusa && (
                    <Botao area="cli" onClick={() => void iniciar(sessao)} disabled={ocupado || bloqueado}
                      aria-describedby={bloqueado ? 'motivo-iniciar' : undefined}>
                      {sessao?.situacao === 'PAUSADA' ? 'Retomar a sessão'
                        : sessao?.situacao === 'CANCELADA' ? 'Iniciar uma sessão nova' : 'Iniciar a sessão'}
                    </Botao>
                  )}
                  <BotaoLink para={`/app/clinica/pacientes/${id}`} area="cli" variante="secundaria">
                    Voltar para a ficha
                  </BotaoLink>
                </div>
                {!recusa && bloqueado && (
                  <p id="motivo-iniciar" className="mt-2 text-sm text-tinta2">
                    {sessao?.situacao === 'PAUSADA' ? 'Retomar' : 'Iniciar'} precisa de conexão e de todos os toques enviados.
                  </p>
                )}
              </Cartao>
            )}

            {objetivos.length > 0 && comecou(sessao) && (
              <>
                <Cartao>
                  <Campo id="objetivo" rotulo="Objetivo em trabalho" dica="Trocar de objetivo não perde os registros do anterior." className="max-w-3xl">
                    <select id="objetivo" className={campo} value={objetivo?.id ?? ''}
                      onChange={(e) => setObjetivoId(e.target.value)}>
                      {objetivos.map((o) => (
                        <option key={o.id} value={o.id}>{o.dominio}</option>
                      ))}
                    </select>
                  </Campo>
                  {objetivo && (
                    <p className="texto-corrido mt-2 text-sm text-tinta2">{objetivo.descricaoTecnica}</p>
                  )}
                </Cartao>

                {aberta && (
                  <Cartao>
                    <h2 id="h-resp" className="text-base font-bold">Como foi esta tentativa?</h2>
                    <p className="mb-3 text-sm text-tinta2">
                      Um toque registra. Tentativa {doObjetivo.length + 1} deste objetivo.
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4" role="group" aria-labelledby="h-resp">
                      {RESPOSTAS.map((r, i) => (
                        <button
                          key={r.valor}
                          ref={i === 0 ? primeiraResposta : undefined}
                          type="button"
                          disabled={ocupado}
                          onClick={() => void registrar(sessao.id, r.valor)}
                          className="min-h-14 cursor-pointer rounded-lg border-2 border-linha bg-sup px-4 py-4 text-left font-bold hover:border-cli disabled:cursor-not-allowed"
                        >
                          {r.rotulo}
                        </button>
                      ))}
                    </div>

                    {ultimo && (
                      <p className="mt-3">
                        {/* Desfazer age sobre a SESSAO, nao sobre o objetivo em tela:
                            o rotulo nomeia o registro que vai sumir. O que ainda esta
                            na fila sai dela; o que ja subiu precisa de conexao. */}
                        <Botao area="cli" variante="secundaria" disabled={ocupado || (!online && !ehDaFila.has(ultimo.id))}
                          aria-describedby={!online && !ehDaFila.has(ultimo.id) ? 'motivo-desfazer' : undefined}
                          onClick={() => void desfazer(sessao.id)}>
                          Desfazer: {objetivoDoUltimo?.dominio ?? 'registro'} ·{' '}
                          {RESPOSTAS.find((r) => r.valor === ultimo.resultado)?.rotulo}
                        </Botao>
                        {!online && !ehDaFila.has(ultimo.id) && (
                          <span id="motivo-desfazer" className="mt-1 block text-sm text-tinta2">
                            Este toque já subiu: desfazer precisa de conexão.
                          </span>
                        )}
                      </p>
                    )}
                  </Cartao>
                )}

                <Cartao>
                  <h2 className="text-base font-bold">Contagem desta sessão</h2>
                  <p className="mt-1 text-sm text-tinta2">
                    {registros.length} {registros.length === 1 ? 'registro' : 'registros'} no total, somando todos os objetivos.
                    {naFila.length > 0 && ` Desses, ${guardados(naFila.length)}, ainda não ${naFila.length === 1 ? 'enviado' : 'enviados'}.`}
                  </p>
                  <ul className="mt-3 flex flex-col gap-2">
                    {objetivos.map((o) => {
                      const meus = registros.filter((r) => r.objetivoId === o.id)
                      const meusNaFila = meus.filter((r) => ehDaFila.has(r.id)).length
                      return (
                        <li key={o.id} className="rounded-lg border border-linha bg-sup px-3 py-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <b>{o.dominio}</b>
                            <span className="text-sm tabular-nums text-tinta2">
                              {meus.length} {meus.length === 1 ? 'tentativa' : 'tentativas'}
                              {meusNaFila > 0 && ` · ${meusNaFila} ${meusNaFila === 1 ? 'guardada' : 'guardadas'} neste aparelho`}
                            </span>
                          </div>
                          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums text-tinta2">
                            {RESPOSTAS.map((r) => (
                              <li key={r.valor}>
                                {r.rotulo}: {meus.filter((m) => m.resultado === r.valor).length}
                              </li>
                            ))}
                          </ul>
                        </li>
                      )
                    })}
                  </ul>
                  {objetivo && percentual !== null && (
                    <div className="mt-3">
                      <Medidor valor={percentual} area="cli" rotulo={`Independência em ${objetivo.dominio} nesta sessão`} />
                    </div>
                  )}
                </Cartao>

                {aberta && (
                  <Cartao>
                    <h2 className="text-base font-bold">Ocorrência comportamental</h2>
                    <p className="mt-1 text-sm text-tinta2">
                      Registro ABC: o que veio antes, o que aconteceu e o que veio depois.
                    </p>
                    <form className="mt-3 flex flex-col gap-4" onSubmit={(e) => registrarOcorrencia(e, sessao.id)} noValidate>
                      {/* Item 11: em tela larga, antes, durante e depois lado a lado. */}
                      <div className="grid gap-4 [&>*]:min-w-0 lg:grid-cols-3">
                      <Campo id="antecedente" rotulo="Antecedente" dica="O que acontecia antes.">
                        <input id="antecedente" type="text" className={campo} value={abc.antecedente}
                          onChange={(e) => setAbc({ ...abc, antecedente: e.target.value })}
                          {...atributosDeErro('antecedente')} />
                        <Erro chave="antecedente" />
                      </Campo>

                      <Campo id="comportamento" rotulo="Comportamento" dica="O que a pessoa fez, sem interpretar.">
                        <input id="comportamento" type="text" className={campo} value={abc.comportamento}
                          onChange={(e) => setAbc({ ...abc, comportamento: e.target.value })}
                          {...atributosDeErro('comportamento')} />
                        <Erro chave="comportamento" />
                      </Campo>

                      <Campo id="consequencia" rotulo="Consequência" dica="O que veio logo depois.">
                        <input id="consequencia" type="text" className={campo} value={abc.consequencia}
                          onChange={(e) => setAbc({ ...abc, consequencia: e.target.value })}
                          {...atributosDeErro('consequencia')} />
                        <Erro chave="consequencia" />
                      </Campo>
                      </div>

                      {/* Cinco opcoes com rotulo, nao um controle deslizante:
                          deslizante e impreciso no dedo e pessimo no teclado. */}
                      <fieldset className="rounded-lg border border-linha p-4"
                        {...atributosDeErro('intensidade')}>
                        <legend className="px-1.5 font-bold">Intensidade</legend>
                        <div className="flex flex-wrap gap-2">
                          {INTENSIDADES.map((i) => (
                            <label key={i.valor}
                              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-linha bg-sup px-3 py-2">
                              <input type="radio" name="intensidade" className="h-5 w-5"
                                checked={abc.intensidade === String(i.valor)}
                                onChange={() => setAbc({ ...abc, intensidade: String(i.valor) })} />
                              <span className="tabular-nums">{i.rotulo}</span>
                            </label>
                          ))}
                        </div>
                        <Erro chave="intensidade" />
                      </fieldset>

                      <p>
                        <Botao area="cli" type="submit" disabled={ocupado || bloqueado}
                          aria-describedby={bloqueado ? 'motivo-ocorrencia' : undefined}>Registrar ocorrência</Botao>
                        {bloqueado && (
                          <span id="motivo-ocorrencia" className="mt-1 block text-sm text-tinta2">
                            Registrar a ocorrência precisa de conexão e de todos os toques enviados.
                          </span>
                        )}
                      </p>
                    </form>
                  </Cartao>
                )}

                {aberta && !encerrando && (
                  <div>
                    <div className="flex flex-wrap gap-2">
                      <Botao area="cli" variante="secundaria" disabled={ocupado || bloqueado}
                        aria-describedby={bloqueado ? 'motivo-encerrar' : undefined}
                        onClick={() => void pausar(sessao.id)}>Pausar a sessão</Botao>
                      <Botao ref={botaoEncerrar} area="cli" disabled={ocupado || bloqueado}
                        aria-describedby={bloqueado ? 'motivo-encerrar' : undefined}
                        onClick={() => { setErros({}); setEncerrando(true) }}>Encerrar a sessão</Botao>
                    </div>
                    {bloqueado && (
                      <p id="motivo-encerrar" className="mt-2 text-sm text-tinta2">
                        Pausar e encerrar precisam de conexão e de todos os toques enviados.
                      </p>
                    )}
                  </div>
                )}

                {aberta && encerrando && (
                  <Cartao>
                    <h2 className="text-lg font-bold">Evolução da sessão</h2>
                    <p className="mt-1 text-sm text-tinta2">
                      O registro documental desta sessão, com as suas palavras. Ele fica no histórico
                      de sessões da ficha, só para a equipe e a coordenação — a família e a escola
                      nunca o veem.
                    </p>
                    <form className="mt-3 flex flex-col gap-3" onSubmit={(e) => encerrar(e, sessao.id)} noValidate>
                      <Campo id="evolucao" className="max-w-4xl" rotulo="Evolução" dica={`O que foi trabalhado, como a pessoa respondeu e o que fica para a próxima sessão. Até ${EVOLUCAO_MAXIMO.toLocaleString('pt-BR')} caracteres.`}>
                        <textarea id="evolucao" ref={campoEvolucao} rows={6} maxLength={EVOLUCAO_MAXIMO}
                          className={`${campo} min-h-40`} value={evolucao}
                          onChange={(e) => setEvolucao(e.target.value)}
                          aria-describedby={erros.evolucao ? 'evolucao-dica evolucao-erro' : 'evolucao-dica'}
                          aria-invalid={erros.evolucao ? true : undefined} />
                        <Erro chave="evolucao" />
                      </Campo>
                      <div className="flex flex-wrap gap-2">
                        <Botao area="cli" type="submit" disabled={ocupado || bloqueado}
                          aria-describedby={bloqueado ? 'motivo-encerrar-evolucao' : undefined}>
                          {ocupado ? 'Encerrando…' : 'Encerrar com esta evolução'}
                        </Botao>
                        <Botao area="cli" variante="secundaria" disabled={ocupado}
                          onClick={() => { setEncerrando(false); setErros({}); setTimeout(() => botaoEncerrar.current?.focus()) }}>
                          Voltar à sessão
                        </Botao>
                      </div>
                      {bloqueado && (
                        <p id="motivo-encerrar-evolucao" className="text-sm text-tinta2">
                          Encerrar precisa de conexão e de todos os toques enviados. A evolução escrita continua aqui.
                        </p>
                      )}
                    </form>
                  </Cartao>
                )}
              </>
            )}
          </>
        )
      })()}
    </Tela>
  )
}
