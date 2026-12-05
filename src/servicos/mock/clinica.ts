import type { ServicoOcorrencia, ServicoPlano, ServicoSessao } from '@sinctea/compartilhado'
import {
  ErroServico, type DadosCartao, type ItemAgenda, type Objetivo, type OcorrenciaComportamental,
  type PlanoTerapeutico, type Sessao,
} from '@sinctea/compartilhado'
import {
  DOMINIO_SO_NO_VIGENTE, ehPreliminar, erroDaEvolucao, itensPreenchidos, JA_DOMINADO, objetivoAtingiuCriterio, planoEditavel,
  validarCartao, validarDevolucaoPlano, validarNovoObjetivo, validarNovoPlano,
} from '@sinctea/compartilhado/dominio/regras'
import { montarEvolucao } from '@sinctea/compartilhado/dominio/evolucao'
import { diaCivilEm, emDataCivil, inicioDoDia } from '@sinctea/compartilhado/dominio/datas'
import {
  TOQUE_COM_OUTRO_CONTEUDO, erroDaIdentificacaoDoToque, lerInstanteComFuso, mesmoToque,
} from '@sinctea/compartilhado/dominio/toque'
import {
  LOCAL_PADRAO, SO_CANCELA_AGENDADA, SO_QUEM_CONDUZ_CANCELA, agendamentoPreenchido, conflitoDeHorario, conflitoDoDia,
  diaDoAgendamento, quandoEmManaus, recusaDoInicio, validarAgendamento,
} from '@sinctea/compartilhado/dominio/agenda'
import { anterioresQueMudaram } from '@sinctea/compartilhado/dominio/auditoria'
import { jsonCanonico } from '@sinctea/compartilhado/dominio/hash'
import { daEquipe, exigirPacienteClinico, lerPacienteClinico, type OpcoesDoAlcance } from './acesso'
import {
  auditar, banco, exigirPerfil, exigirSessao, exigirValido, gerarId, naoEncontrado, negar, paginar,
  relogio, responder, type SessaoServidor,
} from './infra'

// ---------------------------------------------------------------- Plano

function buscarPlano(planoId: string): PlanoTerapeutico {
  return banco.planos.find((p) => p.id === planoId) ?? naoEncontrado('Plano terapêutico')
}

/** Alteracao do plano: equipe do paciente ou coordenacao. */
function exigirPlanoEditavel(planoId: string): { sessao: SessaoServidor; plano: PlanoTerapeutico } {
  const plano = buscarPlano(planoId)
  const { sessao } = exigirPacienteClinico(plano.pacienteId, 'PlanoTerapeutico')
  return { sessao, plano }
}

function exigirPlanoAguardando(planoId: string): { sessao: SessaoServidor; plano: PlanoTerapeutico } {
  const plano = buscarPlano(planoId)
  const sessao = exigirPerfil(['COORDENADOR'], 'PlanoTerapeutico', plano.pacienteId)
  if (plano.status !== 'AGUARDANDO_VALIDACAO') {
    throw new ErroServico('CONFLITO', 'Este plano não está aguardando validação.')
  }
  /*
   * Quem escreveu nao valida. O coordenador tambem atende, e sem esta recusa a
   * validacao viraria assinatura do proprio trabalho — a dupla conferencia da
   * regra 4 deixaria de existir justamente onde ela e o controle de qualidade.
   */
  if (plano.autorId === sessao.usuario.id) {
    throw new ErroServico(
      'CONFLITO',
      'Você escreveu este plano. A validação precisa de outra pessoa da coordenação.',
    )
  }
  return { sessao, plano }
}

