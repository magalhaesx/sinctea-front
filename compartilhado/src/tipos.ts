/**
 * Tipos da camada de dados, espelhando o diagrama de classes do SINCTEA.
 *
 * Sao os mesmos tipos para a implementacao simulada e para a API: trocar uma
 * pela outra nao muda nenhuma assinatura. Datas trafegam como texto ISO 8601.
 *
 * Os tipos de leitura da familia e da escola sao PROJECOES proprias, e nao o
 * Paciente ou o Objetivo inteiros. A restricao da regra 3 do CLAUDE.md e de
 * estrutura de dados: o que nao esta no tipo nao chega a tela.
 */

// ---------------------------------------------------------------- Comuns

/** Instante, em ISO 8601 com fuso: "2026-10-14T13:00:00.000Z". */
export type DataIso = string

/**
 * Dia do calendario, sem hora nem fuso: "AAAA-MM-DD". E o que o banco guarda
 * como date. Nunca vira objeto Date no dominio — "2026-12-31" lido como Date e
 * meia-noite UTC, que a oeste de Greenwich ja e o dia anterior. Ver
 * compartilhado/src/dominio/datas.ts.
 */
export type DataCivil = string

/** Toda listagem e paginada, mesmo com cinco registros (docs/01, secao 4). */
export interface Pagina<T> {
  itens: T[]
  total: number
  /** Comeca em 1. */
  pagina: number
  porPagina: number
}

export interface FiltroPaginacao {
  pagina?: number
  porPagina?: number
}

export type CodigoErro =
  | 'NAO_AUTENTICADO'
  | 'ACESSO_NEGADO'
  | 'NAO_ENCONTRADO'
  | 'VALIDACAO'
  | 'CONFLITO'
  | 'INDISPONIVEL'
  /** Tentativas de entrada demais em pouco tempo: espere e tente de novo. */
  | 'LIMITE_TENTATIVAS'

/**
 * Por que um ACESSO_NEGADO aconteceu, quando a tela precisa saber para dizer
 * algo diferente de "tente de novo". Mora no contrato porque o servidor
 * devolve o mesmo campo.
 */
export type MotivoNegativa =
  | 'CONSENTIMENTO_REVOGADO'
  | 'CONSENTIMENTO_EXPIRADO'
  | 'ESCOPO_NAO_AUTORIZADO'
  | 'FORA_DO_ALCANCE'
  /**
   * Item 27: a coordenacao, fora da equipe do paciente, sem supervisao
   * vigente. A tela pede o motivo do acesso de supervisao.
   */
  | 'SUPERVISAO_NECESSARIA'

/** Erro unico da camada de servicos. A interface decide o texto a partir do codigo. */
export class ErroServico extends Error {
  readonly codigo: CodigoErro
  /** Mensagens por campo, quando o codigo e VALIDACAO. */
  readonly campos: Record<string, string>
  /** So em ACESSO_NEGADO, e so quando o motivo muda o que a tela diz. */
  readonly motivo?: MotivoNegativa

  constructor(
    codigo: CodigoErro, mensagem: string, campos: Record<string, string> = {}, motivo?: MotivoNegativa,
  ) {
    super(mensagem)
    this.name = 'ErroServico'
    this.codigo = codigo
    this.campos = campos
    if (motivo) this.motivo = motivo
  }
}

// ---------------------------------------------------------------- Usuarios

export type Perfil = 'TERAPEUTA' | 'COORDENADOR' | 'ADMINISTRADOR' | 'RESPONSAVEL' | 'PROFESSOR'

/** Superclasse com autenticacao unica: Profissional, Responsavel e ProfessorAEE herdam dela. */
export interface Usuario {
  id: string
  nome: string
  email: string
  perfis: Perfil[]
  ativo: boolean
  ultimoAcessoEm: DataIso | null
}

export interface Profissional extends Usuario {
  tipo: 'PROFISSIONAL'
  especialidade: string
  registroConselho: string
}

export interface Responsavel extends Usuario {
  tipo: 'RESPONSAVEL'
  telefone: string
}

/**
 * Sem atributo proprio, de proposito: as associacoes e que a distinguem — e a
 * unica que participa de VinculoEscolar e assina OcorrenciaEscolar, e a conta
 * dela so nasce de convite.
 */
export interface ProfessorAEE extends Usuario {
  tipo: 'PROFESSOR_AEE'
}

export type UsuarioQualquer = Profissional | Responsavel | ProfessorAEE

/** Sessao autenticada: o usuario e o perfil com que ele esta agindo agora. */
export interface SessaoUsuario {
  usuario: Usuario
  perfilAtivo: Perfil
  /**
   * A especialidade de quem e da equipe, para a tela mostrar "nome ·
   * especialidade" no lugar do perfil (item 7). Nulo para quem nao e da
   * equipe, ou ainda nao a preencheu.
   */
  especialidade: string | null
  /**
   * A senha foi redefinida pelo link que a coordenacao gerou (item 8), e a
   * pessoa ainda nao deu ciencia: a tela mostra o aviso ate ela dar. Nulo no
   * mais das vezes.
   */
  avisoDeRedefinicao: AvisoDeRedefinicao | null
  /**
   * Em que vaga deste navegador a sessao esta (item 9): de 1 a 5, uma conta
   * por aba. A aba guarda o numero e o manda em toda chamada; o token fica no
   * cookie da vaga. Nulo onde nao ha vagas, como na implementacao simulada.
   */
  vaga: number | null
}

