import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Req } from '@nestjs/common'
import type {
  CartaoEstrategia, LinkPrimeiroAcesso, NivelSuporte, Objetivo, OcorrenciaComportamental, Origem, PacienteDetalhe, Pagina,
  PlanoTerapeutico, RegistroAtividade, ResponsavelCadastrado, Sessao, SituacaoPlano, SituacaoSessao,
} from '@sinctea/compartilhado'
import { envioNaTrilha } from '../email/na-trilha.js'
import { quandoEmManaus } from '@sinctea/compartilhado/dominio/agenda'
import { emDataCivil } from '@sinctea/compartilhado/dominio/datas'
import { jsonCanonico } from '@sinctea/compartilhado/dominio/hash'
import { detalheDaConcessao, ENTIDADE_SUPERVISAO } from '@sinctea/compartilhado/dominio/supervisao'
import { Auditar, Perfis, SemDadoDoPaciente } from '../acesso/metadados.js'
import { lerInstante, lerPaginacao, lerTexto } from '../http/paginacao.js'
import { textoOuVazio } from '../http/validacao.js'
import type { RequisicaoHttp } from '../http/tipos-http.js'
import { ServicoOcorrencias, type FiltroOcorrenciaServidor } from './servico-ocorrencias.js'
import { ServicoPacientes } from './servico-pacientes.js'
import { ServicoPlanos, type DoPaciente, type Editado } from './servico-planos.js'
import { ServicoSessoesClinicas, type Inicio } from './servico-sessoes-clinicas.js'
import { ServicoSupervisao } from './servico-supervisao.js'
import { ServicoEquipe, type EquipeAlterada } from './servico-equipe.js'

/**
 * As rotas da area clinica (docs/07, secao 0, item 3). Toda leitura e escrita
 * de dado do paciente e registrada pelo interceptador, pela declaracao de cada
 * rota (regra 6). Quando a rota chega pelo plano, pelo objetivo ou pela sessao,
 * o servico devolve de que paciente era o dado, e o controlador o entrega a
 * auditoria.
 */

const CLINICA = ['TERAPEUTA', 'COORDENADOR'] as const
const sessaoDe = (req: RequisicaoHttp) => req.sinctea!.sessao!
function doPaciente<T>(req: RequisicaoHttp, { resultado, pacienteId }: DoPaciente<T>): T {
  req.sinctea!.pacienteId = pacienteId
  return resultado
}
const deParametro = { parametro: 'id' }

/**
 * A edicao leva para a trilha o valor anterior so dos campos que mudaram. Sem
 * mudanca, nada foi escrito, e nada se registra.
 */
function comValorAnterior<T>(req: RequisicaoHttp, { resultado, pacienteId, valorAnterior }: Editado<T>): T {
  req.sinctea!.pacienteId = pacienteId
  if (valorAnterior === null) req.sinctea!.dispensarRegistro = true
  else req.sinctea!.valorAnterior = valorAnterior
  return resultado
}
/** Item 27: a lista nova sai na resposta; a anterior e o que mudou, na trilha. */
function comEquipeAlterada(req: RequisicaoHttp, { resultado, valorAnterior, detalhe }: EquipeAlterada) {
  req.sinctea!.valorAnterior = valorAnterior
  req.sinctea!.detalhe = detalhe
  return resultado
}

const ORIGENS: Origem[] = ['CLINICA', 'CASA', 'ESCOLA']

function lerFiltroOcorrencia(query: Record<string, unknown>): FiltroOcorrenciaServidor {
  const origem = lerTexto(query.origem) as Origem | undefined
  return {
    ...lerPaginacao(query),
    origem: origem && ORIGENS.includes(origem) ? origem : undefined,
    desde: lerInstante(query.desde, 'desde'),
  }
}

@Controller('pacientes')
@Perfis(...CLINICA)
export class ControladorPacientes {
  constructor(
    private readonly pacientes: ServicoPacientes,
    private readonly planos: ServicoPlanos,
    private readonly sessoes: ServicoSessoesClinicas,
    private readonly ocorrencias: ServicoOcorrencias,
    private readonly supervisao: ServicoSupervisao,
    private readonly equipe: ServicoEquipe,
  ) {}