export const planosMock: ServicoPlano = {
  obterPorPaciente: (pacienteId) => responder(() => {
    // Tela 12 (item 27): a coordenacao de fora da equipe le, sem motivo, o plano que aguarda validacao.
    const { sessao } = lerPacienteClinico(pacienteId, 'PlanoTerapeutico', {
      validacao: (p) => banco.planos.find((x) => x.pacienteId === p.id)?.status === 'AGUARDANDO_VALIDACAO',
    })
    const plano = banco.planos.find((p) => p.pacienteId === pacienteId) ?? naoEncontrado('Plano terapêutico')
    auditar(sessao, { acao: 'LEITURA_AUTORIZADA', entidade: 'PlanoTerapeutico', idEntidade: plano.id, pacienteId, detalhe: 'Leitura do plano.' })
    return plano
  }),

  adicionarObjetivo: (planoId, dados) => responder(() => {
    const { sessao, plano } = exigirPlanoEditavel(planoId)
    // Item 10: como no servidor, objetivo novo so em rascunho ou devolvido.
    if (!planoEditavel(plano.status)) throw new ErroServico('CONFLITO', 'O plano só se edita em rascunho ou devolvido pela coordenação. Vigente ou em validação, ele fica como está.')
    exigirValido(validarNovoObjetivo(dados))
    const objetivo: Objetivo = {
      id: gerarId('o'),
      planoId,
      dominio: dados.dominio.trim(),
      descricaoTecnica: dados.descricaoTecnica.trim(),
      // Gravada exatamente como o terapeuta escreveu. Nenhuma geracao automatica.
      descricaoAcessivel: dados.descricaoAcessivel.trim(),
      status: 'NAO_INICIADO',
      dominadoEm: null,
      percentualAtual: 0,
      criterio: { ...dados.criterio },
    }
    plano.objetivos.push(objetivo)
    auditar(sessao, { acao: 'CRIACAO', entidade: 'Objetivo', idEntidade: objetivo.id, pacienteId: plano.pacienteId, detalhe: `Objetivo em ${objetivo.dominio}.` })
    return objetivo
  }),

  // As mesmas regras do servidor: so em rascunho ou devolvido, e a trilha com
  // o valor anterior so dos campos que mudaram.
  editarObjetivo: (objetivoId, dados) => responder(() => {
    const plano = banco.planos.find((p) => p.objetivos.some((o) => o.id === objetivoId)) ?? naoEncontrado('Objetivo')
    const { sessao } = exigirPlanoEditavel(plano.id)
    if (!planoEditavel(plano.status)) throw new ErroServico('CONFLITO', 'O plano só se edita em rascunho ou devolvido pela coordenação. Vigente ou em validação, ele fica como está.')
    const objetivo = plano.objetivos.find((o) => o.id === objetivoId)!
    exigirValido(validarNovoObjetivo({ dominio: objetivo.dominio, ...dados }))
    const depois = {
      descricaoTecnica: dados.descricaoTecnica.trim(), descricaoAcessivel: dados.descricaoAcessivel.trim(),
      percentualMinimo: dados.criterio.percentualMinimo, sessoesConsecutivas: dados.criterio.sessoesConsecutivas,
    }
    const anteriores = anterioresQueMudaram({
      descricaoTecnica: objetivo.descricaoTecnica, descricaoAcessivel: objetivo.descricaoAcessivel,
      percentualMinimo: objetivo.criterio.percentualMinimo, sessoesConsecutivas: objetivo.criterio.sessoesConsecutivas,
    }, depois)
    if (!anteriores) return objetivo
    objetivo.descricaoTecnica = depois.descricaoTecnica
    objetivo.descricaoAcessivel = depois.descricaoAcessivel
    objetivo.criterio = { percentualMinimo: depois.percentualMinimo, sessoesConsecutivas: depois.sessoesConsecutivas }
    auditar(sessao, {
      acao: 'ALTERACAO', entidade: 'Objetivo', idEntidade: objetivo.id, pacienteId: plano.pacienteId,
      detalhe: 'Objetivo editado com o plano em rascunho ou devolvido.', valorAnterior: jsonCanonico(anteriores),
    })
    return objetivo
  }),

  editarDatas: (planoId, dados) => responder(() => {
    const { sessao, plano } = exigirPlanoEditavel(planoId)
    if (!planoEditavel(plano.status)) throw new ErroServico('CONFLITO', 'O plano só se edita em rascunho ou devolvido pela coordenação. Vigente ou em validação, ele fica como está.')
    exigirValido(validarNovoPlano(dados))
    const anteriores = anterioresQueMudaram({ dataInicio: plano.dataInicio, dataRevisao: plano.dataRevisao }, { dataInicio: dados.dataInicio, dataRevisao: dados.dataRevisao })
    if (!anteriores) return plano
    plano.dataInicio = dados.dataInicio
    plano.dataRevisao = dados.dataRevisao
    auditar(sessao, {
      acao: 'ALTERACAO', entidade: 'PlanoTerapeutico', idEntidade: plano.id, pacienteId: plano.pacienteId,
      detalhe: 'Datas do plano editadas com o plano em rascunho ou devolvido.', valorAnterior: jsonCanonico(anteriores),
    })
    return plano
  }),

  enviarParaValidacao: (planoId) => responder(() => {
    const { sessao, plano } = exigirPlanoEditavel(planoId)
    if (plano.objetivos.length === 0) {
      throw new ErroServico('VALIDACAO', 'Adicione ao menos um objetivo antes de enviar o plano.')
    }
    if (plano.status === 'AGUARDANDO_VALIDACAO') throw new ErroServico('CONFLITO', 'O plano já aguarda validação.')
    plano.status = 'AGUARDANDO_VALIDACAO'
    auditar(sessao, { acao: 'ALTERACAO', entidade: 'PlanoTerapeutico', idEntidade: plano.id, pacienteId: plano.pacienteId, detalhe: 'Enviado para validação.' })
    return plano
  }),

  listarAguardandoValidacao: (filtro = {}) => responder(() => {
    exigirPerfil(['COORDENADOR'], 'PlanoTerapeutico')
    const itens = banco.planos
      .filter((p) => p.status === 'AGUARDANDO_VALIDACAO')
      .map((p) => ({
        planoId: p.id,
        paciente: { id: p.pacienteId, nome: banco.pacientes.find((x) => x.id === p.pacienteId)?.nome ?? '—' },
        autor: {
          id: p.autorId,
          nome: banco.profissionais.find((x) => x.id === p.autorId)?.nome ?? '—',
          especialidade: banco.profissionais.find((x) => x.id === p.autorId)?.especialidade ?? '',
        },
        // O mock nao guarda a data do envio; usa o inicio do plano como aproximacao.
        enviadoEm: inicioDoDia(p.dataInicio).toISOString(),
        totalObjetivos: p.objetivos.length,
      }))
      .sort((a, b) => a.enviadoEm.localeCompare(b.enviadoEm))
    return paginar(itens, filtro)
  }),

  aprovar: (planoId) => responder(() => {
    const { sessao, plano } = exigirPlanoAguardando(planoId)
    plano.status = 'VIGENTE'
    plano.observacaoValidacao = null
    plano.ultimaRevisaoEm = relogio.agora().toISOString()
    auditar(sessao, { acao: 'ALTERACAO', entidade: 'PlanoTerapeutico', idEntidade: plano.id, pacienteId: plano.pacienteId, detalhe: 'Plano aprovado.' })
    return plano
  }),

  devolver: (planoId, observacao) => responder(() => {
    const { sessao, plano } = exigirPlanoAguardando(planoId)
    const erro = validarDevolucaoPlano(observacao)
    if (erro) exigirValido({ observacao: erro })
    plano.status = 'DEVOLVIDO'
    plano.observacaoValidacao = observacao.trim()
    auditar(sessao, { acao: 'ALTERACAO', entidade: 'PlanoTerapeutico', idEntidade: plano.id, pacienteId: plano.pacienteId, detalhe: 'Plano devolvido com observação.' })
    return plano
  }),

  /**
   * Unico caminho para status === 'DOMINADO'. A invariante do modelo e
   * status === 'DOMINADO' se, e so se, dominadoEm !== null: os dois campos
   * so mudam aqui, juntos.
   */
  confirmarDominio: (objetivoId) => responder(() => {
    const plano = banco.planos.find((p) => p.objetivos.some((o) => o.id === objetivoId))
    if (!plano) naoEncontrado('Objetivo')
    const { sessao } = exigirPacienteClinico(plano.pacienteId, 'Objetivo')
    const objetivo = plano.objetivos.find((o) => o.id === objetivoId)!

    // Item 16: so no plano vigente.
    if (plano.status !== 'VIGENTE') throw new ErroServico('CONFLITO', DOMINIO_SO_NO_VIGENTE)
    if (objetivo.status === 'DOMINADO') throw new ErroServico('CONFLITO', JA_DOMINADO)
    const sessoes = banco.sessoes.filter((s) => s.pacienteId === plano.pacienteId)
    if (!objetivoAtingiuCriterio(sessoes, objetivoId, objetivo.criterio)) {
      throw new ErroServico(
        'CONFLITO',
        `O critério ainda não foi atingido: ${objetivo.criterio.percentualMinimo}% em ${objetivo.criterio.sessoesConsecutivas} sessões consecutivas.`,
      )
    }

    objetivo.status = 'DOMINADO'
    objetivo.dominadoEm = relogio.agora().toISOString()
    // Quem confirmou fica na auditoria, nao num campo novo do objetivo.
    auditar(sessao, {
      acao: 'ALTERACAO', entidade: 'Objetivo', idEntidade: objetivo.id,
      pacienteId: plano.pacienteId, detalhe: 'Domínio confirmado.',
    })
    return objetivo
  }),

  /** Item 16: a mesma montagem do servidor (montarEvolucao), sobre os dados do paciente. */
  obterEvolucao: (objetivoId) => responder(() => {
    const plano = banco.planos.find((p) => p.objetivos.some((o) => o.id === objetivoId))
    if (!plano) naoEncontrado('Objetivo')
    const { sessao } = lerPacienteClinico(plano.pacienteId, 'Objetivo')
    const objetivo = plano.objetivos.find((o) => o.id === objetivoId)!
    const atividades = banco.atividades.filter((a) => a.pacienteId === plano.pacienteId)
    const daCasa = new Set(atividades.map((a) => a.id))
    const evolucao = montarEvolucao({
      objetivo,
      sessoes: banco.sessoes.filter((s) => s.pacienteId === plano.pacienteId),
      atividades,
      execucoes: banco.execucoes.filter((e) => daCasa.has(e.atividadeId)),
      ocorrencias: banco.ocorrenciasComportamentais.filter((o) => o.pacienteId === plano.pacienteId),
    })
    auditar(sessao, {
      acao: 'LEITURA_AUTORIZADA', entidade: 'Objetivo', idEntidade: objetivo.id,
      pacienteId: plano.pacienteId, detalhe: 'Evolução do objetivo.',
    })
    return evolucao
  }),

  criar: (pacienteId, dados) => responder(() => {
    const { sessao } = exigirPacienteClinico(pacienteId, 'PlanoTerapeutico')
    exigirValido(validarNovoPlano(dados))
    if (banco.planos.some((p) => p.pacienteId === pacienteId)) {
      throw new ErroServico('CONFLITO', 'Este paciente já tem plano terapêutico.')
    }
    const plano: PlanoTerapeutico = {
      id: gerarId('pl'), pacienteId, autorId: sessao.usuario.id, status: 'RASCUNHO',
      dataInicio: dados.dataInicio, dataRevisao: dados.dataRevisao, ultimaRevisaoEm: null,
      observacaoValidacao: null, objetivos: [],
    }
    banco.planos.push(plano)
    auditar(sessao, { acao: 'CRIACAO', entidade: 'PlanoTerapeutico', idEntidade: plano.id, pacienteId, detalhe: 'Plano criado em rascunho.' })
    return plano
  }),

  listarCartoes: (objetivoId) => responder(() => {
    const { sessao, plano } = objetivoAlcancado(objetivoId, { leitura: true })
    auditar(sessao, { acao: 'LEITURA_AUTORIZADA', entidade: 'CartaoEstrategia', pacienteId: plano.pacienteId, detalhe: 'Cartões de estratégias do objetivo.' })
    return banco.cartoes.filter((c) => c.objetivoId === objetivoId)
  }),

  /** Lacuna 5: o cartao nasce com conteudo, escrito pelo terapeuta (regra 4). */
  criarCartao: (objetivoId, dados) => responder(() => {
    const { sessao, plano } = objetivoAlcancado(objetivoId)
    const cartao = { id: gerarId('ce'), objetivoId, ...conteudoDoCartao(dados), atualizadoEm: relogio.agora().toISOString() }
    banco.cartoes.push(cartao)
    auditar(sessao, { acao: 'CRIACAO', entidade: 'CartaoEstrategia', idEntidade: cartao.id, pacienteId: plano.pacienteId, detalhe: `Cartão de estratégias criado: ${cartao.tituloSimples}.` })
    return cartao
  }),

  editarCartao: (cartaoId, dados) => responder(() => {
    const cartao = banco.cartoes.find((c) => c.id === cartaoId) ?? naoEncontrado('Cartão')
    const { sessao, plano } = objetivoAlcancado(cartao.objetivoId)
    Object.assign(cartao, conteudoDoCartao(dados), { atualizadoEm: relogio.agora().toISOString() })
    auditar(sessao, { acao: 'ALTERACAO', entidade: 'CartaoEstrategia', idEntidade: cartao.id, pacienteId: plano.pacienteId, detalhe: `Cartão de estratégias editado: ${cartao.tituloSimples}.` })
    return cartao
  }),
}