/**
 * Uma conta aberta neste navegador, como a aba nova a ve para escolher (item 9):
 * so a vaga, o nome e o perfil ativo. Nunca o token.
 */
export interface ContaAberta {
  vaga: number
  nome: string
  perfilAtivo: Perfil
}

/** Quando a senha foi redefinida, e a pedido de quem da coordenacao. */
export interface AvisoDeRedefinicao {
  redefinidaEm: DataIso
  aPedidoDe: string
}

/**
 * Primeiro acesso por link (docs/07, secao 0, lacuna 1): quem cadastra entrega
 * o link, e a pessoa define a propria senha. Uso unico, 72 horas.
 */
export type SituacaoPrimeiroAcesso = 'VALIDO' | 'USADO' | 'EXPIRADO' | 'INEXISTENTE'

/**
 * O mesmo link serve ao primeiro acesso, a nova senha que a clinica gera, com
 * motivo (itens 8 e 13), e a recuperacao que a propria pessoa pede pelo
 * "Esqueci minha senha", que vale 1 hora (item 23).
 */
export type FinalidadeAcesso = 'PRIMEIRO_ACESSO' | 'NOVA_SENHA' | 'RECUPERACAO'

/**
 * O que a tela do link mostra antes da senha: so o nome e o e-mail da conta,
 * para a pessoa reconhecer que o link e dela. Fora de VALIDO, os dois sao nulos;
 * a finalidade vem sempre que o link existe, para a tela dizer o que fazer com
 * o link que nao vale mais.
 */
export interface PrimeiroAcessoPublico {
  situacao: SituacaoPrimeiroAcesso
  nome: string | null
  email: string | null
  expiraEm: DataIso | null
  finalidade: FinalidadeAcesso | null
}

/**
 * O envio do link por e-mail (item 23). ENVIADO: o servico de e-mail aceitou a
 * mensagem. FALHOU: tentou e nao conseguiu. DESLIGADO: o servidor esta sem
 * envio configurado. Em qualquer caso, a tela mostra o link para copiar.
 */
export type SituacaoDoEnvio = 'ENVIADO' | 'FALHOU' | 'DESLIGADO'

export interface EnvioDoLink {
  situacao: SituacaoDoEnvio
  /** O e-mail da pessoa, para a tela dizer para onde foi. */
  para: string
}

/**
 * O link que quem cadastra entrega a pessoa. O token sai uma vez, nesta
 * resposta: o banco guarda so o resumo dele, e ninguem o le de volta. Desde o
 * item 23, ele tambem vai por e-mail; o envio diz se foi.
 */
export interface LinkPrimeiroAcesso {
  token: string
  expiraEm: DataIso
  envio: EnvioDoLink
}

/** Conta criada por quem cadastra: o usuario e o link do primeiro acesso dele. */
export interface ContaCriada {
  usuario: Usuario
  primeiroAcesso: LinkPrimeiroAcesso
}

/**
 * O que identifica o profissional no documento que ele assina. Fica fora da
 * projecao publica de Usuario: quem le a lista de contas nao precisa disto, e
 * quem responde pelo registro e o proprio dono.
 */
export interface DadosProfissionais {
  especialidade: string
  registroConselho: string
}

export interface FiltroUsuario extends FiltroPaginacao {
  busca?: string
  perfil?: Perfil
  ativo?: boolean
}

// ---------------------------------------------------------------- Paciente

/** Nivel de suporte conforme DSM-5-TR. A descricao por extenso vem de dominio/regras. */
export type NivelSuporte = 1 | 2 | 3

/**
 * Liga Responsavel e Paciente. O parentesco e a responsabilidade legal sao da
 * relacao, nao da pessoa: a mesma mae pode ser responsavel legal por um filho
 * e nao por outro.
 */
export interface VinculoFamiliar {
  id: string
  responsavelId: string
  pacienteId: string
  parentesco: string
  responsavelLegal: boolean
}

export interface Paciente {
  id: string
  nome: string
  dataNascimento: DataCivil
  nivelSuporte: NivelSuporte
  profissionalResponsavelId: string
  /** Equipe multiprofissional, incluindo o responsavel pelo caso. */
  equipeIds: string[]
  ativo: boolean
}

export type SituacaoPlano = 'RASCUNHO' | 'AGUARDANDO_VALIDACAO' | 'DEVOLVIDO' | 'VIGENTE' | 'SEM_PLANO'

export interface PacienteResumo {
  id: string
  nome: string
  idade: number
  nivelSuporte: NivelSuporte
  profissionalResponsavel: { id: string; nome: string; especialidade: string }
  situacaoPlano: SituacaoPlano
  ultimaSessaoEm: DataIso | null
  /**
   * Quem pede e da equipe do paciente (item 27). A coordenacao ve a lista de
   * todos, e a tela 4 marca "Fora da sua equipe"; o profissional da clinica
   * so ve a propria equipe.
   */
  daMinhaEquipe: boolean
}

/** Ficha do paciente (tela 5): o paciente com a rede de apoio e a equipe resolvidas. */
/** Uma pessoa da rede de apoio, como a ficha a mostra. */
export type ResponsavelNaFicha = VinculoFamiliar & {
  nome: string
  email: string
  telefone: string
  /** A conta ainda nao definiu senha: o link de primeiro acesso nao foi usado. */
  primeiroAcessoPendente: boolean
}