  @Get()
  @Auditar({ entidade: 'Paciente', acao: 'LEITURA_AUTORIZADA', detalhe: (_q, r) => `Lista de pacientes: ${(r as Pagina<unknown>).total}.` })
  listar(@Req() req: RequisicaoHttp, @Query() query: Record<string, unknown>) {
    const nivel = Number(query.nivelSuporte)
    return this.pacientes.listar(sessaoDe(req), {
      ...lerPaginacao(query),
      id: lerTexto(query.id),
      busca: lerTexto(query.busca),
      profissionalId: lerTexto(query.profissionalId),
      nivelSuporte: [1, 2, 3].includes(nivel) ? (nivel as NivelSuporte) : undefined,
      situacaoPlano: lerTexto(query.situacaoPlano) as SituacaoPlano | undefined,
    })
  }

  @Get(':id')
  @Auditar({ entidade: 'Paciente', acao: 'LEITURA_AUTORIZADA', idEntidade: deParametro, pacienteId: deParametro, detalhe: 'Ficha do paciente.' })
  obter(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return this.pacientes.obter(sessaoDe(req), id)
  }

  @Post()
  @Auditar({
    entidade: 'Paciente', acao: 'CRIACAO', idEntidade: (_q, r) => (r as PacienteDetalhe).id,
    pacienteId: (_q, r) => (r as PacienteDetalhe).id, detalhe: 'Cadastro de paciente.',
  })
  criar(@Req() req: RequisicaoHttp, @Body() corpo: Record<string, unknown> | undefined) {
    return this.pacientes.criar(sessaoDe(req), corpo ?? {})
  }

  @Post(':id/responsaveis')
  @Auditar({
    entidade: 'VinculoFamiliar', acao: 'CRIACAO', pacienteId: deParametro,
    idEntidade: (_q, r) => (r as ResponsavelCadastrado).responsavel.id,
    // O token nunca entra na trilha: so que o link foi gerado.
    detalhe: (_q, r) => {
      const { responsavel: v, primeiroAcesso } = r as ResponsavelCadastrado
      return `Responsável na rede de apoio: ${v.nome} (${v.parentesco}${v.responsavelLegal ? ', responsável legal' : ''}).` +
        (primeiroAcesso ? ` Link de primeiro acesso gerado.${envioNaTrilha(primeiroAcesso.envio)}` : '')
    },
  })
  cadastrarResponsavel(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: Record<string, unknown> | undefined) {
    return this.pacientes.cadastrarResponsavel(sessaoDe(req), id, corpo ?? {})
  }

  @Post(':id/responsaveis/:responsavelId/acesso-inicial')
  @HttpCode(200)
  @Auditar({
    entidade: 'Usuario', acao: 'ALTERACAO', pacienteId: deParametro, idEntidade: { parametro: 'responsavelId' },
    detalhe: (_q, r) => 'Novo link de primeiro acesso do responsável; o anterior deixou de valer.' +
      envioNaTrilha((r as LinkPrimeiroAcesso).envio),
  })
  novoLinkDoResponsavel(@Req() req: RequisicaoHttp, @Param('id') id: string, @Param('responsavelId') responsavelId: string) {
    return this.pacientes.novoLinkDoResponsavel(sessaoDe(req), id, responsavelId)
  }

  /**
   * Item 8: o link para nova senha, so pela coordenacao. O motivo vai para a
   * trilha, com quem gerou; o token, nunca.
   */
  @Post(':id/responsaveis/:responsavelId/nova-senha')
  @HttpCode(200)
  @Perfis('COORDENADOR')
  @Auditar({
    entidade: 'Usuario', acao: 'ALTERACAO', pacienteId: deParametro, idEntidade: { parametro: 'responsavelId' },
    detalhe: (req, r) => 'Link para nova senha do responsável, gerado pela coordenação; o anterior deixou de valer. ' +
      `Motivo: ${textoOuVazio((req.body as { motivo?: unknown } | undefined)?.motivo)}` +
      envioNaTrilha((r as LinkPrimeiroAcesso).envio),
  })
  linkNovaSenhaDoResponsavel(
    @Req() req: RequisicaoHttp, @Param('id') id: string, @Param('responsavelId') responsavelId: string,
    @Body() corpo: { motivo?: unknown } | undefined,
  ) {
    return this.pacientes.linkNovaSenhaDoResponsavel(sessaoDe(req), id, responsavelId, corpo?.motivo)
  }

