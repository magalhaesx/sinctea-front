import type { Perfil } from '@sinctea/compartilhado'
import type { DeclaracaoAuditoria } from '../acesso/metadados.js'

/**
 * O pouco do Express que o servidor usa, tipado aqui: sem @types/express como
 * dependencia, e sem o resto da API do Express a vista.
 */

export interface OpcoesCookie {
  httpOnly: boolean
  secure: boolean
  sameSite: 'lax'
  path: string
  maxAge?: number
}

export interface UsuarioDaSessao {
  id: string
  nome: string
  email: string
  perfis: Perfil[]
  ativo: boolean
  ultimoAcessoEm: Date | null
}

/** A concessao de supervisao que vale agora (item 27): so leitura, por 8 horas. */
export interface SupervisaoVigente {
  pacienteId: string
  concedidaEm: Date
  ate: Date
  motivo: string
}

/** Quem esta agindo, resolvido pelo cookie a cada requisicao. */
export interface SessaoServidor {
  sessaoId: string
  usuario: UsuarioDaSessao
  perfilAtivo: Perfil
  /** A vaga do navegador em que a sessao esta (item 9). */
  vaga?: number
  /**
   * A requisicao leu o paciente com a supervisao da coordenacao (item 27). O
   * objeto e desta requisicao: o interceptador marca a linha da trilha com
   * "(supervisão)".
   */
  supervisao?: SupervisaoVigente
}

/** O que a guarda deixa na requisicao para o interceptador e o filtro. */
export interface ContextoSinctea {
  sessao: SessaoServidor | null
  declaracao: DeclaracaoAuditoria
  /** Detalhe da negativa, quando quem nega sabe dizer mais que a mensagem. */
  detalheNegativa?: string
  /**
   * O paciente do dado, quando a rota chega por outro caminho (plano, objetivo,
   * sessao) e o controlador o descobre. O interceptador o prefere ao da rota.
   */
  pacienteId?: string
  /** O id do registro criado, quando a resposta nao o traz (o aceite do convite). */
  idEntidade?: string
  /** A versao anterior dos campos que mudaram (a correcao de ocorrencia escolar). */
  valorAnterior?: string
  /**
   * A acao, quando so o servico sabe qual foi: iniciar cria a sessao nova, mas
   * altera a agendada e a pausada, e so le a que ja estava em andamento (item
   * 19b). O interceptador a prefere a da rota; a negativa nunca usa isto.
   */
  acao?: 'LEITURA_AUTORIZADA' | 'CRIACAO' | 'ALTERACAO'
  /**
   * O detalhe do registro, quando so o servico sabe escreve-lo (a exportacao
   * da trilha, com o filtro e o total). O interceptador o prefere ao da rota.
   */
  detalhe?: string
  /**
   * A operacao nao mudou nem revelou nada — o convite que nao vale mais, a
   * revogacao repetida —, e nao ha o que registrar. A negativa nunca usa isto.
   */
  dispensarRegistro?: boolean
}

export interface RequisicaoHttp {
  headers: Record<string, string | string[] | undefined>
  params: Record<string, string>
  body: unknown
  ip?: string
  sinctea?: ContextoSinctea
}

export interface RespostaHttp {
  cookie(nome: string, valor: string, opcoes: OpcoesCookie): unknown
  clearCookie(nome: string, opcoes: OpcoesCookie): unknown
  status(codigo: number): RespostaHttp
  json(corpo: unknown): unknown
  setHeader(nome: string, valor: string): unknown
}