export interface PacienteDetalhe extends Paciente {
  idade: number
  redeApoio: ResponsavelNaFicha[]
  equipe: Array<{ id: string; nome: string; especialidade: string }>
  vinculosEscolares: Array<{
    vinculoId: string
    escola: string
    turma: string
    turno: string
    professor: string
    /** Regente, AEE ou acompanhante: nome sem funcao nao diz nada a equipe. */
    atuacao: string
    situacaoConsentimento: SituacaoConsentimento
  }>
  situacaoPlano: SituacaoPlano
  totalSessoes: number
  ultimaSessaoEm: DataIso | null
  /**
   * Os acessos de supervisao da coordenacao nos ultimos 30 dias, do mais
   * recente para o mais antigo (item 27): quem, quando e por que. So a equipe
   * do paciente os ve; para quem le com a supervisao, nulo.
   */
  acessosDeSupervisao: AcessoDeSupervisao[] | null
}

/**
 * Quem esta na equipe do paciente, como a coordenacao a gere (item 27): so
 * nome e especialidade, nada clinico. O responsavel pelo caso nunca sai.
 */
export interface MembroDaEquipe {
  id: string
  nome: string
  especialidade: string
  responsavelPeloCaso: boolean
}

/** Um acesso de supervisao, como a equipe o le na ficha (item 27). */
export interface AcessoDeSupervisao {
  coordenador: { id: string | null; nome: string }
  concedidoEm: DataIso
  ate: DataIso
  motivo: string
}

/**
 * Como quem pede alcanca o paciente agora (item 27): pela equipe, ou pela
 * supervisao da coordenacao, so leitura, ate `ate`. A coordenacao de fora sem
 * supervisao ouve ACESSO_NEGADO com o motivo SUPERVISAO_NECESSARIA.
 */
export type AlcanceDoPaciente =
  | { via: 'EQUIPE' }
  | { via: 'SUPERVISAO'; concedidaEm: DataIso; ate: DataIso; motivo: string }

export interface FiltroPaciente extends FiltroPaginacao {
  /** Um paciente so, pelo id: o nome do filtro da tela 13, sem abrir a ficha (item 27). */
  id?: string
  busca?: string
  profissionalId?: string
  nivelSuporte?: NivelSuporte
  situacaoPlano?: SituacaoPlano
}

export interface NovoPaciente {
  nome: string
  dataNascimento: DataCivil
  nivelSuporte: NivelSuporte
  profissionalResponsavelId: string
}

/**
 * Cadastro do responsavel na ficha (docs/07, secao 0, lacuna 2). O parentesco
 * e a autoridade legal sao da relacao com este paciente, e nao da conta.
 */
export interface NovoResponsavel {
  nome: string
  email: string
  telefone: string
  parentesco: string
  responsavelLegal: boolean
}

/**
 * O vinculo criado e, se a conta e nova ou ainda nao definiu senha, o link de
 * primeiro acesso. Conta que ja entra no sistema nao recebe link.
 */
export interface ResponsavelCadastrado {
  responsavel: ResponsavelNaFicha
  primeiroAcesso: LinkPrimeiroAcesso | null
}

/**
 * Edicao do responsavel na rede de apoio (item 8). Nome, telefone e parentesco
 * mudam a qualquer momento. O e-mail, so enquanto o primeiro acesso esta
 * pendente, para corrigir erro de digitacao: depois, ele e o login da pessoa,
 * e a clinica nao o troca. Quem responde legalmente nao se edita (limite
 * declarado em 18/10): o campo nem existe aqui.
 */
export interface EdicaoResponsavel {
  nome: string
  telefone: string
  parentesco: string
  /** Ausente, fica o que esta. */
  email?: string
}

// ---------------------------------------------------------------- Plano e objetivos

export type StatusObjetivo = 'NAO_INICIADO' | 'EM_AQUISICAO' | 'DOMINADO'

/** Composicao: o criterio nao existe sem o objetivo. */
export interface CriterioDominio {
  percentualMinimo: number
  sessoesConsecutivas: number
}

/**
 * Duas redacoes gravadas separadamente (regra 4 do CLAUDE.md). A acessivel e
 * escrita pelo terapeuta — nunca gerada automaticamente.
 */
export interface Objetivo {
  id: string
  planoId: string
  dominio: string
  descricaoTecnica: string
  descricaoAcessivel: string
  status: StatusObjetivo
  /**
   * Quando o dominio foi confirmado. INVARIANTE: status === 'DOMINADO' se, e
   * so se, dominadoEm !== null. O unico caminho de escrita e
   * servicos.planos.confirmarDominio() — quem promoveu fica na auditoria.
   */
  dominadoEm: DataIso | null
  percentualAtual: number
  criterio: CriterioDominio
}

export interface NovoObjetivo {
  dominio: string
  descricaoTecnica: string
  descricaoAcessivel: string
  criterio: CriterioDominio
}

/**
 * O que se edita num objetivo enquanto o plano esta em RASCUNHO ou DEVOLVIDO
 * (item 7): as duas redacoes e o criterio. O dominio fica.
 */
export interface EdicaoObjetivo {
  descricaoTecnica: string
  descricaoAcessivel: string
  criterio: CriterioDominio
}