  /** Item 8: nome, telefone e parentesco; o e-mail, so com o primeiro acesso pendente. */
  @Put(':id/responsaveis/:responsavelId')
  @Auditar({
    entidade: 'Responsavel', acao: 'ALTERACAO', pacienteId: deParametro, idEntidade: { parametro: 'responsavelId' },
    detalhe: 'Dados do responsável na rede de apoio.',
  })
  async editarResponsavel(
    @Req() req: RequisicaoHttp, @Param('id') id: string, @Param('responsavelId') responsavelId: string,
    @Body() corpo: Record<string, unknown> | undefined,
  ) {
    return comValorAnterior(req, await this.pacientes.editarResponsavel(sessaoDe(req), id, responsavelId, corpo ?? {}))
  }

  /**
   * Item 27: como quem pede alcanca o paciente, antes de a tela abrir. Nao le
   * dado do paciente; a negativa — a da coordenacao de fora, com o motivo
   * SUPERVISAO_NECESSARIA — vai para a trilha, como toda negativa.
   */
  @Get(':id/alcance')
  @SemDadoDoPaciente('Paciente')
  obterAlcance(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return this.supervisao.obterAlcance(sessaoDe(req), id)
  }

  /**
   * Item 27: o acesso de supervisao. A concessao e a propria linha da trilha,
   * gravada pelo interceptador com o motivo; o gatilho do banco a torna
   * imutavel. Vale 8 horas, so para ler.
   */
  @Post(':id/supervisao')
  @Perfis('COORDENADOR')
  @Auditar({
    entidade: ENTIDADE_SUPERVISAO, acao: 'CONCESSAO_ACESSO', pacienteId: deParametro, idEntidade: deParametro,
    detalhe: (_q, r) => detalheDaConcessao((r as { motivo: string }).motivo),
  })
  pedirSupervisao(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: { motivo?: unknown } | undefined) {
    return this.supervisao.pedir(sessaoDe(req), id, corpo?.motivo)
  }

  /** Item 27: a equipe do paciente, so a coordenacao e sem supervisao: nomes e especialidades. */
  @Get(':id/equipe')
  @Perfis('COORDENADOR')
  @Auditar({ entidade: 'EquipePaciente', acao: 'LEITURA_AUTORIZADA', pacienteId: deParametro, idEntidade: deParametro, detalhe: 'Equipe do paciente.' })
  listarEquipe(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return this.equipe.listar(sessaoDe(req), id)
  }

  /** Item 27: incluir um profissional da clinica ativo; a trilha guarda a lista anterior. */
  @Post(':id/equipe')
  @HttpCode(200)
  @Perfis('COORDENADOR')
  @Auditar({ entidade: 'EquipePaciente', acao: 'ALTERACAO', pacienteId: deParametro, idEntidade: deParametro, detalhe: 'Equipe do paciente alterada.' })
  async incluirNaEquipe(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: { profissionalId?: unknown } | undefined) {
    return comEquipeAlterada(req, await this.equipe.incluir(sessaoDe(req), id, corpo?.profissionalId))
  }

  /** Item 27: retirar; o responsavel pelo caso nunca sai, e quem sai perde o acesso no pedido seguinte. */
  @Delete(':id/equipe/:profissionalId')
  @Perfis('COORDENADOR')
  @Auditar({ entidade: 'EquipePaciente', acao: 'ALTERACAO', pacienteId: deParametro, idEntidade: deParametro, detalhe: 'Equipe do paciente alterada.' })
  async retirarDaEquipe(@Req() req: RequisicaoHttp, @Param('id') id: string, @Param('profissionalId') profissionalId: string) {
    return comEquipeAlterada(req, await this.equipe.retirar(sessaoDe(req), id, profissionalId))
  }

