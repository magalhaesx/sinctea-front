import type {
  AceiteConvite, AlcanceDoPaciente, AlertaAtencao, ContaAberta, MembroDaEquipe, AlunoEscola, AtividadeCasa, AvisoOcorrenciaEscolar, CartaoEscola,
  CartaoEstrategia,
  ConsentimentoConcedido, ConsentimentoDetalhe, ContaCriada, ConvitePublico, Desempenho, Escola,
  EvolucaoObjetivo, ExecucaoAtividadeCasa, FiltroAgenda, FiltroAuditoria, FiltroOcorrencia, FiltroPaciente,
  FiltroPaginacao, FiltroSessao, FiltroUsuario, FilhoResumo, IdentificacaoDoToque, ItemAgenda, LinkPrimeiroAcesso, NovaAtividadeCasa, NovoAgendamento,
  NovaOcorrenciaComportamental, NovaOcorrenciaEscolar, NovoConsentimento, NovoObjetivo, EdicaoObjetivo,
  NovoPaciente, NovoPlano, NovoResponsavel, EdicaoResponsavel, ResponsavelCadastrado, ResponsavelNaFicha, DadosCartao, NovaEscola, Objetivo, ObjetivoAcessivel, OcorrenciaComportamental, OcorrenciaEscolar,
  ConteudoRelatorio, DadosProfissionais, MotivoAtencao, Pagina, PacienteDetalhe, PacienteResumo, PedidoRelatorio,
  Perfil, PessoaDaTrilha, PlanoParaValidacao, PlanoTerapeutico, PonteEscola, PrimeiroAcessoPublico, Profissional, RegistroAtividade,
  RegistroAdministrativo, RegistroDaTrilha, FiltroTrilhaAdministrativa, RelatorioEvolucao, ResumoClinica, Resultado, Sessao, SessaoUsuario,
  SessoesPorProfissional, TrilhaAutonomia, Usuario,
} from './tipos.js'

/**
 * Contratos da camada de dados. Os componentes conhecem apenas estas
 * interfaces; a implementacao (simulada ou API) e escolhida em servicos/index.ts.
 *
 * Toda operacao retorna Promise e pode falhar com ErroServico.
 * Toda listagem retorna Pagina<T>.
 * O controle de acesso e responsabilidade de quem implementa (o servidor),
 * nunca da tela que chama.
 */

export interface ServicoAutenticacao {
  /** Credencial invalida sempre produz a mesma mensagem, exista o e-mail ou nao. */
  entrar(email: string, senha: string): Promise<SessaoUsuario>
  /**
   * Os quatro perfis de demonstracao da tela de entrada. So a implementacao
   * simulada tem: no sistema real nao existe conta sem senha (docs/07, D6).
   */
  entrarDemonstracao?(perfil: Exclude<Perfil, 'ADMINISTRADOR'>): Promise<SessaoUsuario>
  trocarPerfil(perfil: Perfil): Promise<SessaoUsuario>
  /** A sessao da vaga desta aba (item 9), ou nulo. */
  sessaoAtual(): Promise<SessaoUsuario | null>
  /** Sai so da vaga desta aba: as contas das outras abas continuam. */
  sair(): Promise<void>
  /** As contas abertas neste navegador, para a aba sem conta escolher (item 9). */
  contasAbertas(): Promise<ContaAberta[]>
  /** Esta aba passa a usar a conta de uma vaga ja aberta. Nulo se ela nao vale mais. */
  continuarComo(vaga: number): Promise<SessaoUsuario | null>
  /** Primeiro acesso por link: o que a tela mostra antes de pedir a senha. */
  obterPrimeiroAcesso(token: string): Promise<PrimeiroAcessoPublico>
  /** Define a senha da conta, gasta o link e ja abre a sessao. */
  concluirPrimeiroAcesso(token: string, senha: string): Promise<SessaoUsuario>
  /** A pessoa leu o aviso de que a senha foi redefinida pela clinica (item 8). */
  darCienciaDaNovaSenha(): Promise<SessaoUsuario>
  /**
   * "Esqueci minha senha" (item 23): pede um link de recuperacao para o
   * e-mail. A resposta e sempre a mesma, exista a conta ou nao, e o envio
   * acontece depois dela: a tela mostra RESPOSTA_DA_RECUPERACAO.
   */
  pedirNovaSenha(email: string): Promise<void>
}