/** O plano nasce em RASCUNHO, com as duas datas (docs/07, secao 0, lacuna 3). */
export interface NovoPlano {
  dataInicio: DataCivil
  dataRevisao: DataCivil
}

export interface PlanoTerapeutico {
  id: string
  pacienteId: string
  autorId: string
  status: Exclude<SituacaoPlano, 'SEM_PLANO'>
  dataInicio: DataCivil
  dataRevisao: DataCivil
  ultimaRevisaoEm: DataIso | null
  observacaoValidacao: string | null
  /** Composicao: objetivo nao existe sem plano. */
  objetivos: Objetivo[]
}

export interface PlanoParaValidacao {
  planoId: string
  paciente: { id: string; nome: string }
  autor: { id: string; nome: string; especialidade: string }
  enviadoEm: DataIso
  totalObjetivos: number
}

// ---------------------------------------------------------------- Sessao

export type Resultado = 'INDEPENDENTE' | 'AJUDA_GESTUAL' | 'AJUDA_FISICA' | 'SEM_RESPOSTA'
export type SituacaoSessao = 'AGENDADA' | 'EM_ANDAMENTO' | 'PAUSADA' | 'ENCERRADA' | 'CANCELADA'

export interface RegistroAtividade {
  id: string
  objetivoId: string
  /** Numero da tentativa dentro da sessao, a partir de 1. */
  ordem: number
  resultado: Resultado
  ocorridoEm: DataIso
}

/**
 * O que o aparelho da ao toque antes de envia-lo (item 22): o id, que o
 * servidor grava como o id do registro, e o instante do relogio do aparelho.
 * O reenvio com o mesmo id e o mesmo conteudo devolve o registro ja gravado.
 */
export interface IdentificacaoDoToque {
  id: string
  ocorridoEm: DataIso
}

/** Estado de sincronizacao do registro feito sem conexao. */
export type StatusSync = 'PENDENTE' | 'SINCRONIZADO'

/** Sessao 0..* — 1 Profissional ("conduzida por"). */
export interface Sessao {
  id: string
  pacienteId: string
  profissionalId: string
  /**
   * A ordem em que as sessoes do paciente comecaram, a partir de 1. Nulo na
   * agendada e na cancelada (item 19b): o numero nasce no inicio, e o
   * agendamento cancelado nao gasta numero. Evolucao, indicadores e relatorio
   * ordenam por ele.
   */
  numero: number | null
  /** Quando a sessao foi marcada para comecar; na sessao sem agendamento, o proprio inicio. */
  inicioPrevistoEm: DataIso
  inicio: DataIso | null
  fim: DataIso | null
  /** Onde a sessao aconteceu: sala, domicilio, escola. */
  local: string
  situacao: SituacaoSessao
  statusSync: StatusSync
  /**
   * O registro documental da sessao (Resolucao CFP 001/2009), escrito pelo
   * profissional ao encerrar — nunca gerado nem pre-preenchido, como a redacao
   * acessivel do objetivo. Nulo enquanto a sessao esta aberta. So a equipe do
   * paciente e a coordenacao o leem: a familia e a escola, nunca (regra 3).
   */
  evolucao: string | null
  registros: RegistroAtividade[]
}

export interface ItemAgenda {
  sessaoId: string
  inicioPrevistoEm: DataIso
  situacao: SituacaoSessao
  local: string
  paciente: { id: string; nome: string }
  profissional: { id: string; nome: string }
}

export interface FiltroAgenda extends FiltroPaginacao {
  /** Dia da agenda (AAAA-MM-DD), em Manaus. Padrao: hoje. */
  dia?: DataCivil
}

/**
 * O agendamento (item 19b): quem agenda e quem vai conduzir. A tela monta o
 * instante da data e da hora de Manaus (instanteEmManaus); a validacao e
 * validarAgendamento, a mesma no front, no mock e no servidor.
 */
export interface NovoAgendamento {
  inicioPrevistoEm: DataIso
  local: string
}

export interface FiltroSessao extends FiltroPaginacao {
  situacao?: SituacaoSessao
}

// ---------------------------------------------------------------- Ocorrencias

export type Origem = 'CLINICA' | 'CASA' | 'ESCOLA'
export type Intensidade = 1 | 2 | 3 | 4 | 5

/** Registro ABC. Quando vem da escola, entra como evento comportamental preliminar. */
export interface OcorrenciaComportamental {
  id: string
  pacienteId: string
  origem: Origem
  ocorridaEm: DataIso
  antecedente: string
  comportamento: string
  consequencia: string
  intensidade: Intensidade
  /**
   * Quando o profissional habilitado fez a leitura clinica do evento. Nulo
   * enquanto e apenas preliminar — use ehPreliminar() de dominio/regras.
   */
  leituraClinicaEm: DataIso | null
  sessaoId: string | null
  ocorrenciaEscolarId: string | null
}

export interface NovaOcorrenciaComportamental {
  antecedente: string
  comportamento: string
  consequencia: string
  intensidade: Intensidade
}

/** O que o professor observou. Sem vocabulario interpretativo. */
export interface OcorrenciaEscolar {
  id: string
  vinculoId: string
  pacienteId: string
  professorId: string
  /** Quando aconteceu na escola. */
  ocorridoEm: DataIso
  /** Quando o registro foi feito: e dele que corre a janela de correcao. */
  registradaEm: DataIso
  corrigidaEm: DataIso | null
  /** O que foi observado, em vocabulario nao interpretativo. */
  tipo: string
  intensidade: Intensidade
  /** Em que momento da rotina: entrada, recreio, troca de atividade. */
  contexto: string
}