  @Get(':id/plano')
  @Auditar({
    entidade: 'PlanoTerapeutico', acao: 'LEITURA_AUTORIZADA', pacienteId: deParametro,
    idEntidade: (_q, r) => (r as PlanoTerapeutico).id, detalhe: 'Leitura do plano.',
  })
  obterPlano(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return this.planos.obterPorPaciente(sessaoDe(req), id)
  }

  @Post(':id/plano')
  @Auditar({
    entidade: 'PlanoTerapeutico', acao: 'CRIACAO', pacienteId: deParametro,
    idEntidade: (_q, r) => (r as PlanoTerapeutico).id, detalhe: 'Plano criado em rascunho.',
  })
  criarPlano(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: Record<string, unknown> | undefined) {
    return this.planos.criar(sessaoDe(req), id, corpo ?? {})
  }

  @Get(':id/ocorrencias')
  @Auditar({ entidade: 'OcorrenciaComportamental', acao: 'LEITURA_AUTORIZADA', pacienteId: deParametro, detalhe: 'Eventos comportamentais.' })
  listarOcorrencias(@Req() req: RequisicaoHttp, @Param('id') id: string, @Query() query: Record<string, unknown>) {
    return this.ocorrencias.listarPorPaciente(sessaoDe(req), id, lerFiltroOcorrencia(query))
  }

  /** Item 19b: os agendamentos de hoje em diante, de qualquer profissional (tela 5). */
  @Get(':id/proximas-sessoes')
  @Auditar({
    entidade: 'Sessao', acao: 'LEITURA_AUTORIZADA', pacienteId: deParametro,
    detalhe: (_q, r) => `Próximas sessões: ${(r as Pagina<unknown>).total}.`,
  })
  listarProximas(@Req() req: RequisicaoHttp, @Param('id') id: string, @Query() query: Record<string, unknown>) {
    return this.sessoes.listarProximas(sessaoDe(req), id, lerPaginacao(query))
  }

  /** Item 19b: quem agenda e quem vai conduzir. */
  @Post(':id/agendamentos')
  @Auditar({
    entidade: 'Sessao', acao: 'CRIACAO', idEntidade: (_q, r) => (r as Sessao).id, pacienteId: deParametro,
    detalhe: (_q, r) => `Sessão agendada para ${quandoEmManaus((r as Sessao).inicioPrevistoEm)}.`,
  })
  agendar(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: Record<string, unknown> | undefined) {
    return this.sessoes.agendar(sessaoDe(req), id, corpo ?? {})
  }

  @Get(':id/sessoes')
  @Auditar({ entidade: 'Sessao', acao: 'LEITURA_AUTORIZADA', pacienteId: deParametro, detalhe: 'Histórico de sessões.' })
  listarSessoes(@Req() req: RequisicaoHttp, @Param('id') id: string, @Query() query: Record<string, unknown>) {
    return this.sessoes.listarPorPaciente(sessaoDe(req), id, {
      ...lerPaginacao(query), situacao: lerTexto(query.situacao) as SituacaoSessao | undefined,
    })
  }
}

@Controller()
@Perfis(...CLINICA)
export class ControladorPlanos {
  constructor(private readonly planos: ServicoPlanos) {}

  @Post('planos/:id/objetivos')
  @Auditar({
    entidade: 'Objetivo', acao: 'CRIACAO', idEntidade: (_q, r) => (r as Objetivo).id,
    detalhe: (_q, r) => `Objetivo em ${(r as Objetivo).dominio}.`,
  })
  async adicionarObjetivo(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: Record<string, unknown> | undefined) {
    return doPaciente(req, await this.planos.adicionarObjetivo(sessaoDe(req), id, corpo ?? {}))
  }

  @Put('objetivos/:id')
  @Auditar({
    entidade: 'Objetivo', acao: 'ALTERACAO', idEntidade: deParametro,
    detalhe: 'Objetivo editado com o plano em rascunho ou devolvido.',
  })
  async editarObjetivo(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: Record<string, unknown> | undefined) {
    return comValorAnterior(req, await this.planos.editarObjetivo(sessaoDe(req), id, corpo ?? {}))
  }