function objetivoAlcancado(objetivoId: string, opcoes: OpcoesDoAlcance = {}) {
  const plano = banco.planos.find((p) => p.objetivos.some((o) => o.id === objetivoId))
  if (!plano) naoEncontrado('Objetivo')
  const { sessao } = exigirPacienteClinico(plano.pacienteId, 'CartaoEstrategia', opcoes)
  return { sessao, plano }
}

function conteudoDoCartao(dados: DadosCartao): DadosCartao {
  const conteudo = {
    tituloSimples: dados.tituloSimples.trim(),
    oQueFazer: itensPreenchidos(dados.oQueFazer),
    oQueEvitar: itensPreenchidos(dados.oQueEvitar),
    sinalAlerta: dados.sinalAlerta.trim(),
  }
  exigirValido(validarCartao(conteudo))
  return conteudo
}

// ---------------------------------------------------------------- Sessao

function buscarSessao(sessaoId: string): Sessao {
  return banco.sessoes.find((s) => s.id === sessaoId) ?? naoEncontrado('Sessão')
}

/** So quem conduz a sessao registra nela (Sessao 0..* — 1 Profissional). */
function exigirConducao(sessaoId: string): Sessao {
  const sessao = buscarSessao(sessaoId)
  const { sessao: autenticada } = exigirPacienteClinico(sessao.pacienteId, 'Sessao')
  if (sessao.profissionalId !== autenticada.usuario.id) {
    throw new ErroServico('ACESSO_NEGADO', 'Somente o profissional que conduz a sessão pode registrar nela.')
  }
  return sessao
}