/**
 * Opcoes fechadas, de proposito: o professor relata o que observou, sem campo
 * livre que convide a interpretar. A leitura clinica e do profissional.
 */
export interface NovaOcorrenciaEscolar {
  tipo: string
  intensidade: Intensidade
  contexto: string
}

export interface AvisoOcorrenciaEscolar {
  /**
   * O evento comportamental que o relato gerou na clinica: e ele que recebe a
   * leitura clinica. Em servicos.ocorrencias, "ocorrencia" sem sobrenome e
   * sempre a comportamental; a da escola tem sobrenome.
   */
  ocorrenciaId: string
  paciente: { id: string; nome: string }
  escola: string
  registradaEm: DataIso
  tipo: string
  intensidade: Intensidade
}

// ---------------------------------------------------------------- Relatorio (UC09)

/**
 * Para quem o documento e escrito. Decide qual das duas redacoes do objetivo
 * vai impressa: a equipe le a tecnica, a familia le a acessivel. E a regra 4
 * do CLAUDE.md servindo ao documento — as duas existem para isso.
 */
export type Destinatario = 'PROFISSIONAIS' | 'FAMILIA'

/** O que se pede ao pre-visualizar ou emitir. */
export interface PedidoRelatorio {
  /** Datas em AAAA-MM-DD: o periodo e de dias inteiros, sem hora. */
  periodoInicio: DataCivil
  periodoFim: DataCivil
  objetivoIds: string[]
  destinatario: Destinatario
  /** Leitura do profissional. Obrigatoria, nunca gerada. */
  consideracoes: string
}

/** Um objetivo dentro do documento, ja recortado pelo periodo. */
export interface ObjetivoNoRelatorio {
  objetivoId: string
  dominio: string
  /** A redacao do destinatario: tecnica para a equipe, acessivel para a familia. */
  redacao: string
  /**
   * O criterio e o resultado ja escritos na lingua do destinatario: percentual
   * para a equipe, "8 de cada 10 vezes" para a familia. Texto, e nao numero,
   * porque o conteudo emitido guarda o que foi impresso — e o hash precisa
   * cobrir exatamente o que a pessoa recebeu.
   */
  criterioTexto: string
  /** Sessoes do periodo em que ESTE objetivo foi trabalhado. */
  sessoesNoPeriodo: number
  /** Nulo quando nenhuma sessao do periodo registrou tentativa do objetivo. */
  periodoTexto: string | null
  status: StatusObjetivo
  dominadoEm: DataIso | null
}

/**
 * O documento. O mesmo objeto na pre-visualizacao e no emitido — e o que o
 * hash protege, por isso as consideracoes vivem aqui dentro tambem.
 */
export interface ConteudoRelatorio {
  paciente: { id: string; nome: string; dataNascimento: DataCivil }
  periodoInicio: DataCivil
  periodoFim: DataCivil
  destinatario: Destinatario
  consideracoes: string
  objetivos: ObjetivoNoRelatorio[]
  /** Sessoes encerradas do paciente no periodo, de todos os objetivos. */
  sessoesNoPeriodo: number
}

/**
 * Documento clinico emitido. Nao se regenera: a familia ou outro profissional
 * recebe uma copia, e o sistema precisa poder mostrar exatamente o que saiu,
 * mesmo que um registro de sessao seja desfeito depois.
 */
export interface RelatorioEvolucao {
  id: string
  /** Desnormalizado: deriva dos objetivos, mas a busca precisa dele direto. */
  pacienteId: string
  objetivoIds: string[]
  periodoInicio: DataCivil
  periodoFim: DataCivil
  destinatario: Destinatario
  /** Leitura do profissional. Obrigatoria, nunca gerada. */
  consideracoes: string
  /** Fotografia da emissao, como no RegistroAuditoria: nunca resolver pelo Usuario. */
  autorNome: string
  autorRegistro: string
  emitidoEm: DataIso
  /** O conteudo exatamente como foi emitido. */
  conteudoEmitido: ConteudoRelatorio
  /** "sha256:<hex>" do conteudo emitido, em JSON canonico. */
  hashConteudo: string
}

// ---------------------------------------------------------------- Indicadores

/** Todo numero do painel vem com o seu periodo. Nao existe numero sem rotulo. */
export interface Indicador {
  valor: number
  /** "em 21/09", "nos últimos 7 dias (15 a 21/09)", "nos próximos 30 dias". */
  periodo: string
}

export interface ResumoClinica {
  /** Falso numa clinica sem nenhuma sessao registrada: a tela mostra estado vazio. */
  temDados: boolean
  pacientesEmAcompanhamento: Indicador
  sessoesUltimos7Dias: Indicador
  objetivosDominadosUltimos30Dias: Indicador
  planosComRevisaoProximos30Dias: Indicador
}

export type MotivoAtencao =
  | 'PLANO_SEM_REVISAO'       // > 90 dias
  | 'PACIENTE_SEM_SESSAO'     // > 15 dias, ou nenhuma
  | 'CONSENTIMENTO_VENCENDO'  // vence em ate 30 dias
  | 'OBJETIVO_SEM_AVANCO'     // 8 sessoes sem novo recorde

