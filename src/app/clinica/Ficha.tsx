import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Tela } from '../LayoutApp'
import { Aviso } from '../../ui/Aviso'
import { Botao, BotaoLink } from '../../ui/Botao'
import { Cartao } from '../../ui/Cartao'
import { Etiqueta } from '../../ui/Etiqueta'
import { Titulo } from '../../ui/Titulo'
import { EstadoCarregando } from '../../ui/EstadoCarregando'
import { EstadoErro } from '../../ui/EstadoErro'
import { Paginacao } from '../../ui/Paginacao'
import { RedeDeApoio } from './RedeDeApoio'
import { ProximasSessoes } from './ProximasSessoes'
import { PACIENTES } from './caminho'
import { usarSessao } from '../../contexto/Sessao'
import { usarSupervisao } from '../contextoSupervisao'
import { AcessosDeSupervisao } from './AcessosDeSupervisao'
import { EquipeDoPaciente } from './EquipeDoPaciente'
import { descricaoNivelSuporte, ehPreliminar } from '@sinctea/compartilhado/dominio/regras'
import { emData, emDataCivil } from '@sinctea/compartilhado/dominio/datas'
import {
  ErroServico, servicos, type OcorrenciaComportamental, type Origem, type Pagina,
  type PacienteDetalhe, type Sessao, type SituacaoConsentimento, type SituacaoPlano,
} from '../../servicos'

/**
 * Tela 5 · Ficha do paciente · /app/clinica/pacientes/:id (UC01)
 *
 * A rede de apoio marca quem responde legalmente: so o responsavel legal
 * autoriza o acesso da escola (regra 1 do CLAUDE.md). Quem olha a ficha
 * precisa saber a quem recorrer sem abrir outra tela.
 *
 * Os eventos comportamentais recentes ficam aqui porque o painel do terapeuta
 * so mostra os que ainda esperam leitura clinica. Lido, o evento precisa de um
 * lugar onde continue visivel — e quem chega pelo "Abrir a ficha" do aviso nao
 * pode ter de voltar ao painel para agir sobre o que esta vendo.
 *
 * As proximas sessoes e o agendamento ficam aqui tambem (item 19b): agendar e
 * sempre de um paciente, e e na ficha que se ve a agenda dele com toda a equipe.
 */

const SITUACAO_PLANO: Record<SituacaoPlano, { rotulo: string; tom: 'ok' | 'at' | 'neutro'; simbolo: string }> = {
  VIGENTE: { rotulo: 'Plano vigente', tom: 'ok', simbolo: '✓' },
  DEVOLVIDO: { rotulo: 'Plano devolvido', tom: 'at', simbolo: '▲' },
  SEM_PLANO: { rotulo: 'Sem plano', tom: 'at', simbolo: '▲' },
  RASCUNHO: { rotulo: 'Plano em rascunho', tom: 'neutro', simbolo: '○' },
  AGUARDANDO_VALIDACAO: { rotulo: 'Plano aguardando validação', tom: 'neutro', simbolo: '○' },
}

const SITUACAO_CONSENTIMENTO: Record<SituacaoConsentimento, { rotulo: string; tom: 'ok' | 'neutro'; simbolo: string }> = {
  VIGENTE: { rotulo: 'Acesso vigente', tom: 'ok', simbolo: '✓' },
  REVOGADO: { rotulo: 'Acesso encerrado pela família', tom: 'neutro', simbolo: '○' },
  EXPIRADO: { rotulo: 'Prazo do acesso terminado', tom: 'neutro', simbolo: '○' },
  AGUARDANDO_INICIO: { rotulo: 'Acesso ainda não começou', tom: 'neutro', simbolo: '○' },
}

const NOME_DA_ORIGEM: Record<Origem, string> = {
  CLINICA: 'Clínica', CASA: 'Casa', ESCOLA: 'Escola',
}

/** Janela dos eventos recentes, em dias. */
const DIAS_RECENTES = 30
const EVENTOS_POR_PAGINA = 5

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'erro'; erro: unknown }
  | { tipo: 'pronto'; paciente: PacienteDetalhe }

type EstadoLista =
  | { tipo: 'carregando' }
  | { tipo: 'erro'; erro: unknown }
  | { tipo: 'pronto'; dados: Pagina<OcorrenciaComportamental> }