export interface ServicoPaciente {
  /**
   * O profissional da clinica ve so a propria equipe; a coordenacao ve todos,
   * com `daMinhaEquipe` (item 27). A lista nao abre prontuario.
   */
  listar(filtro?: FiltroPaciente): Promise<Pagina<PacienteResumo>>
  obter(id: string): Promise<PacienteDetalhe>
  criar(dados: NovoPaciente): Promise<PacienteDetalhe>
  /**
   * Cadastra o responsavel na ficha: cria a conta, ou reaproveita a que ja tem
   * aquele e-mail, e o VinculoFamiliar. Conta nova volta com o link de
   * primeiro acesso (docs/07, secao 0, lacuna 2).
   */
  cadastrarResponsavel(pacienteId: string, dados: NovoResponsavel): Promise<ResponsavelCadastrado>
  /**
   * Link novo para o responsavel que ainda nao definiu senha, pela equipe do
   * paciente. Depois da senha definida, o link e o de nova senha, abaixo.
   */
  novoLinkDoResponsavel(pacienteId: string, responsavelId: string): Promise<LinkPrimeiroAcesso>
  /**
   * Link para nova senha do responsavel que ja definiu a dele (item 8). So a
   * coordenacao gera, nunca a equipe sozinha, e o motivo vai para a trilha.
   * Usado, troca a senha e encerra todas as sessoes da pessoa.
   */
  linkNovaSenhaDoResponsavel(pacienteId: string, responsavelId: string, motivo: string): Promise<LinkPrimeiroAcesso>
  /**
   * Corrige os dados do responsavel na rede de apoio (item 8), pela equipe do
   * paciente ou pela coordenacao. O e-mail so muda enquanto o primeiro acesso
   * esta pendente.
   */
  editarResponsavel(pacienteId: string, responsavelId: string, dados: EdicaoResponsavel): Promise<ResponsavelNaFicha>
  /**
   * A trilha de autonomia (UC23, item 24), pela equipe do paciente e pela
   * coordenacao com supervisao (item 27). A mesma resposta da familia; a
   * leitura entra na auditoria.
   */
  obterTrilhaAutonomia(pacienteId: string): Promise<TrilhaAutonomia>
  /**
   * Como quem pede alcanca o paciente (item 27): pela equipe, ou pela
   * supervisao vigente. Nao le dado do paciente: a tela pergunta antes de
   * abrir. A coordenacao de fora, sem supervisao, ouve SUPERVISAO_NECESSARIA.
   */
  obterAlcance(pacienteId: string): Promise<AlcanceDoPaciente>
  /**
   * O acesso de supervisao da coordenacao ao paciente de fora da equipe (item
   * 27): o motivo, de 10 a 500 caracteres, vai para a trilha, e a concessao e
   * a propria linha dela. Vale 8 horas, so para ler.
   */
  pedirSupervisao(pacienteId: string, motivo: string): Promise<AlcanceDoPaciente>
  /**
   * A equipe do paciente, so a coordenacao, sem supervisao: nomes e
   * especialidades, nada clinico (item 27).
   */
  listarEquipe(pacienteId: string): Promise<MembroDaEquipe[]>
  /**
   * Inclui um profissional da clinica ativo na equipe; so a coordenacao, e
   * nunca a si mesma. Na trilha, ALTERACAO com a lista anterior.
   */
  incluirNaEquipe(pacienteId: string, profissionalId: string): Promise<MembroDaEquipe[]>
  /**
   * Retira da equipe; o responsavel pelo caso nunca sai. Quem sai perde o
   * acesso no pedido seguinte, e os agendamentos dele com o paciente sao
   * cancelados junto.
   */
  retirarDaEquipe(pacienteId: string, profissionalId: string): Promise<MembroDaEquipe[]>
}

export interface ServicoProfissional {
  listar(filtro?: FiltroPaginacao & { busca?: string }): Promise<Pagina<Profissional>>
}

export interface ServicoEscola {
  listar(filtro?: FiltroPaginacao): Promise<Pagina<Escola>>
  /**
   * As escolas do mesmo municipio com nome parecido: aparecem antes de
   * cadastrar, para a familia escolher a que ja existe em vez de duplicar.
   */
  parecidas(nome: string, municipio: string): Promise<Escola[]>
  /** Lacuna 4: quem cadastra e o proprio responsavel. Auditado. */
  cadastrar(dados: NovaEscola): Promise<Escola>
}