/** Aponta, nao descreve: nenhum texto clinico. */
export interface AlertaAtencao {
  motivo: MotivoAtencao
  paciente: { id: string; nome: string }
  /** planoId, consentimentoId ou objetivoId conforme o motivo; pacienteId no PACIENTE_SEM_SESSAO. */
  referenciaId: string
  /** Nulo so em PACIENTE_SEM_SESSAO quando nunca houve sessao. */
  quantidade: number | null
  unidade: 'dias' | 'sessoes'
}

/**
 * Serie de grafico, nao listagem de registros: por isso NAO e paginada. O
 * grafico precisa da serie inteira, e ela e limitada pelo numero de
 * profissionais da clinica. Excecao declarada a regra da secao 4 do docs/01.
 */
export interface SessoesPorProfissional {
  periodo: string
  itens: Array<{ profissional: { id: string; nome: string }; sessoes: number }>
}

export interface PonteEscola {
  escolasComVinculoAtivo: Indicador
  ocorrenciasUltimos30Dias: Indicador
  /** Mediana em horas. Nula com menos de 3 leituras no periodo. */
  tempoAteLeituraClinica: { medianaHoras: number | null; leituras: number; periodo: string }
  aguardandoLeitura: { quantidade: number; maisAntigaHaDias: number | null }
}

export interface FiltroOcorrencia extends FiltroPaginacao {
  origem?: Origem
  desde?: DataIso
}

// ---------------------------------------------------------------- Casa

export type Desempenho = 'SOZINHO' | 'COM_AJUDA' | 'NAO_QUIS'

/** Toda atividade se vincula a um objetivo do plano; atividade solta nao existe. */
export interface AtividadeCasa {
  id: string
  pacienteId: string
  objetivoId: string
  titulo: string
  descricao: string
  passos: string[]
  /** O que ajuda quando nao sai de primeira. Linguagem da familia. */
  dicas: string
  frequenciaSemanal: number
  urlVideo: string | null
  ativa: boolean
  prescritaEm: DataIso
  /**
   * Para que serve (item 15b): a redacao acessivel do objetivo, escrita pelo
   * terapeuta, o mesmo nome do CartaoEscola. Campo derivado da resposta, fora
   * do diagrama; a redacao tecnica nunca vem junto.
   */
  paraQue: string
}

export interface NovaAtividadeCasa {
  pacienteId: string
  objetivoId: string
  titulo: string
  descricao: string
  passos: string[]
  dicas: string
  frequenciaSemanal: number
  urlVideo: string | null
}

export interface ExecucaoAtividadeCasa {
  id: string
  atividadeId: string
  responsavelId: string
  /** Quem registrou (item 15b), lido do usuario na hora da leitura. */
  responsavelNome: string
  dataRealizacao: DataCivil
  desempenho: Desempenho
  observacao: string | null
}

// ---------------------------------------------------------------- Evolucao por objetivo (tela 8)

/**
 * A evolucao de um objetivo nos tres contextos (item 16), lida so pela
 * clinica. Montada por montarEvolucao (dominio/evolucao.ts), a mesma no mock e
 * no servidor. Nenhum texto livre: nem a observacao da familia, nem o relato
 * da escola, nem a evolucao da sessao.
 */
export interface EvolucaoObjetivo {
  /** Uma entrada por sessao ENCERRADA em que o objetivo foi trabalhado, em ordem de numero. */
  clinica: Array<{ sessaoId: string; numero: number; data: DataIso; percentual: number }>
  /** As execucoes das atividades deste objetivo, ativas e encerradas, por dia. */
  casa: Array<{ data: DataCivil; desempenho: Desempenho }>
  /** As ocorrencias de origem ESCOLA do paciente: a escola nao registra por objetivo. */
  escola: Array<{ data: DataIso; intensidade: Intensidade }>
  /** objetivoAtingiuCriterio, a mesma conta da confirmacao do dominio. */
  atingiuCriterio: boolean
}

// ---------------------------------------------------------------- Familia (projecoes)

export interface FilhoResumo {
  id: string
  nome: string
  idade: number
  /** Como ESTE responsavel se relaciona com a crianca: vem do VinculoFamiliar. */
  parentesco: string
  /** Se ESTE responsavel responde legalmente pela crianca. So ele autoriza a escola. */
  responsavelLegal: boolean
}

/** O que a familia ve de um objetivo: so a redacao acessivel. Nenhum termo clinico. */
export interface ObjetivoAcessivel {
  id: string
  descricaoAcessivel: string
  status: StatusObjetivo
  percentualAtual: number
}

// ---------------------------------------------------------------- Trilha de autonomia

/** Um mes do calendario de Manaus, "AAAA-MM", sem dia, hora nem fuso. */
export type MesCivil = string

/**
 * Trilha de autonomia (UC23, item 24; objetivo 5.6 do pre-projeto), a mesma resposta
 * para a clinica e para a familia. Nada de autoria nova: so projecoes do que a
 * equipe ja escreveu, no plano vigente, como foi escrito (regra 4) — nenhum
 * texto gerado, resumido ou reescrito. Montada por montarTrilha
 * (dominio/trilha.ts), a mesma no mock e no servidor.
 *
 * Deliberadamente sem nivel de suporte, diagnostico, dominio, redacao tecnica,
 * percentual, sessao, ocorrencia ou evolucao. A escola nao le a trilha.
 */