  @Put('planos/:id/datas')
  @Auditar({
    entidade: 'PlanoTerapeutico', acao: 'ALTERACAO', idEntidade: deParametro,
    detalhe: 'Datas do plano editadas com o plano em rascunho ou devolvido.',
  })
  async editarDatas(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: Record<string, unknown> | undefined) {
    return comValorAnterior(req, await this.planos.editarDatas(sessaoDe(req), id, corpo ?? {}))
  }

  @Post('planos/:id/envio')
  @HttpCode(200)
  @Auditar({
    entidade: 'PlanoTerapeutico', acao: 'ALTERACAO', idEntidade: deParametro,
    pacienteId: (_q, r) => (r as PlanoTerapeutico).pacienteId, detalhe: 'Enviado para validação.',
  })
  enviar(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return this.planos.enviarParaValidacao(sessaoDe(req), id)
  }

  @Get('planos/aguardando-validacao')
  @Perfis('COORDENADOR')
  @Auditar({
    entidade: 'PlanoTerapeutico', acao: 'LEITURA_AUTORIZADA',
    detalhe: (_q, r) => `Planos aguardando validação: ${(r as Pagina<unknown>).total}.`,
  })
  listarAguardando(@Query() query: Record<string, unknown>) {
    return this.planos.listarAguardandoValidacao(lerPaginacao(query))
  }

  @Post('planos/:id/aprovacao')
  @HttpCode(200)
  @Perfis('COORDENADOR')
  @Auditar({
    entidade: 'PlanoTerapeutico', acao: 'ALTERACAO', idEntidade: deParametro,
    pacienteId: (_q, r) => (r as PlanoTerapeutico).pacienteId, detalhe: 'Plano aprovado.',
  })
  aprovar(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return this.planos.aprovar(sessaoDe(req), id)
  }

  @Post('planos/:id/devolucao')
  @HttpCode(200)
  @Perfis('COORDENADOR')
  @Auditar({
    entidade: 'PlanoTerapeutico', acao: 'ALTERACAO', idEntidade: deParametro,
    pacienteId: (_q, r) => (r as PlanoTerapeutico).pacienteId, detalhe: 'Plano devolvido com observação.',
  })
  devolver(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: { observacao?: unknown } | undefined) {
    return this.planos.devolver(sessaoDe(req), id, corpo?.observacao)
  }

  @Post('objetivos/:id/dominio')
  @HttpCode(200)
  @Auditar({ entidade: 'Objetivo', acao: 'ALTERACAO', idEntidade: deParametro, detalhe: 'Domínio confirmado.' })
  async confirmarDominio(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return doPaciente(req, await this.planos.confirmarDominio(sessaoDe(req), id))
  }

  /** Tela 8 (item 16): uma linha por abertura, com o objetivo e o paciente. */
  @Get('objetivos/:id/evolucao')
  @Auditar({ entidade: 'Objetivo', acao: 'LEITURA_AUTORIZADA', idEntidade: deParametro, detalhe: 'Evolução do objetivo.' })
  async obterEvolucao(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return doPaciente(req, await this.planos.obterEvolucao(sessaoDe(req), id))
  }

  @Get('objetivos/:id/cartoes')
  @Auditar({ entidade: 'CartaoEstrategia', acao: 'LEITURA_AUTORIZADA', detalhe: 'Cartões de estratégias do objetivo.' })
  async listarCartoes(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return doPaciente(req, await this.planos.listarCartoes(sessaoDe(req), id))
  }

  @Post('objetivos/:id/cartoes')
  @Auditar({
    entidade: 'CartaoEstrategia', acao: 'CRIACAO', idEntidade: (_q, r) => (r as CartaoEstrategia).id,
    detalhe: (_q, r) => `Cartão de estratégias criado: ${(r as CartaoEstrategia).tituloSimples}.`,
  })
  async criarCartao(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: Record<string, unknown> | undefined) {
    return doPaciente(req, await this.planos.criarCartao(sessaoDe(req), id, corpo ?? {}))
  }