export interface ServicoPlano {
  obterPorPaciente(pacienteId: string): Promise<PlanoTerapeutico>
  /** Paciente sem plano: o plano nasce em RASCUNHO (lacuna 3). */
  criar(pacienteId: string, dados: NovoPlano): Promise<PlanoTerapeutico>
  /** Rejeita objetivo sem descricao acessivel. Nao existe geracao automatica. */
  adicionarObjetivo(planoId: string, dados: NovoObjetivo): Promise<Objetivo>
  /** So com o plano em RASCUNHO ou DEVOLVIDO. A trilha guarda o valor anterior dos campos que mudaram. */
  editarObjetivo(objetivoId: string, dados: EdicaoObjetivo): Promise<Objetivo>
  /** As datas do plano, nas mesmas condicoes da edicao do objetivo. */
  editarDatas(planoId: string, dados: NovoPlano): Promise<PlanoTerapeutico>
  enviarParaValidacao(planoId: string): Promise<PlanoTerapeutico>
  listarAguardandoValidacao(filtro?: FiltroPaginacao): Promise<Pagina<PlanoParaValidacao>>
  aprovar(planoId: string): Promise<PlanoTerapeutico>
  /** Devolver exige observacao escrita. */
  devolver(planoId: string, observacao: string): Promise<PlanoTerapeutico>
  /**
   * Promove o objetivo a dominado. So com o criterio atingido; auditado.
   * E o unico caminho para status === 'DOMINADO'.
   */
  confirmarDominio(objetivoId: string): Promise<Objetivo>
  /**
   * A evolucao do objetivo na clinica, em casa e na escola (tela 8, item 16),
   * inteira, sem paginacao. So a equipe do paciente e a coordenacao.
   */
  obterEvolucao(objetivoId: string): Promise<EvolucaoObjetivo>
  /** Os cartoes de estrategias de um objetivo, o que a escola le. */
  listarCartoes(objetivoId: string): Promise<CartaoEstrategia[]>
  /**
   * Cria o cartao ja com conteudo (lacuna 5): titulo, ao menos um "o que
   * fazer", ao menos um "o que evitar" e o sinal de alerta. Nada e derivado do
   * objetivo: quem escreve e o terapeuta (regra 4). Nao existe cartao em branco.
   */
  criarCartao(objetivoId: string, dados: DadosCartao): Promise<CartaoEstrategia>
  editarCartao(cartaoId: string, dados: DadosCartao): Promise<CartaoEstrategia>
}

export interface ServicoSessao {
  /** As sessoes de quem pede, no dia de Manaus, pelo horario previsto (tela 3). */
  listarAgenda(filtro?: FiltroAgenda): Promise<Pagina<ItemAgenda>>
  /** Os agendamentos do paciente de hoje em diante, de qualquer profissional (tela 5). */
  listarProximas(pacienteId: string, filtro?: FiltroPaginacao): Promise<Pagina<ItemAgenda>>
  listarPorPaciente(pacienteId: string, filtro?: FiltroSessao): Promise<Pagina<Sessao>>
  obter(id: string): Promise<Sessao>
  /**
   * Agenda uma sessao para quem pede, que e quem vai conduzir (item 19b). O
   * mesmo profissional nao fica com dois agendamentos no mesmo horario, nem
   * com dois do mesmo paciente no mesmo dia de Manaus.
   */
  agendar(pacienteId: string, dados: NovoAgendamento): Promise<Sessao>
  /** So a agendada, e so por quem vai conduzi-la. Remarcar e cancelar e agendar de novo. */
  cancelar(sessaoId: string): Promise<Sessao>
  /**
   * Inicia a sessao agendada, so no dia dela, ou retoma a pausada. Sem o id,
   * inicia o agendamento de hoje de quem pede para o paciente, se houver; se
   * nao, cria uma sessao nova. O numero nasce aqui.
   */
  iniciar(pacienteId: string, sessaoAgendadaId?: string): Promise<Sessao>
  /**
   * O toque da tela 7. Com a identificacao (item 22), o registro e gravado
   * com o id do aparelho, e o reenvio do mesmo toque devolve o que ja estava
   * gravado; o instante nao pode estar no futuro nem antes do inicio da
   * sessao, com 5 minutos de tolerancia de relogio.
   */
  registrarAtividade(sessaoId: string, objetivoId: string, resultado: Resultado, toque?: IdentificacaoDoToque): Promise<RegistroAtividade>
  desfazerUltimoRegistro(sessaoId: string): Promise<Sessao>
  pausar(sessaoId: string): Promise<Sessao>
  /** Encerrar exige a evolucao da sessao, escrita pelo profissional (validarEvolucao). */
  encerrar(sessaoId: string, evolucao: string): Promise<Sessao>
}