export interface TrilhaAutonomia {
  pacienteId: string
  /** O nome como esta no cadastro. */
  nome: string
  /**
   * Curriculo de Habilidades Funcionais: os objetivos DOMINADO do plano
   * vigente, do dominio mais recente para o mais antigo.
   */
  habilidades: Array<{
    /** A redacao acessivel do objetivo, escrita pelo profissional. */
    descricaoAcessivel: string
    /** O mes, em Manaus, em que o dominio foi confirmado: "desde novembro de 2026". */
    desde: MesCivil
  }>
  /** Perfil de Suporte: os cartoes de estrategia dos objetivos do plano vigente, como foram escritos. */
  estrategias: Array<{
    tituloSimples: string
    oQueFazer: string[]
    oQueEvitar: string[]
    sinalAlerta: string
  }>
  /** Quando esta leitura foi montada: a folha impressa diz "Emitida em". */
  geradaEm: DataIso
}

// ---------------------------------------------------------------- Escola e consentimento

export type EscopoAcesso = 'CARTAO_ESTRATEGIA' | 'REGISTRO_OCORRENCIA'
export type SituacaoConsentimento = 'VIGENTE' | 'REVOGADO' | 'EXPIRADO' | 'AGUARDANDO_INICIO'

export interface Escola {
  id: string
  nome: string
  /** Rede de ensino: municipal, estadual, federal ou particular. */
  rede: string
  municipio: string
}

export const REDES_DE_ENSINO = ['Municipal', 'Estadual', 'Federal', 'Particular'] as const

/**
 * Escola cadastrada pelo responsavel, no formulario de consentimento (docs/07,
 * secao 0, lacuna 4): a familia nomeia a instituicao (LGPD, art. 7 e 8).
 */
export interface NovaEscola {
  nome: string
  rede: string
  municipio: string
}

/**
 * Quem concede e sempre o Responsavel (regra 1). O estado vigente e derivado
 * das datas, nunca guardado em um campo proprio que possa ficar desatualizado.
 */
export interface Consentimento {
  id: string
  responsavelId: string
  pacienteId: string
  /**
   * A familia nomeia a instituicao no ato da concessao: consentimento precisa
   * ser especifico e informado (LGPD, art. 7 e 8). Outra escola exige outro
   * consentimento, com validade e revogacao proprias.
   */
  escolaId: string
  escopos: EscopoAcesso[]
  concedidoEm: DataIso
  validadeAte: DataCivil
  revogadoEm: DataIso | null
  /** Impressao digital do termo aceito, para prova de consentimento (LGPD). */
  hashTermo: string
}

/**
 * Convite de uso unico, entregue pela familia ao professor. Nasce do
 * Consentimento e expira em 72 horas. Nao existe autocadastro de professor.
 */
export interface ConviteEscolar {
  id: string
  consentimentoId: string
  token: string
  criadoEm: DataIso
  expiraEm: DataIso
  usadoEm: DataIso | null
}

export type StatusVinculo = 'ATIVO' | 'ENCERRADO'

/**
 * Nasce do convite aceito: sem consentimento nao ha convite, sem convite
 * aceito nao ha vinculo, sem vinculo nao ha ocorrencia. Por isso o professor
 * e obrigatorio aqui.
 */
export interface VinculoEscolar {
  id: string
  consentimentoId: string
  conviteId: string
  pacienteId: string
  /** A escola vem do Consentimento e nunca e copiada para ca. */
  professorId: string
  turma: string
  turno: string
  /** Como atua com ESTE aluno: regente de um, AEE de outro. */
  atuacao: string
  /**
   * Situacao do vinculo escolar (ano letivo). NAO e controle de acesso:
   * quem autoriza a leitura e sempre o Consentimento, consultado a cada vez.
   */
  status: StatusVinculo
}

export interface ConsentimentoDetalhe extends Consentimento {
  situacao: SituacaoConsentimento
  /**
   * Nome, hoje, de quem concedeu. Com dois responsaveis, quem le a autorizacao
   * pode nao ser quem a deu, e o termo reconstruido tem de nomear quem a deu.
   */
  responsavel: string
  /** Conhecida desde a concessao. */
  escola: string
  /** Os tres a seguir so existem depois que o professor aceita o convite. */
  vinculoId: string | null
  professor: string | null
  turma: string | null
  conviteAceito: boolean
}

export interface NovoConsentimento {
  pacienteId: string
  escolaId: string
  escopos: EscopoAcesso[]
  validadeAte: DataCivil
}

export interface ConsentimentoConcedido {
  consentimento: ConsentimentoDetalhe
  /** Entregue pela familia ao professor. Uso unico, expira em 72 horas. */
  tokenConvite: string
  conviteExpiraEm: DataIso
}

export type SituacaoConvite = 'VALIDO' | 'USADO' | 'EXPIRADO' | 'CONSENTIMENTO_REVOGADO'

/** O que o professor ve antes de criar a conta. Sem dado clinico. */
export interface ConvitePublico {
  situacao: SituacaoConvite
  responsavel: string | null
  aluno: string | null
  escola: string | null
  escopos: EscopoAcesso[]
  validadeAte: DataCivil | null
  expiraEm: DataIso | null
}

/**
 * O professor se identifica e declara como atua na rotina. A escola ja foi
 * nomeada pela familia no consentimento: ele nao a informa.
 */