/**
 * Eventos comportamentais dos ultimos 30 dias, de todas as origens, com a
 * situacao da leitura clinica. Carrega por conta propria: a ficha nao espera
 * por esta lista para aparecer.
 */
function EventosComportamentais({ pacienteId, primeiroNome }: {
  pacienteId: string
  primeiroNome: string
}) {
  const [estado, setEstado] = useState<EstadoLista>({ tipo: 'carregando' })
  const [pagina, setPagina] = useState(1)
  const [tentativa, setTentativa] = useState(0)
  const [lendo, setLendo] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [erroLeitura, setErroLeitura] = useState<string | null>(null)
  const supervisao = usarSupervisao()

  useEffect(() => {
    let ativo = true
    // Depois da leitura clinica, a mesma pagina continua na tela enquanto se atualiza.
    setEstado((atual) => (atual.tipo === 'pronto' && atual.dados.pagina === pagina ? atual : { tipo: 'carregando' }))
    const desde = new Date(Date.now() - DIAS_RECENTES * 86_400_000).toISOString()
    servicos.ocorrencias.listarPorPaciente(pacienteId, { desde, pagina, porPagina: EVENTOS_POR_PAGINA })
      .then((dados) => { if (ativo) setEstado({ tipo: 'pronto', dados }) })
      .catch((erro) => { if (ativo) setEstado({ tipo: 'erro', erro }) })
    return () => { ativo = false }
  }, [pacienteId, pagina, tentativa])

  const registrarLeitura = async (o: OcorrenciaComportamental) => {
    setAviso(null)
    setErroLeitura(null)
    setLendo(o.id)
    try {
      await servicos.ocorrencias.registrarLeituraClinica(o.id)
      setAviso(`Leitura clínica registrada no evento de ${emData(o.ocorridaEm)}.`)
      setTentativa((t) => t + 1)
    } catch (e) {
      setErroLeitura((e as Error).message || 'Não foi possível registrar agora.')
    } finally {
      setLendo(null)
    }
  }

  return (
    <Cartao>
      <h2 className="text-lg font-bold">Eventos comportamentais recentes</h2>
      <p className="mt-1 text-sm text-tinta2">
        Últimos {DIAS_RECENTES} dias, de todas as origens.
      </p>

      <div aria-live="polite">
        {aviso && <div className="mt-3"><Aviso tom="ok" titulo="Pronto">{aviso}</Aviso></div>}
        {erroLeitura && (
          <div className="mt-3">
            <Aviso tom="cr" titulo="Não foi possível registrar a leitura">{erroLeitura}</Aviso>
          </div>
        )}
      </div>

      {estado.tipo === 'carregando' && (
        <div className="mt-3">
          <EstadoCarregando forma="lista" linhas={3} rotulo="Carregando os eventos comportamentais" />
        </div>
      )}

      {estado.tipo === 'erro' && (
        <div className="mt-3">
          <EstadoErro
            erro={estado.erro}
            oQue="os eventos comportamentais"
            nivel={3}
            aoTentarDeNovo={() => setTentativa((t) => t + 1)}
          />
        </div>
      )}

      {estado.tipo === 'pronto' && (
        estado.dados.total === 0 ? (
          // Sem EstadoVazio: o que preenche esta lista e a sessao, e "Iniciar
          // sessao" ja esta nas acoes desta tela (docs/02, secao 4).
          <p className="mt-3 text-tinta2">
            Nenhum evento comportamental de {primeiroNome} nos últimos {DIAS_RECENTES} dias.
            Eventos entram pelo registro em sessão ou por relato da escola.
          </p>
        ) : (
          <>
            <ul className="mt-3 grid gap-2 [&>*]:min-w-0 lg:grid-cols-2 2xl:grid-cols-3">
              {estado.dados.itens.map((o) => (
                <li
                  key={o.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-linha bg-sup px-3 py-2.5"
                >
                  <span>
                    <b>{emData(o.ocorridaEm)} · {NOME_DA_ORIGEM[o.origem]}</b>
                    <span className="block text-sm text-tinta2">
                      {o.comportamento} · intensidade {o.intensidade} de 5
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    {ehPreliminar(o) ? (
                      <>
                        <Etiqueta tom="at" simbolo="▲">Aguardando leitura clínica</Etiqueta>
                        {!supervisao && (
                          <Botao area="cli" variante="secundaria" disabled={lendo === o.id}
                            onClick={() => void registrarLeitura(o)}>
                            {lendo === o.id ? 'Registrando…' : 'Registrar a leitura clínica'}
                          </Botao>
                        )}
                      </>
                    ) : (
                      <Etiqueta tom="ok" simbolo="✓">
                        {/* Nao e preliminar: a data da leitura existe. */}
                        Leitura clínica em {emData(o.leituraClinicaEm!)}
                      </Etiqueta>
                    )}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-3">
              <Paginacao
                pagina={estado.dados.pagina}
                porPagina={estado.dados.porPagina}
                total={estado.dados.total}
                aoMudar={setPagina}
                rotulo="Páginas dos eventos comportamentais"
                nomeItens={{ singular: 'evento', plural: 'eventos' }}
              />
            </div>
          </>
        )
      )}
    </Cartao>
  )
}

type EstadoSessoes =
  | { tipo: 'carregando' }
  | { tipo: 'erro'; erro: unknown }
  | { tipo: 'pronto'; dados: Pagina<Sessao> }

const SESSOES_POR_PAGINA = 5

/**
 * Historico de sessoes, com a evolucao de cada uma (Resolucao CFP 001/2009).
 * So a equipe do paciente e a coordenacao chegam a esta tela; a familia e a
 * escola nao tem rota que leia sessao, e a API recusa (regra 3).
 */
function HistoricoDeSessoes({ pacienteId, equipe }: {
  pacienteId: string
  equipe: PacienteDetalhe['equipe']
}) {
  const [estado, setEstado] = useState<EstadoSessoes>({ tipo: 'carregando' })
  const [pagina, setPagina] = useState(1)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    setEstado({ tipo: 'carregando' })
    servicos.sessoes.listarPorPaciente(pacienteId, { situacao: 'ENCERRADA', pagina, porPagina: SESSOES_POR_PAGINA })
      .then((dados) => { if (ativo) setEstado({ tipo: 'pronto', dados }) })
      .catch((erro) => { if (ativo) setEstado({ tipo: 'erro', erro }) })
    return () => { ativo = false }
  }, [pacienteId, pagina, tentativa])

  const quem = (profissionalId: string) => {
    const membro = equipe.find((m) => m.id === profissionalId)
    return membro ? `${membro.nome}${membro.especialidade ? ` · ${membro.especialidade}` : ''}` : 'Profissional que saiu da equipe'
  }

  return (
    <Cartao>
      <h2 className="text-lg font-bold">Histórico de sessões</h2>
      <p className="mt-1 text-sm text-tinta2">A evolução de cada sessão encerrada, da mais recente para a mais antiga.</p>

      {estado.tipo === 'carregando' && (
        <div className="mt-3"><EstadoCarregando forma="lista" linhas={3} rotulo="Carregando o histórico de sessões" /></div>
      )}

      {estado.tipo === 'erro' && (
        <div className="mt-3">
          <EstadoErro erro={estado.erro} oQue="o histórico de sessões" nivel={3} aoTentarDeNovo={() => setTentativa((t) => t + 1)} />
        </div>
      )}

      {estado.tipo === 'pronto' && (
        estado.dados.total === 0 ? (
          // Sem EstadoVazio: "Iniciar sessao" ja esta nas acoes desta tela.
          <p className="mt-3 text-tinta2">Nenhuma sessão encerrada ainda.</p>
        ) : (
          <>
            <ul className="mt-3 grid items-start gap-2.5 [&>*]:min-w-0 xl:grid-cols-2">
              {estado.dados.itens.map((s) => (
                <li key={s.id} className="rounded-lg border border-linha bg-sup px-3 py-2.5">
                  <h3 className="font-bold">
                    Sessão {s.numero} · {emData(s.inicio ?? s.inicioPrevistoEm)}
                  </h3>
                  <p className="text-sm text-tinta2">{quem(s.profissionalId)} · {s.registros.length} {s.registros.length === 1 ? 'registro' : 'registros'}</p>
                  {s.evolucao
                    ? <p className="texto-corrido mt-2 whitespace-pre-line">{s.evolucao}</p>
                    // So as sessoes encerradas antes de a evolucao ser exigida.
                    : <p className="mt-2 text-sm text-tinta2">Sessão encerrada antes de a evolução ser exigida: sem evolução registrada.</p>}
                </li>
              ))}
            </ul>
            <div className="mt-3">
              <Paginacao
                pagina={estado.dados.pagina}
                porPagina={estado.dados.porPagina}
                total={estado.dados.total}
                aoMudar={setPagina}
                rotulo="Páginas do histórico de sessões"
                nomeItens={{ singular: 'sessão', plural: 'sessões' }}
              />
            </div>
          </>
        )
      )}
    </Cartao>
  )
}

export function Ficha() {
  const { id = '' } = useParams()
  const { usuario, perfilAtivo } = usarSessao()
  const supervisao = usarSupervisao()
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' })
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    // Recarga do mesmo paciente (depois de cadastrar um responsavel) mantem a
    // ficha na tela: voltar ao "carregando" desmontaria a rede de apoio, e o
    // link de primeiro acesso que ela acabou de mostrar sumiria antes de ser lido.
    setEstado((atual) => (atual.tipo === 'pronto' && atual.paciente.id === id ? atual : { tipo: 'carregando' }))
    servicos.pacientes.obter(id)
      .then((paciente) => { if (ativo) setEstado({ tipo: 'pronto', paciente }) })
      .catch((erro) => { if (ativo) setEstado({ tipo: 'erro', erro }) })
    return () => { ativo = false }
  }, [id, tentativa])

  const nome = estado.tipo === 'pronto' ? estado.paciente.nome : 'Ficha do paciente'
  const negado = estado.tipo === 'erro' && estado.erro instanceof ErroServico
    && estado.erro.codigo === 'ACESSO_NEGADO'

  return (
    <Tela area="cli" caminho={['Área clínica', PACIENTES, nome]}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Titulo sub="Identificação, rede de apoio, equipe e vínculo escolar">{nome}</Titulo>
        <Link to="/app/clinica/pacientes" className="min-h-11 items-center font-bold text-cli-ink underline">
          Voltar para a lista
        </Link>
      </div>

      {estado.tipo === 'carregando' && (
        <EstadoCarregando forma="cartoes" quantidade={2} rotulo="Carregando a ficha do paciente" />
      )}

      {estado.tipo === 'erro' && (
        // Tentar de novo nao muda o alcance do perfil: sem botao neste caso.
        <EstadoErro
          erro={estado.erro}
          oQue="esta ficha"
          titulo={negado ? 'Esta ficha não é do seu alcance' : undefined}
          texto={negado
            ? 'Esta ficha é de um paciente que você não acompanha. Se precisar consultá-la, fale com a coordenação da clínica.'
            : undefined}
          aoTentarDeNovo={negado ? undefined : () => setTentativa((t) => t + 1)}
        />
      )}

      {estado.tipo === 'pronto' && (() => {
        const p = estado.paciente
        const plano = SITUACAO_PLANO[p.situacaoPlano]
        return (
          <>
            <Cartao>
              <h2 className="text-lg font-bold">Identificação</h2>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
                <dt className="font-bold">Idade</dt>
                <dd>{p.idade} anos · nascimento em {emDataCivil(p.dataNascimento)}</dd>
                <dt className="font-bold">Nível de suporte</dt>
                <dd>{descricaoNivelSuporte(p.nivelSuporte)}</dd>
                <dt className="font-bold">Plano terapêutico</dt>
                <dd><Etiqueta tom={plano.tom} simbolo={plano.simbolo}>{plano.rotulo}</Etiqueta></dd>
              </dl>
            </Cartao>

            <RedeDeApoio paciente={p} aoMudar={() => setTentativa((t) => t + 1)} />

            {/* Item 27: a coordenacao gere a equipe; os demais a veem. */}
            {perfilAtivo === 'COORDENADOR' ? (
              <Cartao>
                <h2 className="text-lg font-bold">Equipe multiprofissional</h2>
                <EquipeDoPaciente pacienteId={p.id} nomeDoPaciente={p.nome} aoMudar={() => setTentativa((t) => t + 1)} />
              </Cartao>
            ) : (
            <Cartao>
              <h2 className="text-lg font-bold">Equipe multiprofissional</h2>
              <ul className="mt-3 grid gap-2 [&>*]:min-w-0 lg:grid-cols-2 2xl:grid-cols-3">
                {p.equipe.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-linha bg-sup px-3 py-2.5">
                    <span>
                      <b>{e.nome}</b>
                      <span className="block text-sm text-tinta2">{e.especialidade}</span>
                    </span>
                    {e.id === p.profissionalResponsavelId && (
                      <Etiqueta tom="ok" simbolo="✓">Responsável pelo caso</Etiqueta>
                    )}
                  </li>
                ))}
              </ul>
            </Cartao>
            )}

            {/* Item 27: so a equipe ve; quem le com a supervisao recebe nulo. */}
            {p.acessosDeSupervisao && <AcessosDeSupervisao acessos={p.acessosDeSupervisao} />}

            <Cartao>
              <h2 className="text-lg font-bold">Vínculo escolar</h2>
              {p.vinculosEscolares.length === 0 ? (
                // Sem acao: quem autoriza e a familia, na area dela.
                <p className="mt-1 text-tinta2">
                  Nenhuma escola tem acesso aos dados de {p.nome.split(' ')[0]}.
                </p>
              ) : (
                <ul className="mt-3 grid gap-2 [&>*]:min-w-0 lg:grid-cols-2 2xl:grid-cols-3">
                  {p.vinculosEscolares.map((v) => {
                    const s = SITUACAO_CONSENTIMENTO[v.situacaoConsentimento]
                    return (
                      <li key={v.vinculoId} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-linha bg-sup px-3 py-2.5">
                        <span>
                          <b>{v.escola}</b>
                          <span className="block text-sm text-tinta2">
                            {v.turma} · {v.turno} · {v.professor} ({v.atuacao})
                          </span>
                        </span>
                        <Etiqueta tom={s.tom} simbolo={s.simbolo}>{s.rotulo}</Etiqueta>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Cartao>

            <EventosComportamentais pacienteId={p.id} primeiroNome={p.nome.split(' ')[0]} />

            <ProximasSessoes pacienteId={p.id} primeiroNome={p.nome.split(' ')[0]} usuarioId={usuario?.id} />

            <Cartao>
              <h2 className="text-lg font-bold">Histórico resumido</h2>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
                <dt className="font-bold">Sessões encerradas</dt>
                <dd className="tabular-nums">{p.totalSessoes}</dd>
                <dt className="font-bold">Última sessão</dt>
                <dd>{p.ultimaSessaoEm ? emData(p.ultimaSessaoEm) : 'Nenhuma sessão registrada'}</dd>
              </dl>
            </Cartao>

            <HistoricoDeSessoes pacienteId={p.id} equipe={p.equipe} />

            <section aria-labelledby="h-acoes">
              <h2 id="h-acoes" className="mb-3 text-lg font-bold">Ações</h2>
              <div className="flex flex-wrap gap-2">
                <BotaoLink para={`/app/clinica/pacientes/${p.id}/plano`} area="cli">
                  Abrir o plano terapêutico
                </BotaoLink>
                {!supervisao && (
                  <BotaoLink para={`/app/clinica/pacientes/${p.id}/sessao`} area="cli" variante="secundaria">
                    Iniciar sessão
                  </BotaoLink>
                )}
                <BotaoLink para={`/app/clinica/pacientes/${p.id}/atividades`} area="cli" variante="secundaria">
                  Atividades para casa
                </BotaoLink>
                <BotaoLink para={`/app/clinica/pacientes/${p.id}/evolucao`} area="cli" variante="secundaria">
                  Ver evolução por objetivo
                </BotaoLink>
                <BotaoLink para={`/app/clinica/pacientes/${p.id}/relatorio`} area="cli" variante="secundaria">
                  Emitir relatório
                </BotaoLink>
                <BotaoLink para={`/app/clinica/pacientes/${p.id}/trilha`} area="cli" variante="secundaria">
                  Trilha de autonomia
                </BotaoLink>
              </div>
            </section>
          </>
        )
      })()}
    </Tela>
  )
}