export interface ServicoOcorrencia {
  listarPorPaciente(pacienteId: string, filtro?: FiltroOcorrencia): Promise<Pagina<OcorrenciaComportamental>>
  registrarNaSessao(sessaoId: string, dados: NovaOcorrenciaComportamental): Promise<OcorrenciaComportamental>
  /**
   * Avisos do painel do terapeuta: relatos recentes da escola que ainda
   * esperam a leitura clinica. Registrada a leitura, o aviso sai da lista.
   */
  listarAvisosDaEscola(filtro?: FiltroOcorrencia): Promise<Pagina<AvisoOcorrenciaEscolar>>
  /** Registra que o profissional fez a leitura clinica do evento preliminar. */
  registrarLeituraClinica(ocorrenciaId: string): Promise<OcorrenciaComportamental>
}

export interface ServicoAtividadeCasa {
  listarPorPaciente(pacienteId: string, filtro?: FiltroPaginacao & { ativa?: boolean }): Promise<Pagina<AtividadeCasa>>
  obter(id: string): Promise<AtividadeCasa>
  prescrever(dados: NovaAtividadeCasa): Promise<AtividadeCasa>
  /** Encerra a prescricao. A familia deixa de ve-la; o historico permanece. */
  encerrar(atividadeId: string): Promise<AtividadeCasa>
  registrarExecucao(atividadeId: string, desempenho: Desempenho, observacao?: string): Promise<ExecucaoAtividadeCasa>
  listarExecucoes(atividadeId: string, filtro?: FiltroPaginacao): Promise<Pagina<ExecucaoAtividadeCasa>>
}

/** Leituras da area da familia. So projecoes sem conteudo clinico. */
export interface ServicoFamilia {
  listarFilhos(filtro?: FiltroPaginacao): Promise<Pagina<FilhoResumo>>
  listarObjetivos(pacienteId: string, filtro?: FiltroPaginacao): Promise<Pagina<ObjetivoAcessivel>>
  /**
   * A trilha de autonomia (UC23, item 24), por qualquer responsavel vinculado, legal
   * ou nao. A mesma resposta da clinica; a leitura entra na auditoria.
   */
  obterTrilhaAutonomia(pacienteId: string): Promise<TrilhaAutonomia>
}

export interface ServicoConsentimento {
  listarPorPaciente(pacienteId: string, filtro?: FiltroPaginacao): Promise<Pagina<ConsentimentoDetalhe>>
  /** Somente o Responsavel concede. Gera o convite de uso unico para o professor. */
  conceder(dados: NovoConsentimento): Promise<ConsentimentoConcedido>
  /**
   * Novo token para um consentimento vigente. Invalida imediatamente qualquer
   * convite anterior ainda nao usado: nunca existe mais de um token valido por
   * consentimento ao mesmo tempo.
   */
  reemitirConvite(consentimentoId: string): Promise<ConsentimentoConcedido>
  /** Efeito imediato: a proxima leitura da escola ja e negada. */
  revogar(consentimentoId: string): Promise<ConsentimentoDetalhe>
}

export interface ServicoConvite {
  /** Publico: o professor ainda nao tem conta. */
  obter(token: string): Promise<ConvitePublico>
  aceitar(token: string, dados: AceiteConvite): Promise<SessaoUsuario>
}

/**
 * Area da escola. Toda leitura verifica consentimento vigente e escopo antes
 * de retornar qualquer dado (UC21), e registra na auditoria o acesso
 * autorizado ou a tentativa negada.
 */
export interface ServicoAreaEscola {
  listarAlunos(filtro?: FiltroPaginacao): Promise<Pagina<AlunoEscola>>
  obterCartao(pacienteId: string): Promise<CartaoEscola>
  registrarOcorrencia(pacienteId: string, dados: NovaOcorrenciaEscolar): Promise<OcorrenciaEscolar>
  /** Permitido ate 30 minutos apos o registro. A versao original fica na auditoria. */
  corrigirOcorrencia(ocorrenciaId: string, dados: NovaOcorrenciaEscolar): Promise<OcorrenciaEscolar>
}

/** Somente leitura. O registro de auditoria e escrito pelo servidor e e imutavel. */
export interface ServicoAuditoria {
  /** A trilha da tela 13, so da coordenacao, 20 por pagina, sem o IP. Ler a trilha entra nela (item 17). */
  listar(filtro?: FiltroAuditoria): Promise<Pagina<RegistroDaTrilha>>
  /** As pessoas que aparecem na trilha, com o nome mais recente, em ordem alfabetica (item 17). */
  listarPessoas(): Promise<PessoaDaTrilha[]>
  /**
   * A trilha administrativa (item 13, tela 25), so do administrador: contas,
   * links de acesso, escolas e a propria trilha, sem nenhum registro de
   * paciente. Ler a trilha tambem entra na trilha.
   */
  listarAdministrativa(filtro?: FiltroTrilhaAdministrativa): Promise<Pagina<RegistroAdministrativo>>
  /**
   * CSV de todos os registros do filtro, ate LIMITE_DA_EXPORTACAO, sem o IP.
   * A exportacao e auditada uma vez.
   */
  exportar(filtro?: FiltroAuditoria): Promise<string>
}