function exigirEmAndamento(sessao: Sessao): void {
  if (sessao.situacao !== 'EM_ANDAMENTO') {
    throw new ErroServico('CONFLITO', 'A sessão não está em andamento.')
  }
}

const itemDaAgenda = (s: Sessao): ItemAgenda => ({
  sessaoId: s.id,
  inicioPrevistoEm: s.inicioPrevistoEm,
  situacao: s.situacao,
  local: s.local,
  paciente: { id: s.pacienteId, nome: banco.pacientes.find((p) => p.id === s.pacienteId)?.nome ?? '—' },
  profissional: { id: s.profissionalId, nome: banco.profissionais.find((p) => p.id === s.profissionalId)?.nome ?? '—' },
})

/** O numero nasce no inicio, o seguinte ao maior do paciente: o cancelado nao gasta numero (item 19b). */
const proximoNumero = (pacienteId: string) =>
  Math.max(0, ...banco.sessoes.filter((s) => s.pacienteId === pacienteId).map((s) => s.numero ?? 0)) + 1

/** A agendada vira EM_ANDAMENTO com o numero dela; a pausada so volta a andar. */
function iniciarExistente(sessao: Sessao, agora: string): Sessao {
  if (sessao.situacao === 'AGENDADA') sessao.numero = proximoNumero(sessao.pacienteId)
  sessao.situacao = 'EM_ANDAMENTO'
  sessao.inicio ??= agora
  // Enquanto nao ha back-end (S06), nada subiu a lugar nenhum: o registro
  // aberto agora fica pendente, e a tela diz isso com estas palavras.
  sessao.statusSync = 'PENDENTE'
  return sessao
}