export interface AceiteConvite {
  nome: string
  email: string
  senha: string
  turma: string
  turno: string
  /** Como atua com o aluno: regente, AEE, acompanhante. */
  atuacao: string
}

export interface AlunoEscola {
  pacienteId: string
  /** Apenas o primeiro nome: minimizacao de dados. */
  nome: string
  turma: string
  turno: string
  escola: string
  /** Situacao agora. Só VIGENTE abre o cartao (tela 22). */
  situacao: SituacaoConsentimento
  /** Vazio quando o acesso nao esta vigente. */
  escopos: EscopoAcesso[]
  validadeAte: DataCivil
}

/**
 * O que a escola le. Deliberadamente sem evolucao, plano, diagnostico, laudo,
 * nivel de suporte ou historico de sessoes (regra 3 do CLAUDE.md).
 */
export interface CartaoEscola {
  pacienteId: string
  nome: string
  turma: string
  turno: string
  validadeAte: DataCivil
  /**
   * O que a familia autorizou neste acesso (item 10): a tela so oferece
   * "Registrar uma ocorrencia" com REGISTRO_OCORRENCIA. Quem recusa sem o
   * escopo continua sendo o servidor.
   */
  escopos: EscopoAcesso[]
  estrategias: Array<{
    titulo: string
    /** Redacao acessivel do objetivo, escrita pelo terapeuta. */
    paraQue: string
    oQueFazer: string[]
    oQueEvitar: string[]
    sinalAlerta: string
  }>
  atualizadoEm: DataIso
}

/** Uso interno da clinica: Objetivo 1─* CartaoEstrategia. */
/** O que o terapeuta escreve no cartao (lacuna 5). Nada vem do objetivo. */
export interface DadosCartao {
  tituloSimples: string
  oQueFazer: string[]
  oQueEvitar: string[]
  sinalAlerta: string
}

export interface CartaoEstrategia {
  id: string
  objetivoId: string
  /** Titulo em linguagem simples, para a escola e a familia. */
  tituloSimples: string
  oQueFazer: string[]
  oQueEvitar: string[]
  sinalAlerta: string
  atualizadoEm: DataIso
}

// ---------------------------------------------------------------- Auditoria

export type AcaoAuditoria =
  | 'CONCESSAO_ACESSO'
  | 'REVOGACAO_ACESSO'
  | 'LEITURA_AUTORIZADA'
  | 'ACESSO_NEGADO'
  | 'CRIACAO'
  | 'ALTERACAO'

export type OrigemAuditoria = 'CLINICA' | 'FAMILIA' | 'ESCOLA' | 'SISTEMA'

/** Registro imutavel. Nenhum contrato oferece editar ou excluir. */
export interface RegistroAuditoria {
  readonly id: string
  readonly ocorridoEm: DataIso
  readonly usuarioId: string | null
  /**
   * Fotografia do momento, nao referencia: o registro precisa sobreviver a
   * renomeacao do usuario e a mudanca de perfis. Nunca resolva estes dois
   * campos consultando Usuario na leitura.
   */
  readonly usuarioNome: string | null
  readonly perfil: Perfil | null
  readonly acao: AcaoAuditoria
  readonly entidade: string
  readonly idEntidade: string | null
  readonly pacienteId: string | null
  readonly origem: OrigemAuditoria
  /** Origem da requisicao. So o servidor sabe; no mock fica nulo. */
  readonly ipOrigem: string | null
  readonly detalhe: string
  /**
   * JSON canonico dos campos que MUDARAM, na versao anterior — nunca o
   * registro inteiro: a trilha nao acumula copias, por minimizacao. Nulo em
   * tudo que nao e alteracao com valor anterior a preservar.
   */
  readonly valorAnterior: string | null
}

/**
 * Um registro da trilha administrativa (item 13, tela 25): so de contas, links
 * de acesso, escolas e da propria trilha, nunca de paciente (regra 3). Sem o IP
 * e sem o paciente, que ali e sempre nulo.
 */
export type RegistroAdministrativo = Omit<RegistroAuditoria, 'ipOrigem' | 'pacienteId'>

/**
 * Um registro como a tela 13 o le (item 17): tudo, menos o IP, que fica no
 * banco, por minimizacao. Nem a tela nem o CSV o mostram.
 */
export type RegistroDaTrilha = Omit<RegistroAuditoria, 'ipOrigem'>

/** Quem aparece na trilha, com o nome do registro mais recente: as opcoes do filtro por pessoa. */
export interface PessoaDaTrilha {
  usuarioId: string
  nome: string
}

/** O periodo e em dias civis de Manaus: do comeco de `desde` ao fim de `ate`. */
export interface FiltroTrilhaAdministrativa extends FiltroPaginacao {
  desde?: DataCivil
  ate?: DataCivil
  usuarioId?: string
  acao?: AcaoAuditoria
}

/**
 * O filtro da tela 13 (item 17). O periodo e em dias civis de Manaus, como na
 * tela 25: do comeco de `desde` ao fim de `ate`. Quem confere e
 * validarFiltroAuditoria, no dominio, a mesma na tela e no servidor.
 */
export interface FiltroAuditoria extends FiltroPaginacao {
  desde?: DataCivil
  ate?: DataCivil
  usuarioId?: string
  acao?: AcaoAuditoria
  pacienteId?: string
  /** Nome da entidade tocada: "Paciente", "CartaoEstrategia", "Consentimento". */
  entidade?: string
}
