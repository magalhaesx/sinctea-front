import type { Perfil } from '../tipos.js'

/**
 * Como cada perfil aparece na tela. Item 7: nenhuma tela diz "terapeuta"; o
 * enum continua TERAPEUTA no codigo e no banco, e muda so o que a pessoa le.
 * Mora no dominio desde o item 13c: o servidor grava a troca de perfis na
 * trilha com estes nomes, e a tela mostra o detalhe como foi gravado.
 */
export const NOME_DO_PERFIL: Record<Perfil, string> = {
  TERAPEUTA: 'Profissional da clínica',
  COORDENADOR: 'Coordenador clínico',
  ADMINISTRADOR: 'Administrador',
  RESPONSAVEL: 'Responsável',
  PROFESSOR: 'Professor / AEE',
}

/**
 * Item 27: a conta com mais de um perfil entra no de menor alcance, e troca
 * em Perfil e preferencias (tela 21). O profissional da clinica alcanca so a
 * propria equipe, e vem antes da coordenacao, que ve a lista de todos, os
 * indicadores e a trilha, e abre a ficha de fora da equipe com supervisao.
 * Entre a coordenacao e a administracao, vale a ordem da tela 14. Antes do
 * item 27, entrava o primeiro perfil gravado na conta, na ordem em que a tela
 * 14 o mandou.
 */
export const ORDEM_DE_ENTRADA: readonly Perfil[] = ['TERAPEUTA', 'COORDENADOR', 'ADMINISTRADOR', 'RESPONSAVEL', 'PROFESSOR']

/** O perfil ativo ao entrar: o primeiro de ORDEM_DE_ENTRADA que a conta tem. */
export function perfilDeEntrada(perfis: readonly Perfil[]): Perfil {
  const escolhido = ORDEM_DE_ENTRADA.find((p) => perfis.includes(p))
  if (!escolhido) throw new Error('Conta sem perfil.')
  return escolhido
}

/** O detalhe da troca de perfis na trilha: "Perfis: Coordenador clínico, Administrador". */
export function detalheDosPerfis(perfis: readonly Perfil[]): string {
  return `Perfis: ${perfis.map((p) => NOME_DO_PERFIL[p]).join(', ')}`
}