  @Put('cartoes/:id')
  @Auditar({
    entidade: 'CartaoEstrategia', acao: 'ALTERACAO', idEntidade: deParametro,
    detalhe: (_q, r) => `Cartão de estratégias editado: ${(r as CartaoEstrategia).tituloSimples}.`,
  })
  async editarCartao(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: Record<string, unknown> | undefined) {
    return doPaciente(req, await this.planos.editarCartao(sessaoDe(req), id, corpo ?? {}))
  }
}

/**
 * Avisos da escola e leitura clinica (item 6 do caminho principal): o fim do
 * ciclo clinica–escola. O relato do professor e evento preliminar; a leitura
 * clinica e do profissional habilitado.
 */
@Controller('ocorrencias')
@Perfis(...CLINICA)
export class ControladorOcorrencias {
  constructor(private readonly ocorrencias: ServicoOcorrencias) {}

  /** A lista atravessa pacientes: o registro guarda quantos avisos sairam, como a lista de pacientes. */
  @Get('avisos-escola')
  @Auditar({
    entidade: 'OcorrenciaEscolar', acao: 'LEITURA_AUTORIZADA',
    detalhe: (_q, r) => `Avisos da escola: ${(r as Pagina<unknown>).total}.`,
  })
  listarAvisos(@Req() req: RequisicaoHttp, @Query() query: Record<string, unknown>) {
    return this.ocorrencias.listarAvisosDaEscola(sessaoDe(req), lerFiltroOcorrencia(query))
  }

  @Post(':id/leitura-clinica')
  @HttpCode(200)
  @Auditar({
    entidade: 'OcorrenciaComportamental', acao: 'ALTERACAO', idEntidade: deParametro,
    detalhe: (_q, r) => `Leitura clínica registrada (evento de origem ${(r as OcorrenciaComportamental).origem}).`,
  })
  async registrarLeitura(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return doPaciente(req, await this.ocorrencias.registrarLeituraClinica(sessaoDe(req), id))
  }
}

/**
 * A agenda de quem pede (tela 3, item 19b). A lista atravessa pacientes: o
 * registro guarda o dia e quantas sessoes sairam, como os avisos da escola.
 */
@Controller('agenda')
@Perfis(...CLINICA)
export class ControladorAgenda {
  constructor(private readonly sessoes: ServicoSessoesClinicas) {}

  @Get()
  @Auditar({ entidade: 'Sessao', acao: 'LEITURA_AUTORIZADA', detalhe: 'Agenda.' })
  async listar(@Req() req: RequisicaoHttp, @Query() query: Record<string, unknown>) {
    const { pagina, dia } = await this.sessoes.listarAgenda(sessaoDe(req), { ...lerPaginacao(query), dia: lerTexto(query.dia) })
    req.sinctea!.detalhe = `Agenda de ${emDataCivil(dia)}: ${pagina.total}.`
    return pagina
  }
}

/** A trilha do inicio: criacao, alteracao com a situacao anterior, ou leitura. */
function registrarInicio(req: RequisicaoHttp, { sessao, como }: Inicio): Sessao {
  const ctx = req.sinctea!
  if (como === 'AGENDADA' || como === 'RETOMADA') {
    ctx.acao = 'ALTERACAO'
    ctx.valorAnterior = jsonCanonico({ situacao: como === 'AGENDADA' ? 'AGENDADA' : 'PAUSADA' })
    ctx.detalhe = como === 'AGENDADA' ? `Sessão agendada iniciada, com o número ${sessao.numero}.` : 'Sessão retomada.'
  } else if (como === 'JA_EM_ANDAMENTO') {
    ctx.acao = 'LEITURA_AUTORIZADA'
    ctx.detalhe = 'Sessão já em andamento.'
  }
  return sessao
}

@Controller('sessoes')
@Perfis(...CLINICA)
export class ControladorSessoes {
  constructor(private readonly sessoes: ServicoSessoesClinicas) {}