/**
 * Relatorio de evolucao (tela 10). Documento clinico: so terapeuta da equipe e
 * coordenacao alcancam, a escola nunca. Emitir grava o conteudo como saiu —
 * nao ha regeneracao a partir dos dados de hoje.
 */
export interface ServicoRelatorio {
  /** Monta o documento sem gravar nada. Aceita consideracoes ainda vazias. */
  previsualizar(pacienteId: string, pedido: PedidoRelatorio): Promise<ConteudoRelatorio>
  /** Grava o conteudo e o seu hash. Auditado como CRIACAO. */
  emitir(pacienteId: string, pedido: PedidoRelatorio): Promise<RelatorioEvolucao>
  listarPorPaciente(pacienteId: string, filtro?: FiltroPaginacao): Promise<Pagina<RelatorioEvolucao>>
  /** Abrir um emitido e leitura de dado do paciente: auditado (regra 6). */
  obter(relatorioId: string): Promise<RelatorioEvolucao>
}

/**
 * Indicadores da coordenacao (tela 11). Contam e apontam, nao descrevem: o
 * painel nao busca pacientes, planos e sessoes para somar no navegador — o
 * conteudo clinico inteiro atravessaria a rede so para virar um numero.
 *
 * So COORDENADOR alcanca. Os demais perfis recebem ACESSO_NEGADO, auditado.
 */
export interface ServicoIndicadores {
  resumo(): Promise<ResumoClinica>
  /** Cada grupo ja vem do mais urgente para o menos. */
  listarAlertas(motivo: MotivoAtencao, filtro?: FiltroPaginacao): Promise<Pagina<AlertaAtencao>>
  sessoesPorProfissional(): Promise<SessoesPorProfissional>
  ponteEscola(): Promise<PonteEscola>
}

/** Desativar, nunca excluir: o historico clinico precisa manter a autoria. */
export interface ServicoUsuario {
  listar(filtro?: FiltroUsuario): Promise<Pagina<Usuario>>
  /**
   * So cadastra equipe da clinica: terapeuta, coordenacao, administracao.
   * Devolve o link de primeiro acesso: a pessoa define a propria senha, e quem
   * cadastra nunca a conhece (docs/07, secao 0, lacuna 1).
   */
  convidar(dados: {
    nome: string
    email: string
    perfis: Perfil[]
    /** Opcionais: quem completa depois e a propria pessoa, na tela 21. */
    especialidade?: string
    registroConselho?: string
  }): Promise<ContaCriada>
  /**
   * Link novo para uma conta da equipe: o anterior deixa de valer, e a senha
   * atual vale ate o novo ser usado. Serve ao link vencido e a senha esquecida.
   */
  novoLinkDeAcesso(usuarioId: string): Promise<LinkPrimeiroAcesso>
  /**
   * Link para nova senha (item 13), pelo administrador: da equipe que ja
   * definiu a senha e do professor, com motivo, que vai para a trilha. O do
   * responsavel e da coordenacao, na ficha do paciente (item 8).
   */
  linkNovaSenha(usuarioId: string, motivo: string): Promise<LinkPrimeiroAcesso>
  /** Dados profissionais de quem esta na sessao. Nulo para quem nao e profissional. */
  meusDadosProfissionais(): Promise<DadosProfissionais | null>
  /**
   * So o proprio dono altera: quem responde pelo registro no conselho e quem o
   * possui, nao o administrador. Auditado como ALTERACAO.
   */
  atualizarMeusDadosProfissionais(dados: DadosProfissionais): Promise<DadosProfissionais>
  alterarPerfis(usuarioId: string, perfis: Perfil[]): Promise<Usuario>
  desativar(usuarioId: string): Promise<Usuario>
  reativar(usuarioId: string): Promise<Usuario>
}

export interface Servicos {
  autenticacao: ServicoAutenticacao
  pacientes: ServicoPaciente
  profissionais: ServicoProfissional
  escolas: ServicoEscola
  planos: ServicoPlano
  sessoes: ServicoSessao
  ocorrencias: ServicoOcorrencia
  atividades: ServicoAtividadeCasa
  familia: ServicoFamilia
  consentimentos: ServicoConsentimento
  convites: ServicoConvite
  areaEscola: ServicoAreaEscola
  auditoria: ServicoAuditoria
  usuarios: ServicoUsuario
  indicadores: ServicoIndicadores
  relatorios: ServicoRelatorio
}