export const sessoesMock: ServicoSessao = {
  listarAgenda: (filtro = {}) => responder(() => {
    const autenticada = exigirPerfil(['TERAPEUTA', 'COORDENADOR'], 'Sessao')
    // O dia e o de Manaus, como no servidor (item 19b), e nao o da maquina.
    const dia = filtro.dia ?? diaCivilEm(relogio.agora())
    // Agenda e de quem atende: mesmo o coordenador ve apenas as proprias sessoes aqui,
    // e so dos pacientes da equipe dele (item 27): quem saiu da equipe deixa de ver o paciente.
    const daMinhaEquipe = (pacienteId: string) => banco.pacientes.some((p) => p.id === pacienteId && daEquipe(autenticada, p))
    const itens: ItemAgenda[] = banco.sessoes
      .filter((s) => s.profissionalId === autenticada.usuario.id && diaDoAgendamento(s.inicioPrevistoEm) === dia && daMinhaEquipe(s.pacienteId))
      .sort((a, b) => a.inicioPrevistoEm.localeCompare(b.inicioPrevistoEm) || a.id.localeCompare(b.id))
      .map(itemDaAgenda)
    auditar(autenticada, { acao: 'LEITURA_AUTORIZADA', entidade: 'Sessao', detalhe: `Agenda de ${emDataCivil(dia)}: ${itens.length}.` })
    return paginar(itens, filtro)
  }),

  listarProximas: (pacienteId, filtro = {}) => responder(() => {
    const { sessao } = lerPacienteClinico(pacienteId, 'Sessao')
    const hoje = diaCivilEm(relogio.agora())
    const itens = banco.sessoes
      .filter((s) => s.pacienteId === pacienteId && s.situacao === 'AGENDADA' && diaDoAgendamento(s.inicioPrevistoEm) >= hoje)
      .sort((a, b) => a.inicioPrevistoEm.localeCompare(b.inicioPrevistoEm) || a.id.localeCompare(b.id))
      .map(itemDaAgenda)
    auditar(sessao, { acao: 'LEITURA_AUTORIZADA', entidade: 'Sessao', pacienteId, detalhe: `Próximas sessões: ${itens.length}.` })
    return paginar(itens, filtro)
  }),

  listarPorPaciente: (pacienteId, filtro = {}) => responder(() => {
    const { sessao } = lerPacienteClinico(pacienteId, 'Sessao')
    auditar(sessao, { acao: 'LEITURA_AUTORIZADA', entidade: 'Sessao', pacienteId, detalhe: 'Histórico de sessões.' })
    // Da mais recente para a mais antiga; a agendada e a cancelada, sem numero, vao para o fim.
    const itens = banco.sessoes
      .filter((s) => s.pacienteId === pacienteId && (!filtro.situacao || s.situacao === filtro.situacao))
      .sort((a, b) => (b.numero ?? 0) - (a.numero ?? 0) || b.inicioPrevistoEm.localeCompare(a.inicioPrevistoEm))
    return paginar(itens, filtro)
  }),

  obter: (id) => responder(() => {
    const sessao = buscarSessao(id)
    lerPacienteClinico(sessao.pacienteId, 'Sessao')
    return sessao
  }),

  agendar: (pacienteId, dados) => responder(() => {
    const { sessao: autenticada } = exigirPacienteClinico(pacienteId, 'Sessao')
    exigirValido(validarAgendamento(dados, relogio.agora()))
    const { inicioPrevistoEm, local } = agendamentoPreenchido(dados)
    const inicio = inicioPrevistoEm!.toISOString()
    // No servidor, quem garante sao os dois indices unicos parciais; aqui, a mesma conferencia.
    const agendadas = banco.sessoes.filter((s) => s.situacao === 'AGENDADA' && s.profissionalId === autenticada.usuario.id)
    if (agendadas.some((s) => s.inicioPrevistoEm === inicio)) {
      throw new ErroServico('CONFLITO', conflitoDeHorario(inicio), { inicioPrevistoEm: conflitoDeHorario(inicio) })
    }
    if (agendadas.some((s) => s.pacienteId === pacienteId && diaDoAgendamento(s.inicioPrevistoEm) === diaDoAgendamento(inicio))) {
      throw new ErroServico('CONFLITO', conflitoDoDia(inicio), { inicioPrevistoEm: conflitoDoDia(inicio) })
    }
    const nova: Sessao = {
      id: gerarId('s'), pacienteId, profissionalId: autenticada.usuario.id, numero: null,
      inicioPrevistoEm: inicio, inicio: null, fim: null, local, situacao: 'AGENDADA', statusSync: 'SINCRONIZADO',
      evolucao: null, registros: [],
    }
    banco.sessoes.push(nova)
    auditar(autenticada, { acao: 'CRIACAO', entidade: 'Sessao', idEntidade: nova.id, pacienteId, detalhe: `Sessão agendada para ${quandoEmManaus(inicio)}.` })
    return nova
  }),

  cancelar: (sessaoId) => responder(() => {
    const sessao = buscarSessao(sessaoId)
    const { sessao: autenticada } = exigirPacienteClinico(sessao.pacienteId, 'Sessao')
    if (sessao.profissionalId !== autenticada.usuario.id) {
      negar(autenticada, {
        entidade: 'Sessao', idEntidade: sessao.id, pacienteId: sessao.pacienteId,
        detalhe: 'Cancelamento de sessão de outro profissional.',
      }, SO_QUEM_CONDUZ_CANCELA)
    }
    if (sessao.situacao !== 'AGENDADA') throw new ErroServico('CONFLITO', SO_CANCELA_AGENDADA)
    sessao.situacao = 'CANCELADA'
    auditar(autenticada, {
      acao: 'ALTERACAO', entidade: 'Sessao', idEntidade: sessao.id, pacienteId: sessao.pacienteId,
      detalhe: 'Agendamento cancelado.', valorAnterior: jsonCanonico({ situacao: 'AGENDADA' }),
    })
    return sessao
  }),

  iniciar: (pacienteId, sessaoAgendadaId) => responder(() => {
    const { sessao: autenticada } = exigirPacienteClinico(pacienteId, 'Sessao')
    const agora = relogio.agora()
    if (sessaoAgendadaId) {
      const agendada = buscarSessao(sessaoAgendadaId)
      if (agendada.pacienteId !== pacienteId || agendada.profissionalId !== autenticada.usuario.id) {
        throw new ErroServico('ACESSO_NEGADO', 'Esta sessão está agendada para outro profissional.')
      }
      if (agendada.situacao === 'EM_ANDAMENTO') return agendada
      const recusa = recusaDoInicio(agendada, agora)
      if (recusa) throw new ErroServico('CONFLITO', recusa)
      return iniciarExistente(agendada, agora.toISOString())
    }
    // Sem o id, o agendamento de hoje de quem pede, se houver (tela 7).
    const deHoje = banco.sessoes.find((s) => s.pacienteId === pacienteId && s.profissionalId === autenticada.usuario.id &&
      s.situacao === 'AGENDADA' && diaDoAgendamento(s.inicioPrevistoEm) === diaCivilEm(agora))
    if (deHoje) return iniciarExistente(deHoje, agora.toISOString())
    const nova: Sessao = {
      id: gerarId('s'),
      pacienteId,
      profissionalId: autenticada.usuario.id,
      numero: proximoNumero(pacienteId),
      inicioPrevistoEm: agora.toISOString(),
      inicio: agora.toISOString(),
      fim: null,
      local: LOCAL_PADRAO,
      situacao: 'EM_ANDAMENTO',
      // Idem: sessao aberta agora nasce pendente de sincronizacao.
      statusSync: 'PENDENTE',
      evolucao: null,
      registros: [],
    }
    banco.sessoes.push(nova)
    auditar(autenticada, { acao: 'CRIACAO', entidade: 'Sessao', idEntidade: nova.id, pacienteId, detalhe: 'Sessão iniciada.' })
    return nova
  }),

  registrarAtividade: (sessaoId, objetivoId, resultado, toque) => responder(() => {
    const sessao = exigirConducao(sessaoId)
    // O reenvio do mesmo toque devolve o que ja estava gravado (item 22), mesmo
    // que a sessao ja tenha mudado: ele foi aceito quando chegou da primeira vez.
    const gravado = toque && banco.sessoes.flatMap((s) => s.registros.map((r) => ({ ...r, sessaoId: s.id })))
      .find((r) => r.id === toque.id)
    if (gravado && toque) {
      if (!mesmoToque(gravado, { sessaoId, objetivoId, resultado, ocorridoEm: toque.ocorridoEm })) {
        throw new ErroServico('CONFLITO', TOQUE_COM_OUTRO_CONTEUDO)
      }
      const { sessaoId: _daSessao, ...registro } = gravado
      return registro
    }
    exigirEmAndamento(sessao)
    const plano = banco.planos.find((p) => p.pacienteId === sessao.pacienteId)
    if (!plano?.objetivos.some((o) => o.id === objetivoId)) {
      throw new ErroServico('VALIDACAO', 'O objetivo não pertence ao plano deste paciente.')
    }
    const agora = relogio.agora()
    if (toque) exigirValido(erroDaIdentificacaoDoToque(toque, sessao.inicio, agora))
    const registro = {
      id: toque?.id ?? gerarId('ra'),
      objetivoId,
      ordem: sessao.registros.length + 1,
      resultado,
      ocorridoEm: toque ? lerInstanteComFuso(toque.ocorridoEm)!.toISOString() : agora.toISOString(),
    }
    sessao.registros.push(registro)
    return registro
  }),

  desfazerUltimoRegistro: (sessaoId) => responder(() => {
    const sessao = exigirConducao(sessaoId)
    exigirEmAndamento(sessao)
    sessao.registros.pop()
    return sessao
  }),

  pausar: (sessaoId) => responder(() => {
    const sessao = exigirConducao(sessaoId)
    exigirEmAndamento(sessao)
    sessao.situacao = 'PAUSADA'
    return sessao
  }),

  encerrar: (sessaoId, evolucao) => responder(() => {
    const sessao = exigirConducao(sessaoId)
    if (sessao.situacao !== 'EM_ANDAMENTO' && sessao.situacao !== 'PAUSADA') {
      throw new ErroServico('CONFLITO', 'A sessão não está aberta.')
    }
    // A mesma regra do servidor: a evolucao e do profissional, e sem ela nao se encerra.
    const erro = erroDaEvolucao(evolucao)
    if (erro) throw new ErroServico('VALIDACAO', erro, { evolucao: erro })
    sessao.evolucao = evolucao
    sessao.situacao = 'ENCERRADA'
    sessao.fim = relogio.agora().toISOString()
    auditar(exigirSessao(), { acao: 'ALTERACAO', entidade: 'Sessao', idEntidade: sessao.id, pacienteId: sessao.pacienteId, detalhe: `Sessão encerrada com ${sessao.registros.length} registros.` })
    return sessao
  }),
}