  @Get(':id')
  @Auditar({
    entidade: 'Sessao', acao: 'LEITURA_AUTORIZADA', idEntidade: deParametro,
    pacienteId: (_q, r) => (r as Sessao).pacienteId, detalhe: 'Leitura da sessão.',
  })
  obter(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return this.sessoes.obter(sessaoDe(req), id)
  }

  @Post()
  @Auditar({
    entidade: 'Sessao', acao: 'CRIACAO', idEntidade: (_q, r) => (r as Sessao).id,
    pacienteId: (_q, r) => (r as Sessao).pacienteId, detalhe: 'Sessão iniciada.',
  })
  async iniciar(@Req() req: RequisicaoHttp, @Body() corpo: { pacienteId?: unknown; sessaoAgendadaId?: unknown } | undefined) {
    return registrarInicio(req, await this.sessoes.iniciar(sessaoDe(req), corpo?.pacienteId, corpo?.sessaoAgendadaId))
  }

  /** Item 19b: so a agendada, so por quem vai conduzir; a situacao anterior vai para a trilha. */
  @Post(':id/cancelamento')
  @HttpCode(200)
  @Auditar({ entidade: 'Sessao', acao: 'ALTERACAO', idEntidade: deParametro, detalhe: 'Agendamento cancelado.' })
  async cancelar(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return comValorAnterior(req, await this.sessoes.cancelar(sessaoDe(req), id))
  }

  @Post(':id/registros')
  @Auditar({
    entidade: 'RegistroAtividade', acao: 'CRIACAO', idEntidade: (_q, r) => (r as RegistroAtividade).id,
    detalhe: (_q, r) => `Tentativa ${(r as RegistroAtividade).ordem}: ${(r as RegistroAtividade).resultado}.`,
  })
  async registrar(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: Record<string, unknown> | undefined) {
    const r = await this.sessoes.registrarAtividade(sessaoDe(req), id, corpo ?? {})
    // O reenvio do mesmo toque nao grava nada: nada se registra de novo (item 22).
    if (r.repetido) req.sinctea!.dispensarRegistro = true
    return doPaciente(req, r)
  }

  @Delete(':id/registros/ultimo')
  @Auditar({
    entidade: 'Sessao', acao: 'ALTERACAO', idEntidade: deParametro,
    pacienteId: (_q, r) => (r as Sessao).pacienteId, detalhe: 'Última tentativa desfeita.',
  })
  desfazer(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return this.sessoes.desfazerUltimoRegistro(sessaoDe(req), id)
  }

  @Post(':id/pausa')
  @HttpCode(200)
  @Auditar({
    entidade: 'Sessao', acao: 'ALTERACAO', idEntidade: deParametro,
    pacienteId: (_q, r) => (r as Sessao).pacienteId, detalhe: 'Sessão pausada.',
  })
  pausar(@Req() req: RequisicaoHttp, @Param('id') id: string) {
    return this.sessoes.pausar(sessaoDe(req), id)
  }

  @Post(':id/encerramento')
  @HttpCode(200)
  @Auditar({
    entidade: 'Sessao', acao: 'ALTERACAO', idEntidade: deParametro,
    pacienteId: (_q, r) => (r as Sessao).pacienteId,
    // A evolucao fica na sessao, e nao na trilha: a trilha diz que ela foi escrita, nao o que diz.
    detalhe: (_q, r) => `Sessão encerrada com ${(r as Sessao).registros.length} registros e a evolução.`,
  })
  encerrar(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: { evolucao?: unknown } | undefined) {
    return this.sessoes.encerrar(sessaoDe(req), id, corpo?.evolucao)
  }

  @Post(':id/ocorrencias')
  @Auditar({
    entidade: 'OcorrenciaComportamental', acao: 'CRIACAO', idEntidade: (_q, r) => (r as OcorrenciaComportamental).id,
    detalhe: 'Ocorrência registrada na sessão, com a leitura clínica de quem registrou.',
  })
  async registrarOcorrencia(@Req() req: RequisicaoHttp, @Param('id') id: string, @Body() corpo: Record<string, unknown> | undefined) {
    return doPaciente(req, await this.sessoes.registrarOcorrencia(sessaoDe(req), id, corpo ?? {}))
  }
}