// ---------------------------------------------------------------- Ocorrencia comportamental

export const ocorrenciasMock: ServicoOcorrencia = {
  listarPorPaciente: (pacienteId, filtro = {}) => responder(() => {
    const { sessao } = lerPacienteClinico(pacienteId, 'OcorrenciaComportamental')
    auditar(sessao, { acao: 'LEITURA_AUTORIZADA', entidade: 'OcorrenciaComportamental', pacienteId, detalhe: 'Histórico de ocorrências.' })
    const itens = banco.ocorrenciasComportamentais
      .filter((o) => o.pacienteId === pacienteId)
      .filter((o) => !filtro.origem || o.origem === filtro.origem)
      .filter((o) => !filtro.desde || o.ocorridaEm >= filtro.desde)
      .sort((a, b) => b.ocorridaEm.localeCompare(a.ocorridaEm))
    return paginar(itens, filtro)
  }),

  registrarNaSessao: (sessaoId, dados) => responder(() => {
    const sessao = exigirConducao(sessaoId)
    exigirEmAndamento(sessao)
    const erros: Record<string, string> = {}
    if (!dados.antecedente.trim()) erros.antecedente = 'Descreva o que aconteceu antes.'
    if (!dados.comportamento.trim()) erros.comportamento = 'Descreva o comportamento.'
    if (!dados.consequencia.trim()) erros.consequencia = 'Descreva o que aconteceu depois.'
    if (![1, 2, 3, 4, 5].includes(dados.intensidade)) erros.intensidade = 'Escolha a intensidade, de 1 a 5.'
    exigirValido(erros)
    const ocorrencia: OcorrenciaComportamental = {
      id: gerarId('oc'),
      pacienteId: sessao.pacienteId,
      origem: 'CLINICA',
      ocorridaEm: relogio.agora().toISOString(),
      antecedente: dados.antecedente.trim(),
      comportamento: dados.comportamento.trim(),
      consequencia: dados.consequencia.trim(),
      intensidade: dados.intensidade,
      // Quem registra na sessao ja e o profissional: a leitura clinica e esta.
      leituraClinicaEm: relogio.agora().toISOString(),
      sessaoId,
      ocorrenciaEscolarId: null,
    }
    banco.ocorrenciasComportamentais.push(ocorrencia)
    return ocorrencia
  }),

  registrarLeituraClinica: (ocorrenciaId) => responder(() => {
    const ocorrencia = banco.ocorrenciasComportamentais.find((o) => o.id === ocorrenciaId)
      ?? naoEncontrado('Ocorrência')
    const { sessao } = exigirPacienteClinico(ocorrencia.pacienteId, 'OcorrenciaComportamental')
    if (!ehPreliminar(ocorrencia)) {
      throw new ErroServico('CONFLITO', 'A leitura clínica deste evento já foi registrada.')
    }
    ocorrencia.leituraClinicaEm = relogio.agora().toISOString()
    auditar(sessao, {
      acao: 'ALTERACAO', entidade: 'OcorrenciaComportamental', idEntidade: ocorrencia.id,
      pacienteId: ocorrencia.pacienteId, detalhe: 'Leitura clínica registrada.',
    })
    return ocorrencia
  }),

  listarAvisosDaEscola: (filtro = {}) => responder(() => {
    const sessao = exigirPerfil(['TERAPEUTA', 'COORDENADOR'], 'OcorrenciaEscolar')
    const desde = filtro.desde ?? new Date(relogio.agora().getTime() - 7 * 86_400_000).toISOString()
    const itens = banco.ocorrenciasEscolares
      .filter((o) => o.registradaEm >= desde)
      .sort((a, b) => b.registradaEm.localeCompare(a.registradaEm))
      .flatMap((o) => {
        const paciente = banco.pacientes.find((p) => p.id === o.pacienteId)
        // So a equipe do paciente, a coordenacao inclusive (item 27).
        if (!paciente || !daEquipe(sessao, paciente)) return []
        // O aviso e sobre o evento clinico que o relato gerou, e sai da lista
        // quando a leitura clinica acontece: o painel mostra o que ainda
        // espera pelo profissional, nao o historico da escola.
        const evento = banco.ocorrenciasComportamentais.find((c) => c.ocorrenciaEscolarId === o.id)
        if (!evento || !ehPreliminar(evento)) return []
        const vinculo = banco.vinculos.find((v) => v.id === o.vinculoId)
        const consentimento = banco.consentimentos.find((c) => c.id === vinculo?.consentimentoId)
        return [{
          ocorrenciaId: evento.id,
          paciente: { id: paciente.id, nome: paciente.nome },
          escola: banco.escolas.find((e) => e.id === consentimento?.escolaId)?.nome ?? '—',
          registradaEm: o.registradaEm,
          tipo: o.tipo,
          intensidade: o.intensidade,
        }]
      })
    return paginar(itens, filtro)
  }),
}
