import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { ErroServico, type NovaAtividadeCasa, type OcorrenciaComportamental, type Sessao } from '@sinctea/compartilhado'
import { servicosMock as s } from '.'
import { banco, relogio } from './infra'
import { SENHA_DEMONSTRACAO } from './dados'
import { diaCivilEm, emDataCivil, somarDias } from '@sinctea/compartilhado/dominio/datas'
import { instanteEmManaus } from '@sinctea/compartilhado/dominio/agenda'
import { gerarUuidV7 } from '@sinctea/compartilhado/dominio/toque'
import { janelaPassada } from '@sinctea/compartilhado/dominio/indicadores'
import { ENTIDADES_ADMINISTRATIVAS } from '@sinctea/compartilhado/dominio/auditoria'
import { jsonCanonico, resumoSha256 } from '@sinctea/compartilhado/dominio/hash'
import {
  conferirResumoDoTermo, textoDoTermo, VERSAO_CORRENTE_DO_TERMO, versaoDoResumo,
} from '@sinctea/compartilhado/dominio/termo'

/**
 * As regras inviolaveis do CLAUDE.md verificadas na camada de dados, e nao
 * na tela. Os testes compartilham o mesmo estado simulado e rodam em ordem.
 */

beforeAll(() => { vi.useFakeTimers() })
afterAll(() => { vi.useRealTimers(); vi.unstubAllEnvs() })

/** Avanca a latencia simulada e devolve o resultado (ou lanca o erro). */
async function chamar<T>(promessa: Promise<T>): Promise<T> {
  const capturada = promessa.then((valor) => ({ valor }), (erro: unknown) => ({ erro }))
  await vi.advanceTimersByTimeAsync(700)
  const r = await capturada
  if ('erro' in r) throw r.erro
  return r.valor
}

async function erroDe(promessa: Promise<unknown>): Promise<ErroServico> {
  try {
    await chamar(promessa)
  } catch (e) {
    if (e instanceof ErroServico) return e
    throw e
  }
  throw new Error('Esperava ErroServico, mas a chamada foi bem-sucedida.')
}

const entrarComo = (perfil: 'TERAPEUTA' | 'COORDENADOR' | 'RESPONSAVEL' | 'PROFESSOR') =>
  chamar(s.autenticacao.entrarDemonstracao!(perfil))

/**
 * Item 27: a coordenacao alcanca dado clinico so da propria equipe. O teste
 * que a faz trabalhar num paciente a poe na equipe dele (a coordenadora de
 * demonstracao e a u-prof-3).
 */
const naEquipe = (pacienteId: string, usuarioId = 'u-prof-3') => {
  const paciente = banco.pacientes.find((p) => p.id === pacienteId)!
  if (!paciente.equipeIds.includes(usuarioId)) paciente.equipeIds.push(usuarioId)
}

async function ultimaAuditoria() {
  const perfilAnterior = (await chamar(s.autenticacao.sessaoAtual()))?.perfilAtivo
  await entrarComo('COORDENADOR')
  const pagina = await chamar(s.auditoria.listar({ porPagina: 1 }))
  if (perfilAnterior && perfilAnterior !== 'ADMINISTRADOR') await entrarComo(perfilAnterior)
  return pagina.itens[0]
}

describe('camada simulada', () => {
  it('toda chamada leva ao menos 200 ms', async () => {
    let resolvida = false
    const p = s.autenticacao.sessaoAtual().then(() => { resolvida = true })
    await vi.advanceTimersByTimeAsync(199)
    expect(resolvida).toBe(false)
    await vi.advanceTimersByTimeAsync(401)
    await p
    expect(resolvida).toBe(true)
  })

  it('VITE_MOCK_FALHA=1 faz toda chamada falhar como indisponivel', async () => {
    vi.stubEnv('VITE_MOCK_FALHA', '1')
    expect((await erroDe(s.autenticacao.sessaoAtual())).codigo).toBe('INDISPONIVEL')
    vi.unstubAllEnvs()
  })

  it('sem sessao, nenhuma leitura clinica', async () => {
    await chamar(s.autenticacao.sair())
    expect((await erroDe(s.pacientes.listar())).codigo).toBe('NAO_AUTENTICADO')
  })

  it('listagem paginada e alcance por perfil', async () => {
    await entrarComo('TERAPEUTA')
    const doTerapeuta = await chamar(s.pacientes.listar({ porPagina: 100 }))

    await entrarComo('COORDENADOR')
    const primeira = await chamar(s.pacientes.listar({ porPagina: 10 }))
    expect(primeira).toMatchObject({ total: 14, pagina: 1, porPagina: 10 })
    expect(primeira.itens).toHaveLength(10)

    // Segunda pagina de verdade: paginador que nunca passa da primeira nao foi testado.
    const segunda = await chamar(s.pacientes.listar({ porPagina: 10, pagina: 2 }))
    expect(segunda.itens).toHaveLength(4)
    const ids = [...primeira.itens, ...segunda.itens].map((p) => p.id)
    expect(new Set(ids).size).toBe(14)

    // O terapeuta ve so os pacientes que acompanha; o coordenador, todos.
    // O toBeLessThan sozinho passaria com lista vazia.
    expect(doTerapeuta.total).toBeGreaterThan(0)
    expect(doTerapeuta.total).toBeLessThan(primeira.total)
    expect(doTerapeuta.itens.every((p) => ids.includes(p.id))).toBe(true)
  })

  it('a ficha de paciente de outro profissional e negada ao terapeuta', async () => {
    await entrarComo('COORDENADOR')
    const todos = (await chamar(s.pacientes.listar({ porPagina: 100 }))).itens.map((p) => p.id)

    await entrarComo('TERAPEUTA')
    const meus = (await chamar(s.pacientes.listar({ porPagina: 100 }))).itens.map((p) => p.id)
    const deOutro = todos.find((id) => !meus.includes(id))!

    // O que o terapeuta acompanha, ele abre.
    expect((await chamar(s.pacientes.obter(meus[0]))).id).toBe(meus[0])
    // O que nao acompanha, nao: e a negativa fica na auditoria.
    expect((await erroDe(s.pacientes.obter(deOutro))).codigo).toBe('ACESSO_NEGADO')
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'ACESSO_NEGADO', entidade: 'Paciente', pacienteId: deOutro })
  })

  it('filtro combinado com paginacao devolve pagina coerente', async () => {
    await entrarComo('COORDENADOR')
    const filtro = { nivelSuporte: 2 as const, porPagina: 2 }
    const primeira = await chamar(s.pacientes.listar(filtro))
    const segunda = await chamar(s.pacientes.listar({ ...filtro, pagina: 2 }))

    // O total e o do recorte filtrado, nao o da clinica inteira.
    const todos = await chamar(s.pacientes.listar({ porPagina: 100 }))
    expect(primeira.total).toBeLessThan(todos.total)
    expect(primeira.total).toBe(todos.itens.filter((p) => p.nivelSuporte === 2).length)
    expect(primeira.itens.every((p) => p.nivelSuporte === 2)).toBe(true)

    // A pagina 2 nao repete item da pagina 1.
    const ids = [...primeira.itens, ...segunda.itens].map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('cadastro sem nome ou com nivel fora de 1 a 3 e recusado no campo certo', async () => {
    await entrarComo('TERAPEUTA')
    const semNome = await erroDe(s.pacientes.criar({
      nome: '   ', dataNascimento: '2019-04-02', nivelSuporte: 2, profissionalResponsavelId: 'u-prof-1',
    }))
    expect(semNome.codigo).toBe('VALIDACAO')
    expect(semNome.campos.nome).toBeTruthy()

    const nivelInvalido = await erroDe(s.pacientes.criar({
      nome: 'Paciente Fictício', dataNascimento: '2019-04-02',
      nivelSuporte: 4 as unknown as 1 | 2 | 3, profissionalResponsavelId: 'u-prof-1',
    }))
    expect(nivelInvalido.codigo).toBe('VALIDACAO')
    expect(nivelInvalido.campos.nivelSuporte).toBeTruthy()
    expect(nivelInvalido.campos.nome).toBeUndefined()
  })

  it('o toque com o id do aparelho: o reenvio devolve o gravado, outro conteudo e conflito (item 22)', async () => {
    await entrarComo('TERAPEUTA')
    const sessao = await chamar(s.sessoes.iniciar('p-006'))
    const toque = { id: gerarUuidV7(), ocorridoEm: relogio.agora().toISOString() }
    const gravado = await chamar(s.sessoes.registrarAtividade(sessao.id, 'o-010', 'INDEPENDENTE', toque))
    expect(gravado).toMatchObject({ id: toque.id, ocorridoEm: toque.ocorridoEm })
    expect(await chamar(s.sessoes.registrarAtividade(sessao.id, 'o-010', 'INDEPENDENTE', toque))).toEqual(gravado)
    expect((await chamar(s.sessoes.obter(sessao.id))).registros.filter((r) => r.id === toque.id)).toHaveLength(1)
    expect((await erroDe(s.sessoes.registrarAtividade(sessao.id, 'o-010', 'SEM_RESPOSTA', toque))).codigo).toBe('CONFLITO')
    const noFuturo = { id: gerarUuidV7(), ocorridoEm: new Date(relogio.agora().getTime() + 3_600_000).toISOString() }
    expect((await erroDe(s.sessoes.registrarAtividade(sessao.id, 'o-010', 'INDEPENDENTE', noFuturo))).campos.ocorridoEm).toBeTruthy()
    await chamar(s.sessoes.pausar(sessao.id))
  })

  it('a agenda do dia so traz os atendimentos de quem esta logado', async () => {
    await entrarComo('TERAPEUTA')
    // O dia de Manaus, como no servidor (item 19b).
    const dia = diaCivilEm(new Date())
    const agenda = await chamar(s.sessoes.listarAgenda({ dia }))
    expect(agenda.total).toBeGreaterThan(0)
    expect(agenda.itens.every((i) => i.profissional.id === 'u-prof-1')).toBe(true)

    // Dia sem atendimento devolve pagina vazia, nao erro.
    const vazio = await chamar(s.sessoes.listarAgenda({ dia: '2020-01-01' }))
    expect(vazio).toMatchObject({ total: 0, itens: [] })
  })

  it('agendamento (item 19b): para si; sem o mesmo horario nem o mesmo dia; o cancelado nao gasta numero; sem o id, inicia o de hoje', async () => {
    await entrarComo('TERAPEUTA')
    const original = relogio.agora
    // 06:00 de hoje em Manaus: ainda da para agendar as 20:00 de hoje.
    const hoje = diaCivilEm(new Date())
    relogio.agora = () => instanteEmManaus(hoje, '06:00')!
    try {
      const amanha = instanteEmManaus(somarDias(hoje, 1), '10:00')!.toISOString()
      const a = await chamar(s.sessoes.agendar('p-006', { inicioPrevistoEm: amanha, local: '  Sala 3 ' }))
      expect(a).toMatchObject({ situacao: 'AGENDADA', numero: null, inicio: null, local: 'Sala 3', profissionalId: 'u-prof-1' })
      expect((await ultimaAuditoria())).toMatchObject({ acao: 'CRIACAO', entidade: 'Sessao', pacienteId: 'p-006' })

      // O mesmo horario, com outro paciente; o mesmo paciente, no mesmo dia.
      expect((await erroDe(s.sessoes.agendar('p-001', { inicioPrevistoEm: amanha, local: 'Sala' }))).codigo).toBe('CONFLITO')
      const tarde = instanteEmManaus(somarDias(hoje, 1), '15:00')!.toISOString()
      expect((await erroDe(s.sessoes.agendar('p-006', { inicioPrevistoEm: tarde, local: 'Sala' }))).campos.inicioPrevistoEm)
        .toMatch(/cancele aquela/)
      expect((await erroDe(s.sessoes.agendar('p-006', { inicioPrevistoEm: '', local: '' }))).campos)
        .toMatchObject({ inicioPrevistoEm: expect.any(String), local: expect.any(String) })

      // De outro dia nao se inicia; cancelado, tambem nao.
      expect((await erroDe(s.sessoes.iniciar('p-006', a.id))).message).toMatch(/^Este agendamento é para /)
      expect((await chamar(s.sessoes.cancelar(a.id))).situacao).toBe('CANCELADA')
      expect(await ultimaAuditoria()).toMatchObject({ acao: 'ALTERACAO', valorAnterior: '{"situacao":"AGENDADA"}' })
      expect((await erroDe(s.sessoes.iniciar('p-006', a.id))).message).toBe('Este agendamento foi cancelado.')
      expect((await erroDe(s.sessoes.cancelar(a.id))).codigo).toBe('CONFLITO')

      // Sem o id, o agendamento de hoje; o numero e o seguinte ao maior, sem o cancelado.
      const maior = Math.max(...banco.sessoes.filter((x) => x.pacienteId === 'p-006').map((x) => x.numero ?? 0))
      const deHoje = await chamar(s.sessoes.agendar('p-006', { inicioPrevistoEm: instanteEmManaus(hoje, '20:00')!.toISOString(), local: 'Sala 3' }))
      const iniciada = await chamar(s.sessoes.iniciar('p-006'))
      expect(iniciada).toMatchObject({ id: deHoje.id, situacao: 'EM_ANDAMENTO', numero: maior + 1 })

      // A agenda de hoje traz o local; o cancelado de amanha continua no dia dele, sem botao.
      const agenda = await chamar(s.sessoes.listarAgenda({ dia: somarDias(hoje, 1), porPagina: 100 }))
      expect(agenda.itens.find((i) => i.sessaoId === a.id)).toMatchObject({ situacao: 'CANCELADA', local: 'Sala 3' })
      expect(await ultimaAuditoria()).toMatchObject({ acao: 'LEITURA_AUTORIZADA', detalhe: `Agenda de ${emDataCivil(somarDias(hoje, 1))}: ${agenda.total}.` })

      // A coordenadora, da equipe, alcanca o paciente, mas nao cancela o que e da Ana.
      const outro = await chamar(s.sessoes.agendar('p-006', { inicioPrevistoEm: instanteEmManaus(somarDias(hoje, 2), '09:00')!.toISOString(), local: 'Sala' }))
      naEquipe('p-006')
      await entrarComo('COORDENADOR')
      expect((await erroDe(s.sessoes.cancelar(outro.id))).codigo).toBe('ACESSO_NEGADO')
      const proximas = await chamar(s.sessoes.listarProximas('p-006', { porPagina: 100 }))
      expect(proximas.itens.map((i) => i.sessaoId)).toContain(outro.id)
      expect(proximas.itens.every((i) => i.situacao === 'AGENDADA')).toBe(true)
    } finally {
      relogio.agora = original
    }
  })

  it('trocar de objetivo nao perde registro, e desfazer tira o ultimo da sessao', async () => {
    await entrarComo('TERAPEUTA')
    const sessao = await chamar(s.sessoes.iniciar('p-003'))
    // Sessao aberta agora nao foi a lugar nenhum: nasce pendente.
    expect(sessao.statusSync).toBe('PENDENTE')

    await chamar(s.sessoes.registrarAtividade(sessao.id, 'o-006', 'INDEPENDENTE'))
    await chamar(s.sessoes.registrarAtividade(sessao.id, 'o-006', 'AJUDA_GESTUAL'))
    await chamar(s.sessoes.registrarAtividade(sessao.id, 'o-007', 'SEM_RESPOSTA'))

    const contar = (sessao: { registros: { objetivoId: string }[] }, objetivoId: string) =>
      sessao.registros.filter((r) => r.objetivoId === objetivoId).length

    const cheia = await chamar(s.sessoes.obter(sessao.id))
    expect([contar(cheia, 'o-006'), contar(cheia, 'o-007')]).toEqual([2, 1])

    // Desfazer age sobre a sessao: sai o ultimo registro, que e do o-007.
    const depois = await chamar(s.sessoes.desfazerUltimoRegistro(sessao.id))
    expect([contar(depois, 'o-006'), contar(depois, 'o-007')]).toEqual([2, 0])

    await chamar(s.sessoes.encerrar(sessao.id, 'Evolução de teste, escrita pelo profissional.'))
  })

  it('confirmar dominio exige criterio atingido, e e o unico caminho para DOMINADO', async () => {
    await entrarComo('TERAPEUTA')
    const plano = await chamar(s.planos.obterPorPaciente('p-001'))

    // o-002 nao atingiu o criterio: recusa.
    const recusa = await erroDe(s.planos.confirmarDominio('o-002'))
    expect(recusa.codigo).toBe('CONFLITO')
    expect((await chamar(s.planos.obterPorPaciente('p-001'))).objetivos
      .find((o) => o.id === 'o-002')).toMatchObject({ status: 'EM_AQUISICAO', dominadoEm: null })

    // o-001 atingiu: promove, e os dois campos andam juntos.
    const promovido = await chamar(s.planos.confirmarDominio('o-001'))
    expect(promovido.status).toBe('DOMINADO')
    expect(promovido.dominadoEm).not.toBeNull()
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'ALTERACAO', entidade: 'Objetivo', idEntidade: 'o-001' })

    // Promover de novo nao faz sentido.
    expect((await erroDe(s.planos.confirmarDominio('o-001'))).codigo).toBe('CONFLITO')

    // A invariante vale para todos os objetivos do plano.
    const depois = await chamar(s.planos.obterPorPaciente('p-001'))
    for (const o of [...plano.objetivos, ...depois.objetivos]) {
      expect(o.status === 'DOMINADO').toBe(o.dominadoEm !== null)
    }
  })

  it('item 16: o dominio so se confirma no plano vigente', async () => {
    naEquipe('p-002')
    await entrarComo('COORDENADOR')
    // pl-002 aguarda a validacao da coordenacao.
    const recusa = await erroDe(s.planos.confirmarDominio('o-004'))
    expect(recusa.codigo).toBe('CONFLITO')
    expect(recusa.message).toBe('O domínio se confirma no plano vigente.')
  })

  it('item 16: a evolucao do objetivo e a de montarEvolucao, com uma linha na trilha; familia e escola sao negadas', async () => {
    await entrarComo('TERAPEUTA')
    const evolucao = await chamar(s.planos.obterEvolucao('o-002'))
    expect(Object.keys(evolucao).sort()).toEqual(['atingiuCriterio', 'casa', 'clinica', 'escola'])
    expect(evolucao.clinica.map((p) => p.numero)).toEqual([...evolucao.clinica.map((p) => p.numero)].sort((a, b) => a - b))
    expect(evolucao.casa.length).toBeGreaterThan(0)
    expect(JSON.stringify(evolucao)).not.toContain('Estava um dia agitado')
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'LEITURA_AUTORIZADA', entidade: 'Objetivo', idEntidade: 'o-002', pacienteId: 'p-001' })
    for (const perfil of ['RESPONSAVEL', 'PROFESSOR'] as const) {
      await entrarComo(perfil)
      expect((await erroDe(s.planos.obterEvolucao('o-002'))).codigo, perfil).toBe('ACESSO_NEGADO')
    }
  })

  it('a leitura clinica do evento da escola e registrada uma vez so', async () => {
    await entrarComo('TERAPEUTA')
    const daEscola = (await chamar(s.ocorrencias.listarPorPaciente('p-001', { origem: 'ESCOLA', porPagina: 100 }))).itens
    const preliminar = daEscola.find((o) => o.leituraClinicaEm === null)!
    const jaLida = daEscola.find((o) => o.leituraClinicaEm !== null)!

    const lida = await chamar(s.ocorrencias.registrarLeituraClinica(preliminar.id))
    expect(lida.leituraClinicaEm).not.toBeNull()
    expect(await ultimaAuditoria()).toMatchObject({
      acao: 'ALTERACAO', entidade: 'OcorrenciaComportamental', idEntidade: preliminar.id,
    })

    // Duas vezes, nao: a leitura ja aconteceu.
    expect((await erroDe(s.ocorrencias.registrarLeituraClinica(lida.id))).codigo).toBe('CONFLITO')
    expect((await erroDe(s.ocorrencias.registrarLeituraClinica(jaLida.id))).codigo).toBe('CONFLITO')
  })

  it('lido, o evento sai do painel e continua na ficha', async () => {
    await entrarComo('TERAPEUTA')
    const antes = await chamar(s.ocorrencias.listarAvisosDaEscola({ porPagina: 50 }))
    expect(antes.total).toBeGreaterThan(0)

    // O aviso aponta para o evento clinico, nao para o relato da escola: e por
    // isso que o id que ele carrega serve para registrar a leitura.
    const aviso = antes.itens[0]
    await chamar(s.ocorrencias.registrarLeituraClinica(aviso.ocorrenciaId))

    // Sai da fila do painel.
    const depois = await chamar(s.ocorrencias.listarAvisosDaEscola({ porPagina: 50 }))
    expect(depois.total).toBe(antes.total - 1)
    expect(depois.itens.map((i) => i.ocorrenciaId)).not.toContain(aviso.ocorrenciaId)

    // E continua na ficha, agora com a data da leitura — nao some da interface.
    const naFicha = await chamar(s.ocorrencias.listarPorPaciente(aviso.paciente.id, { porPagina: 100 }))
    const evento = naFicha.itens.find((o) => o.id === aviso.ocorrenciaId)
    expect(evento).toBeDefined()
    expect(evento?.leituraClinicaEm).not.toBeNull()
  })

  it('ocorrencia registrada na sessao ja nasce com leitura clinica', async () => {
    await entrarComo('TERAPEUTA')
    const sessao = await chamar(s.sessoes.iniciar('p-004'))
    const ocorrencia = await chamar(s.ocorrencias.registrarNaSessao(sessao.id, {
      antecedente: 'Fim do intervalo.', comportamento: 'Levantou da mesa.',
      consequencia: 'Retomou apos o aviso visual.', intensidade: 2,
    }))
    // Quem registrou e o profissional: nao ha o que ler depois.
    expect(ocorrencia.leituraClinicaEm).not.toBeNull()
    await chamar(s.sessoes.encerrar(sessao.id, 'Evolução de teste, escrita pelo profissional.'))
  })

  it('so quem alcanca o paciente confirma dominio ou registra leitura', async () => {
    await entrarComo('COORDENADOR')
    const daEscola = (await chamar(s.ocorrencias.listarPorPaciente('p-001', { origem: 'ESCOLA', porPagina: 100 }))).itens
    const preliminar = daEscola.find((o) => o.leituraClinicaEm === null)

    await entrarComo('PROFESSOR')
    expect((await erroDe(s.planos.confirmarDominio('o-002'))).codigo).toBe('ACESSO_NEGADO')
    if (preliminar) {
      expect((await erroDe(s.ocorrencias.registrarLeituraClinica(preliminar.id))).codigo).toBe('ACESSO_NEGADO')
    }
  })

  it('a busca ignora acentos', async () => {
    await entrarComo('COORDENADOR')
    expect((await chamar(s.pacientes.listar({ busca: 'brandao' }))).itens.map((p) => p.nome)).toEqual(['Heitor Brandão'])
  })
})

describe('regra 1 — quem autoriza a escola e o responsavel', () => {
  it('professor nao concede consentimento', async () => {
    await entrarComo('PROFESSOR')
    const erro = await erroDe(s.consentimentos.conceder({
      pacienteId: 'p-001', escolaId: 'esc-1', escopos: ['CARTAO_ESTRATEGIA'], validadeAte: '2099-01-01',
    }))
    expect(erro.codigo).toBe('ACESSO_NEGADO')
  })

  it('terapeuta tambem nao concede', async () => {
    await entrarComo('TERAPEUTA')
    const erro = await erroDe(s.consentimentos.conceder({
      pacienteId: 'p-001', escolaId: 'esc-1', escopos: ['CARTAO_ESTRATEGIA'], validadeAte: '2099-01-01',
    }))
    expect(erro.codigo).toBe('ACESSO_NEGADO')
  })

  it('responsavel concede e recebe convite de uso unico com 72 horas', async () => {
    await entrarComo('RESPONSAVEL')
    const concedido = await chamar(s.consentimentos.conceder({
      pacienteId: 'p-002', escolaId: 'esc-2', escopos: ['CARTAO_ESTRATEGIA'], validadeAte: '2099-01-01',
    }))
    const horas = (Date.parse(concedido.conviteExpiraEm) - Date.parse(concedido.consentimento.concedidoEm)) / 3_600_000
    expect(horas).toBe(72)
    expect((await chamar(s.convites.obter(concedido.tokenConvite))).situacao).toBe('VALIDO')
  })

  it('o resumo do termo e do termo: versao dentro do valor, hex sobre os dados', async () => {
    await entrarComo('RESPONSAVEL')
    const filhos = await chamar(s.familia.listarFilhos())
    const sessao = await chamar(s.autenticacao.sessaoAtual())
    const escolas = await chamar(s.escolas.listar({ porPagina: 10 }))
    const validadeAte = diaCivilEm(new Date(Date.now() + 120 * 86_400_000))

    const { consentimento: c } = await chamar(s.consentimentos.conceder({
      pacienteId: filhos.itens[0].id, escolaId: escolas.itens[0].id,
      escopos: ['CARTAO_ESTRATEGIA'], validadeAte,
    }))

    // 1. Formato "sha256:<versao>:<hex>", e o hex confere com o recalculo.
    expect(c.hashTermo).toMatch(/^sha256:\d{4}-\d{2}:[0-9a-f]{64}$/)
    expect(versaoDoResumo(c.hashTermo)).toBe(VERSAO_CORRENTE_DO_TERMO)
    const dados = {
      versaoTermo: VERSAO_CORRENTE_DO_TERMO,
      responsavelId: sessao!.usuario.id,
      pacienteId: filhos.itens[0].id,
      escolaId: escolas.itens[0].id,
      escopos: c.escopos,
      validadeAte: c.validadeAte,
      concedidoEm: c.concedidoEm,
    }
    expect(await conferirResumoDoTermo(c.hashTermo, dados)).toBe(true)

    // Nome nenhum entra no resumo. VinculoFamiliar e muitos-para-muitos: outro
    // responsavel do mesmo paciente reconstroi a partir do que esta gravado no
    // consentimento, sem saber o nome de quem concedeu, e chega ao mesmo valor.
    expect(JSON.stringify(dados)).not.toContain(sessao!.usuario.nome)
    const comoOutroResponsavelReconstroi = {
      versaoTermo: VERSAO_CORRENTE_DO_TERMO,
      responsavelId: c.responsavelId,
      pacienteId: c.pacienteId,
      escolaId: c.escolaId,
      escopos: c.escopos,
      validadeAte: c.validadeAte,
      concedidoEm: c.concedidoEm,
    }
    expect(await conferirResumoDoTermo(c.hashTermo, comoOutroResponsavelReconstroi)).toBe(true)

    // 2. Mesmos escopos e validade, outro paciente: outro resumo.
    const { consentimento: outro } = await chamar(s.consentimentos.conceder({
      pacienteId: filhos.itens[1].id, escolaId: escolas.itens[0].id,
      escopos: ['CARTAO_ESTRATEGIA'], validadeAte,
    }))
    expect(outro.hashTermo).not.toBe(c.hashTermo)

    // 3. Qualquer campo que mude a autorizacao faz a conferencia falhar.
    expect(await conferirResumoDoTermo(c.hashTermo, { ...dados, escopos: ['REGISTRO_OCORRENCIA'] })).toBe(false)
    expect(await conferirResumoDoTermo(c.hashTermo, { ...dados, validadeAte: diaCivilEm(new Date(Date.now() + 121 * 86_400_000)) })).toBe(false)
    expect(await conferirResumoDoTermo(c.hashTermo, { ...dados, escolaId: escolas.itens[1].id })).toBe(false)
    expect(await conferirResumoDoTermo(c.hashTermo, { ...dados, pacienteId: filhos.itens[1].id })).toBe(false)
    expect(await conferirResumoDoTermo(c.hashTermo, { ...dados, versaoTermo: '2026-09' })).toBe(false)

    // 4. O texto nao e gravado: nenhum campo do consentimento o carrega, e o
    //    termo se reproduz da versao mais os dados.
    expect(JSON.stringify(c)).not.toContain('TERMO DE AUTORIZAÇÃO')
    expect(textoDoTermo(VERSAO_CORRENTE_DO_TERMO, {
      responsavel: sessao!.usuario.nome, escola: c.escola, aluno: filhos.itens[0].nome,
      escopos: c.escopos, validadeAte: c.validadeAte,
    })).toContain('TERMO DE AUTORIZAÇÃO DE ACESSO DA ESCOLA')
  })

  it('consentimento gera convite, e so o convite aceito gera vinculo', async () => {
    await entrarComo('RESPONSAVEL')
    const concedido = await chamar(s.consentimentos.conceder({
      pacienteId: 'p-001', escolaId: 'esc-1', escopos: ['CARTAO_ESTRATEGIA'], validadeAte: '2099-01-01',
    }))
    // A escola e conhecida desde a concessao; vinculo e turma so depois do aceite.
    expect(concedido.consentimento).toMatchObject({
      escola: 'EMEF Jardim das Palmeiras', vinculoId: null, turma: null, conviteAceito: false,
    })

    await chamar(s.convites.aceitar(concedido.tokenConvite, {
      nome: 'Professor Novo', email: 'novo@escola.example', senha: '12345678',
      turma: '5º ano A', turno: 'Vespertino', atuacao: 'AEE',
    }))
    // O vinculo nasce do aceite; a escola continua sendo a que a familia nomeou.
    const aluno = (await chamar(s.areaEscola.listarAlunos())).itens.find((a) => a.pacienteId === 'p-001')
    expect(aluno).toMatchObject({
      turma: '5º ano A', turno: 'Vespertino', escola: 'EMEF Jardim das Palmeiras', situacao: 'VIGENTE',
    })
  })

  it('conceder sem escola e recusado: consentimento tem de ser especifico', async () => {
    await entrarComo('RESPONSAVEL')
    const erro = await erroDe(s.consentimentos.conceder({
      pacienteId: 'p-001', escolaId: '', escopos: ['CARTAO_ESTRATEGIA'], validadeAte: '2099-01-01',
    }))
    expect(erro.codigo).toBe('VALIDACAO')
    expect(erro.campos.escolaId).toBeTruthy()
  })

  it('o convite valido mostra a escola antes do aceite', async () => {
    const convite = await chamar(s.convites.obter('demo-convite-valido'))
    expect(convite).toMatchObject({ situacao: 'VALIDO', escola: 'EMEF Jardim das Palmeiras' })
  })

  it('reemitir convite derruba o token anterior', async () => {
    await entrarComo('RESPONSAVEL')
    const primeiro = await chamar(s.consentimentos.conceder({
      pacienteId: 'p-002', escolaId: 'esc-2', escopos: ['CARTAO_ESTRATEGIA'], validadeAte: '2099-01-01',
    }))
    expect((await chamar(s.convites.obter(primeiro.tokenConvite))).situacao).toBe('VALIDO')

    const segundo = await chamar(s.consentimentos.reemitirConvite(primeiro.consentimento.id))
    expect(segundo.tokenConvite).not.toBe(primeiro.tokenConvite)
    // Nunca dois tokens validos ao mesmo tempo.
    expect((await chamar(s.convites.obter(primeiro.tokenConvite))).situacao).toBe('EXPIRADO')
    expect((await chamar(s.convites.obter(segundo.tokenConvite))).situacao).toBe('VALIDO')
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'CRIACAO', entidade: 'ConviteEscolar' })
  })

  it('reemitir convite de consentimento revogado e recusado', async () => {
    await entrarComo('RESPONSAVEL')
    const concedido = await chamar(s.consentimentos.conceder({
      pacienteId: 'p-002', escolaId: 'esc-1', escopos: ['CARTAO_ESTRATEGIA'], validadeAte: '2099-01-01',
    }))
    await chamar(s.consentimentos.revogar(concedido.consentimento.id))
    expect((await erroDe(s.consentimentos.reemitirConvite(concedido.consentimento.id))).codigo).toBe('CONFLITO')
  })

  it('a atuacao e de cada vinculo: aceitar o segundo convite nao altera o primeiro', async () => {
    const { banco } = await import('./infra')
    const antes = banco.vinculos.find((v) => v.professorId === 'u-profe-1' && v.pacienteId === 'p-001')!
    expect(antes.atuacao).toBe('Professora regente')

    await entrarComo('RESPONSAVEL')
    const concedido = await chamar(s.consentimentos.conceder({
      pacienteId: 'p-002', escolaId: 'esc-1', escopos: ['CARTAO_ESTRATEGIA'], validadeAte: '2099-01-01',
    }))
    await chamar(s.convites.aceitar(concedido.tokenConvite, {
      nome: 'Outra Professora', email: 'outra.professora@escola.example', senha: '12345678',
      turma: '1º ano A', turno: 'Matutino', atuacao: 'Atendimento educacional especializado',
    }))
    expect(antes.atuacao).toBe('Professora regente')
  })

  it('a concessao fica auditada com o nome da escola', async () => {
    await entrarComo('RESPONSAVEL')
    await chamar(s.consentimentos.conceder({
      pacienteId: 'p-001', escolaId: 'esc-2', escopos: ['CARTAO_ESTRATEGIA'], validadeAte: '2099-01-01',
    }))
    const registro = await ultimaAuditoria()
    expect(registro).toMatchObject({ acao: 'CONCESSAO_ACESSO', entidade: 'Consentimento' })
    expect(registro.detalhe).toContain('Escola Municipal Vitória-Régia')
  })

  it('cartao em branco nao existe, e o que o terapeuta escreve vai como escreveu', async () => {
    await entrarComo('TERAPEUTA')
    // Regra 4 e lacuna 5: nada vem do objetivo, e sem conteudo nao se cria.
    const vazio = await erroDe(s.planos.criarCartao('o-001', { tituloSimples: '', oQueFazer: [], oQueEvitar: [], sinalAlerta: '' }))
    expect(vazio.codigo).toBe('VALIDACAO')
    const cartao = await chamar(s.planos.criarCartao('o-001', {
      tituloSimples: ' Pedir ajuda ', oQueFazer: ['Mostrar a figura', ' '], oQueEvitar: ['Falar alto'], sinalAlerta: 'Tapa os ouvidos.',
    }))
    expect(cartao).toMatchObject({ tituloSimples: 'Pedir ajuda', oQueFazer: ['Mostrar a figura'], oQueEvitar: ['Falar alto'] })

    await chamar(s.autenticacao.sair())
    await chamar(s.autenticacao.entrar('novo@escola.example', 'demonstracao'))
    const visivel = await chamar(s.areaEscola.obterCartao('p-001'))
    expect(visivel.estrategias.every((e) => e.oQueFazer.length > 0 || e.sinalAlerta !== '')).toBe(true)
  })

  it('os quatro estados do convite', async () => {
    expect((await chamar(s.convites.obter('demo-convite-usado'))).situacao).toBe('USADO')
    expect((await chamar(s.convites.obter('demo-convite-expirado'))).situacao).toBe('EXPIRADO')
    expect((await chamar(s.convites.obter('demo-convite-revogado'))).situacao).toBe('CONSENTIMENTO_REVOGADO')
    const valido = await chamar(s.convites.obter('demo-convite-valido'))
    expect(valido.situacao).toBe('VALIDO')

    await chamar(s.convites.aceitar('demo-convite-valido', { nome: 'Professora Teste', email: 'teste@escola.example', senha: '12345678', turma: '2º ano A', turno: 'Matutino', atuacao: 'Regente' }))
    expect((await chamar(s.convites.obter('demo-convite-valido'))).situacao).toBe('USADO')
    expect((await erroDe(s.convites.aceitar('demo-convite-valido', { nome: 'Outra', email: 'outra@escola.example', senha: '12345678', turma: '2º ano A', turno: 'Matutino', atuacao: 'Regente' }))).codigo).toBe('CONFLITO')
  })

  /*
   * Noah (p-014) tem dois responsaveis. Rosa responde legalmente por ele;
   * Gustavo, nao. Ampliar o acesso e de quem tem a autoridade legal; encerrar,
   * de qualquer um dos dois.
   */
  describe('so o responsavel legal amplia o acesso; qualquer responsavel encerra', () => {
    const entrarPorEmail = async (email: string) => {
      await chamar(s.autenticacao.sair())
      await chamar(s.autenticacao.entrar(email, 'demonstracao'))
    }
    const GUSTAVO = 'gustavo.ferrer@familia.example'
    const ROSA = 'rosa.ferrer@familia.example'
    const doNoah = () => banco.consentimentos.filter((c) => c.pacienteId === 'p-014')

    it('responsavel nao legal recebe ACESSO_NEGADO ao conceder, e a negativa fica na auditoria', async () => {
      await entrarPorEmail(GUSTAVO)
      const antes = doNoah().length

      const erro = await erroDe(s.consentimentos.conceder({
        pacienteId: 'p-014', escolaId: 'esc-1', escopos: ['CARTAO_ESTRATEGIA'], validadeAte: '2099-01-01',
      }))
      expect(erro.codigo).toBe('ACESSO_NEGADO')
      expect(erro.message).toBe('Somente o responsável legal pode autorizar o acesso da escola.')
      // Nada nasceu: nem consentimento, nem convite.
      expect(doNoah()).toHaveLength(antes)
      expect(await ultimaAuditoria()).toMatchObject({
        acao: 'ACESSO_NEGADO', entidade: 'Consentimento', pacienteId: 'p-014', usuarioNome: 'Gustavo Ferrer',
      })
    })

    it('responsavel legal do mesmo paciente concede normalmente', async () => {
      await entrarPorEmail(ROSA)
      const { consentimento, tokenConvite } = await chamar(s.consentimentos.conceder({
        pacienteId: 'p-014', escolaId: 'esc-1', escopos: ['CARTAO_ESTRATEGIA'], validadeAte: '2099-01-01',
      }))
      expect(consentimento).toMatchObject({ pacienteId: 'p-014', situacao: 'VIGENTE', responsavel: 'Rosa Ferrer' })
      expect((await chamar(s.convites.obter(tokenConvite))).situacao).toBe('VALIDO')
    })

    it('gerar convite novo tambem amplia o acesso, e tambem exige a autoridade legal', async () => {
      await entrarPorEmail(GUSTAVO)
      const daRosa = doNoah().find((c) => c.revogadoEm === null && c.escolaId === 'esc-1')!
      const erro = await erroDe(s.consentimentos.reemitirConvite(daRosa.id))
      expect(erro.codigo).toBe('ACESSO_NEGADO')
      expect(await ultimaAuditoria()).toMatchObject({ acao: 'ACESSO_NEGADO', entidade: 'ConviteEscolar' })
    })

    it('responsavel nao legal consegue revogar um consentimento vigente do mesmo paciente', async () => {
      await entrarPorEmail(GUSTAVO)
      // Concedido pela Rosa, nos dados de demonstracao.
      expect(doNoah().find((c) => c.id === 'c-008')).toMatchObject({ responsavelId: 'u-resp-13', revogadoEm: null })

      const revogado = await chamar(s.consentimentos.revogar('c-008'))
      expect(revogado.situacao).toBe('REVOGADO')
      expect(await ultimaAuditoria()).toMatchObject({
        acao: 'REVOGACAO_ACESSO', idEntidade: 'c-008', usuarioNome: 'Gustavo Ferrer',
      })
    })
  })
})

describe('regras 2 e 3 — escola so le o cartao, com consentimento', () => {
  it('le o cartao com consentimento vigente, e a leitura e auditada', async () => {
    await entrarComo('PROFESSOR')
    const cartao = await chamar(s.areaEscola.obterCartao('p-001'))
    expect(cartao.nome).toBe('Miguel')
    expect(cartao.estrategias.length).toBeGreaterThan(0)
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'LEITURA_AUTORIZADA', entidade: 'CartaoEstrategia', pacienteId: 'p-001' })
  })

  it('o cartao nao carrega nenhum campo clinico', async () => {
    await entrarComo('PROFESSOR')
    const texto = JSON.stringify(await chamar(s.areaEscola.obterCartao('p-001')))
    for (const proibido of ['descricaoTecnica', 'dominio', 'nivelSuporte', 'percentual', 'registros', 'criterio', 'dataNascimento', 'Santana']) {
      expect(texto).not.toContain(proibido)
    }
  })

  it('professor nao alcanca nenhum servico clinico, e a tentativa e auditada', async () => {
    await entrarComo('PROFESSOR')
    expect((await erroDe(s.pacientes.obter('p-001'))).codigo).toBe('ACESSO_NEGADO')
    expect((await erroDe(s.planos.obterPorPaciente('p-001'))).codigo).toBe('ACESSO_NEGADO')
    expect((await erroDe(s.sessoes.listarPorPaciente('p-001'))).codigo).toBe('ACESSO_NEGADO')
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'ACESSO_NEGADO', perfil: 'PROFESSOR', pacienteId: 'p-001' })
  })

  it('escopo so de cartao nao permite registrar ocorrencia', async () => {
    await chamar(s.autenticacao.sair())
    // Tiago tem apenas CARTAO_ESTRATEGIA para Davi; entra pelo e-mail com a senha de demonstracao.
    await chamar(s.autenticacao.entrar('tiago.rezende@escola.example', 'demonstracao'))
    const erro = await erroDe(s.areaEscola.registrarOcorrencia('p-003', { tipo: 'Chorou', intensidade: 2, contexto: 'Recreio' }))
    expect(erro.codigo).toBe('ACESSO_NEGADO')
    expect(erro.motivo).toBe('ESCOPO_NAO_AUTORIZADO')
  })

  it('consentimento vencido nega com o proprio motivo, e nao com "tente de novo"', async () => {
    await chamar(s.autenticacao.sair())
    // Laura (p-005): a autorizacao que Tiago tinha venceu nos dados de demonstracao.
    await chamar(s.autenticacao.entrar('tiago.rezende@escola.example', 'demonstracao'))
    const erro = await erroDe(s.areaEscola.obterCartao('p-005'))
    expect(erro.codigo).toBe('ACESSO_NEGADO')
    expect(erro.motivo).toBe('CONSENTIMENTO_EXPIRADO')
  })

  it('a familia recebe so a redacao acessivel', async () => {
    await entrarComo('RESPONSAVEL')
    const texto = JSON.stringify(await chamar(s.familia.listarObjetivos('p-001')))
    expect(texto).toContain('descricaoAcessivel')
    expect(texto).not.toContain('descricaoTecnica')
    expect(texto).not.toContain('dominio')
  })

  it('a trilha de autonomia (item 24): a familia e a equipe leem a mesma; a escola, nunca', async () => {
    await entrarComo('RESPONSAVEL')
    const daFamilia = await chamar(s.familia.obterTrilhaAutonomia('p-001'))
    expect(daFamilia.habilidades.length).toBeGreaterThan(0)
    expect(daFamilia.estrategias.length).toBeGreaterThan(0)
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'LEITURA_AUTORIZADA', entidade: 'TrilhaAutonomia', pacienteId: 'p-001' })
    const texto = JSON.stringify(daFamilia)
    for (const proibido of ['descricaoTecnica', 'dominio', 'percentual', 'nivelSuporte', 'criterio']) expect(texto).not.toContain(proibido)

    await entrarComo('TERAPEUTA')
    const daClinica = await chamar(s.pacientes.obterTrilhaAutonomia('p-001'))
    expect({ ...daClinica, geradaEm: '' }).toEqual({ ...daFamilia, geradaEm: '' })

    await entrarComo('PROFESSOR')
    expect((await erroDe(s.pacientes.obterTrilhaAutonomia('p-001'))).codigo).toBe('ACESSO_NEGADO')
    expect((await erroDe(s.familia.obterTrilhaAutonomia('p-001'))).codigo).toBe('ACESSO_NEGADO')
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'ACESSO_NEGADO', entidade: 'TrilhaAutonomia', perfil: 'PROFESSOR', pacienteId: 'p-001' })
  })
})

describe('regra 4 — duas redacoes, a acessivel escrita pelo terapeuta', () => {
  // Objetivo novo so em plano em rascunho ou devolvido (item 10): o terapeuta
  // escreve num plano novo, de um paciente da equipe dele que ainda nao tinha.
  let planoId: string
  beforeAll(async () => {
    await entrarComo('TERAPEUTA')
    const semPlano = (await chamar(s.pacientes.listar({ situacaoPlano: 'SEM_PLANO', porPagina: 100 }))).itens[0]
    expect(semPlano, 'o terapeuta da demonstracao precisa de um paciente ainda sem plano').toBeDefined()
    planoId = (await chamar(s.planos.criar(semPlano.id, { dataInicio: '2026-10-01', dataRevisao: '2027-04-01' }))).id
  })

  it('objetivo sem descricao acessivel e recusado', async () => {
    await entrarComo('TERAPEUTA')
    const erro = await erroDe(s.planos.adicionarObjetivo(planoId, {
      dominio: 'Comunicação', descricaoTecnica: 'Emitir tato', descricaoAcessivel: '',
      criterio: { percentualMinimo: 80, sessoesConsecutivas: 3 },
    }))
    expect(erro.codigo).toBe('VALIDACAO')
    expect(erro.campos.descricaoAcessivel).toBeTruthy()
  })

  it('a descricao acessivel e gravada como foi escrita', async () => {
    await entrarComo('TERAPEUTA')
    const objetivo = await chamar(s.planos.adicionarObjetivo(planoId, {
      dominio: 'Comunicação', descricaoTecnica: 'Emitir tato de 10 itens', descricaoAcessivel: 'Dizer o nome das coisas que vê.',
      criterio: { percentualMinimo: 80, sessoesConsecutivas: 3 },
    }))
    expect(objetivo.descricaoAcessivel).toBe('Dizer o nome das coisas que vê.')
  })

  it('no plano vigente, o objetivo novo nao entra sem passar pela coordenacao (item 10)', async () => {
    await entrarComo('TERAPEUTA')
    const erro = await erroDe(s.planos.adicionarObjetivo('pl-001', {
      dominio: 'Comunicação', descricaoTecnica: 'Emitir tato', descricaoAcessivel: 'Dizer o nome das coisas.',
      criterio: { percentualMinimo: 80, sessoesConsecutivas: 3 },
    }))
    expect(erro.codigo).toBe('CONFLITO')
  })
})

/*
 * Antes da regra 5, de proposito: aquele bloco revoga consentimentos, e sem
 * acesso vigente nao ha ocorrencia para registrar nem corrigir.
 */
describe('janela de correcao da ocorrencia (UC16)', () => {
  it('corrigir dentro do prazo guarda a versao anterior, e so os campos que mudam', async () => {
    await entrarComo('PROFESSOR')
    const alunos = await chamar(s.areaEscola.listarAlunos())
    const aluno = alunos.itens.find((a) => a.situacao === 'VIGENTE' && a.escopos.includes('REGISTRO_OCORRENCIA'))!
    expect(aluno, 'nenhum aluno com acesso vigente: este bloco precisa rodar antes da regra 5')
      .toBeDefined()
    const original = { tipo: 'Tapou os ouvidos', intensidade: 3 as const, contexto: 'Recreio' }
    const nova = await chamar(s.areaEscola.registrarOcorrencia(aluno.pacienteId, original))

    // Na criacao nao ha versao anterior a preservar.
    expect((await ultimaAuditoria()).valorAnterior).toBeNull()

    await entrarComo('PROFESSOR')
    const corrigida = await chamar(s.areaEscola.corrigirOcorrencia(nova.id, {
      tipo: 'Chorou', intensidade: 2, contexto: 'Entrada',
    }))
    expect(corrigida.tipo).toBe('Chorou')
    expect(corrigida.corrigidaEm).not.toBeNull()

    const registro = await ultimaAuditoria()
    expect(registro).toMatchObject({ acao: 'ALTERACAO', entidade: 'OcorrenciaEscolar', idEntidade: nova.id })
    // O detalhe e a frase que alguem le; o antes vai no campo proprio.
    expect(registro.detalhe).toBe('Ocorrência corrigida pelo professor que a registrou, dentro da janela de 30 minutos.')
    expect(registro.valorAnterior).toBe(jsonCanonico(original))
    expect(registro.valorAnterior).not.toContain('pacienteId')
  })

  it('fora do prazo nao corrige, e nao deixa registro novo', async () => {
    await entrarComo('PROFESSOR')
    const alunos = await chamar(s.areaEscola.listarAlunos())
    const aluno = alunos.itens.find((a) => a.situacao === 'VIGENTE' && a.escopos.includes('REGISTRO_OCORRENCIA'))!
    expect(aluno, 'nenhum aluno com acesso vigente: este bloco precisa rodar antes da regra 5')
      .toBeDefined()
    const nova = await chamar(s.areaEscola.registrarOcorrencia(aluno.pacienteId, {
      tipo: 'Saiu da sala', intensidade: 2, contexto: 'Troca de atividade',
    }))

    // Ler a trilha e da coordenacao; o professor volta logo em seguida.
    const totalDaTrilha = async () => {
      await entrarComo('COORDENADOR')
      const pagina = await chamar(s.auditoria.listar({ porPagina: 1 }))
      await entrarComo('PROFESSOR')
      return pagina.total
    }

    // Passa a janela mexendo no relogio do "servidor", nao no registro.
    const original = relogio.agora
    relogio.agora = () => new Date(original().getTime() + 31 * 60_000)
    try {
      const antes = await totalDaTrilha()
      expect((await erroDe(s.areaEscola.corrigirOcorrencia(nova.id, {
        tipo: 'Chorou', intensidade: 1, contexto: 'Entrada',
      }))).codigo).toBe('CONFLITO')
      // Recusa por prazo nao e tentativa de acesso: nada novo na trilha.
      expect(await totalDaTrilha()).toBe(antes)
    } finally {
      relogio.agora = original
    }
  })

  it('quem nao registrou nao corrige, e a negativa fica auditada', async () => {
    await entrarComo('PROFESSOR')
    const alunos = await chamar(s.areaEscola.listarAlunos())
    const aluno = alunos.itens.find((a) => a.situacao === 'VIGENTE' && a.escopos.includes('REGISTRO_OCORRENCIA'))!
    expect(aluno, 'nenhum aluno com acesso vigente: este bloco precisa rodar antes da regra 5')
      .toBeDefined()
    const nova = await chamar(s.areaEscola.registrarOcorrencia(aluno.pacienteId, {
      tipo: 'Recusou a tarefa', intensidade: 2, contexto: 'Recreio',
    }))

    // Outro professor com acesso ao mesmo aluno nao corrige o registro alheio.
    const outro = banco.professores.find((p) => p.id !== banco.vinculos.find((v) => v.pacienteId === aluno.pacienteId)?.professorId)
    if (outro) {
      const { gravarSessao } = await import('./infra')
      gravarSessao({ usuarioId: outro.id, perfilAtivo: 'PROFESSOR' })
      const erro = await erroDe(s.areaEscola.corrigirOcorrencia(nova.id, {
        tipo: 'Chorou', intensidade: 1, contexto: 'Entrada',
      }))
      expect(['ACESSO_NEGADO']).toContain(erro.codigo)
      expect(await ultimaAuditoria()).toMatchObject({ acao: 'ACESSO_NEGADO', entidade: 'OcorrenciaEscolar' })
    }
  })

})

describe('regra 5 — revogacao com efeito imediato', () => {
  it('a leitura seguinte a revogacao ja e negada e auditada', async () => {
    await entrarComo('PROFESSOR')
    await chamar(s.areaEscola.obterCartao('p-001'))

    await entrarComo('RESPONSAVEL')
    const revogado = await chamar(s.consentimentos.revogar('c-001'))
    expect(revogado.situacao).toBe('REVOGADO')

    await entrarComo('PROFESSOR')
    const erro = await erroDe(s.areaEscola.obterCartao('p-001'))
    expect(erro.codigo).toBe('ACESSO_NEGADO')
    // O motivo mora no contrato: e ele que faz a tela 18 dizer "acesso encerrado".
    expect(erro.motivo).toBe('CONSENTIMENTO_REVOGADO')
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'ACESSO_NEGADO', entidade: 'CartaoEstrategia', pacienteId: 'p-001' })
    // Tela 22: a linha permanece, marcada, mas sem escopo nem caminho de entrada.
    const aluno = (await chamar(s.areaEscola.listarAlunos())).itens.find((a) => a.pacienteId === 'p-001')
    expect(aluno).toMatchObject({ situacao: 'REVOGADO', escopos: [] })
  })

  it('a lista de alunos nao mostra quem nunca concedeu, e a consulta e auditada', async () => {
    await entrarComo('PROFESSOR')
    const itens = (await chamar(s.areaEscola.listarAlunos())).itens
    // Carla so tem vinculo com Miguel (p-001) e Heitor (p-004).
    expect(itens.map((a) => a.pacienteId).sort()).toEqual(['p-001', 'p-004'])
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'LEITURA_AUTORIZADA', entidade: 'VinculoEscolar' })
  })

  it('revogacao feita durante a latencia de uma leitura ja vale para ela', async () => {
    await chamar(s.autenticacao.sair())
    await chamar(s.autenticacao.entrar('tiago.rezende@escola.example', 'demonstracao'))
    const leitura = s.areaEscola.obterCartao('p-003').then(() => 'lida', (e: ErroServico) => e.codigo)
    // O responsavel de Davi revoga enquanto a leitura "trafega".
    const consentimento = (await import('./infra')).banco.consentimentos.find((c) => c.id === 'c-002')!
    consentimento.revogadoEm = new Date().toISOString()
    await vi.advanceTimersByTimeAsync(700)
    expect(await leitura).toBe('ACESSO_NEGADO')
  })
})

describe('regra 6 — auditoria imutavel', () => {
  it('valorAnterior e nulo em criacao, leitura e acesso negado', async () => {
    await entrarComo('COORDENADOR')
    const pagina = await chamar(s.auditoria.listar({ porPagina: 100 }))
    const semVersaoAnterior = pagina.itens.filter((r) => r.acao !== 'ALTERACAO')
    expect(semVersaoAnterior.length).toBeGreaterThan(0)
    for (const r of semVersaoAnterior) expect(r.valorAnterior).toBeNull()
  })


  it('exportar traz o recorte inteiro, nao a pagina visivel', async () => {
    await entrarComo('COORDENADOR')
    const pagina = await chamar(s.auditoria.listar({ porPagina: 5 }))
    expect(pagina.total).toBeGreaterThan(5)

    const csv = await chamar(s.auditoria.exportar())
    // Uma linha de cabecalho mais uma por registro do filtro.
    const linhas = csv.trimEnd().split('\r\n')
    expect(linhas.length).toBe(pagina.total + 1)
    expect(linhas.length).toBeGreaterThan(pagina.itens.length + 1)
  })

  it('celula que comeca com = sai escapada, e o filtro vale para o arquivo', async () => {
    // O detalhe vem de texto digitado: sem escape, a planilha executaria.
    // Uma atividade nova basta, e nao mexe no estado de que outro teste depende.
    await entrarComo('TERAPEUTA')
    const plano = await chamar(s.planos.obterPorPaciente('p-001'))
    await chamar(s.atividades.prescrever({
      pacienteId: 'p-001', objetivoId: plano.objetivos[0].id,
      titulo: '=SOMA(1;1) atividade de teste', descricao: '', passos: ['um'], dicas: '',
      frequenciaSemanal: 1, urlVideo: null,
    }))
    await entrarComo('COORDENADOR')

    const csv = await chamar(s.auditoria.exportar({ acao: 'CRIACAO' }))
    expect(csv).toContain(`"'=SOMA(1;1) atividade de teste"`)
    expect(csv).not.toContain('"=SOMA')
    // So a acao filtrada entra no arquivo.
    expect(csv).not.toContain('ACESSO_NEGADO')
  })

  it('a planilha leva a versao anterior em texto, numa coluna propria', async () => {
    await entrarComo('COORDENADOR')
    const csv = await chamar(s.auditoria.exportar({ entidade: 'OcorrenciaEscolar' }))
    const linhas = csv.trimEnd().split('\r\n')

    // Onze colunas: a versao anterior e, desde o item 17b, o instante em UTC no fim.
    expect(linhas[0].split(';')).toHaveLength(11)
    expect(linhas[0].split(';').slice(-2)).toEqual(['"Versão anterior"', '"Instante (UTC)"'])

    // A linha da correcao traz os campos legiveis: nem chave, nem aspas de JSON.
    const correcao = linhas.find((l) => l.includes('Ocorrência corrigida pelo professor'))!
    expect(correcao).toContain('O que aconteceu: ')
    expect(correcao).toContain('Em que momento: ')
    expect(correcao).not.toContain('{')
    expect(correcao).not.toContain('\\"tipo\\"')

    // Criacao nao tem versao anterior: a decima coluna fica vazia.
    const criacao = linhas.find((l) => l.includes('"CRIACAO"'))!
    expect(criacao.split(';')[9]).toBe('""')
  })

  it('exportar e dado saindo do sistema, e por isso fica auditado', async () => {
    await entrarComo('COORDENADOR')
    const antes = await chamar(s.auditoria.listar({ porPagina: 1 }))
    await chamar(s.auditoria.exportar({ acao: 'ACESSO_NEGADO' }))

    const registro = await ultimaAuditoria()
    expect(registro).toMatchObject({ acao: 'LEITURA_AUTORIZADA', entidade: 'RegistroAuditoria' })
    expect(registro.detalhe).toContain('Exportação da trilha')
    expect(registro.detalhe).toContain('ação ACESSO_NEGADO')

    // No mock, listar nao deixa rastro: os testes leem a trilha por ele. No
    // servidor, cada consulta entra na trilha (item 17).
    const depois = await chamar(s.auditoria.listar({ porPagina: 1 }))
    expect(depois.total).toBe(antes.total + 1)
  })


  it('o contrato de auditoria so tem leitura', () => {
    // As quatro leem: uma pagina na tela, as pessoas do filtro (item 17), a
    // trilha administrativa (item 13) e o recorte inteiro num arquivo. Nenhuma
    // escreve no registro, e nao ha editar nem excluir para existir.
    expect(Object.keys(s.auditoria)).toEqual(['listar', 'listarPessoas', 'listarAdministrativa', 'exportar'])
  })

  it('item 17: o filtro e o do dominio, em dias; o IP nao sai; as pessoas sao de toda a trilha, sem repetir', async () => {
    await entrarComo('COORDENADOR')
    expect((await erroDe(s.auditoria.listar({ desde: '2026-10-01T00:00:00.000Z' }))).campos.desde).toBeTruthy()
    expect((await erroDe(s.auditoria.listar({ desde: '2026-10-02', ate: '2026-10-01' }))).campos.ate).toBeTruthy()
    const pagina = await chamar(s.auditoria.listar({ porPagina: 5 }))
    expect(pagina.itens.every((r) => !('ipOrigem' in r))).toBe(true)
    const pessoas = await chamar(s.auditoria.listarPessoas())
    expect(new Set(pessoas.map((p) => p.usuarioId)).size).toBe(pessoas.length)
    expect(pessoas.map((p) => p.nome)).toEqual([...pessoas.map((p) => p.nome)].sort((a, b) => a.localeCompare(b, 'pt-BR')))
    await entrarComo('TERAPEUTA')
    expect((await erroDe(s.auditoria.listarPessoas())).codigo).toBe('ACESSO_NEGADO')
  })

  it('registros sao congelados', async () => {
    await entrarComo('COORDENADOR')
    const { banco } = await import('./infra')
    expect(banco.auditoria.every((r) => Object.isFrozen(r))).toBe(true)
  })

  it('registra concessao, leitura autorizada e tentativa negada', async () => {
    await entrarComo('COORDENADOR')
    const acoes = new Set((await chamar(s.auditoria.listar({ porPagina: 100 }))).itens.map((r) => r.acao))
    expect(acoes).toContain('CONCESSAO_ACESSO')
    expect(acoes).toContain('LEITURA_AUTORIZADA')
    expect(acoes).toContain('ACESSO_NEGADO')
  })
})

describe('outras regras de tela aplicadas no servico', () => {
  it('credencial invalida tem mensagem unica', async () => {
    const existe = await erroDe(s.autenticacao.entrar('ana.correia@clinica.example', 'errada'))
    const naoExiste = await erroDe(s.autenticacao.entrar('ninguem@clinica.example', 'errada'))
    expect(existe.message).toBe(naoExiste.message)
  })

  it('quem escreveu o plano nao valida o proprio plano', async () => {
    await entrarComo('COORDENADOR')
    const fila = await chamar(s.planos.listarAguardandoValidacao({ porPagina: 50 }))
    const sessao = await chamar(s.autenticacao.sessaoAtual())
    const meu = fila.itens.find((p) => p.autor.id === sessao!.usuario.id)
    const deOutro = fila.itens.find((p) => p.autor.id !== sessao!.usuario.id)
    expect(meu).toBeDefined()
    expect(deOutro).toBeDefined()

    // Sem esta recusa, a validacao vira assinatura do proprio trabalho.
    expect((await erroDe(s.planos.aprovar(meu!.planoId))).codigo).toBe('CONFLITO')
    expect((await erroDe(s.planos.devolver(meu!.planoId, 'Ajuste o critério.'))).codigo).toBe('CONFLITO')

    // O plano continua na fila, esperando outra pessoa da coordenacao.
    const depois = await chamar(s.planos.listarAguardandoValidacao({ porPagina: 50 }))
    expect(depois.itens.map((p) => p.planoId)).toContain(meu!.planoId)

    // E a recusa e sobre a autoria, nao sobre validar: no plano de outro autor,
    // a mesma chamada passa da autoria e para na regra da observacao.
    expect((await erroDe(s.planos.devolver(deOutro!.planoId, '  '))).codigo).toBe('VALIDACAO')
  })

  it('devolver plano exige observacao', async () => {
    await entrarComo('COORDENADOR')
    expect((await erroDe(s.planos.devolver('pl-002', ' '))).codigo).toBe('VALIDACAO')
  })

  it('o administrador nao cria professor nem responsavel por esta tela', async () => {
    await entrarComo('COORDENADOR')
    await chamar(s.autenticacao.trocarPerfil('ADMINISTRADOR'))

    // Fosse permitido, a tela de administracao seria a porta dos fundos da
    // regra 1: um professor com acesso que nenhuma familia autorizou.
    for (const perfil of ['PROFESSOR', 'RESPONSAVEL'] as const) {
      const erro = await erroDe(s.usuarios.convidar({
        nome: 'Pessoa de teste', email: `${perfil.toLowerCase()}@clinica.example`, perfis: [perfil],
      }))
      expect(erro.codigo).toBe('VALIDACAO')
      expect(erro.campos.perfis).toBeTruthy()
    }
  })

  it('e-mail repetido nao vira segunda conta', async () => {
    await entrarComo('COORDENADOR')
    await chamar(s.autenticacao.trocarPerfil('ADMINISTRADOR'))
    const { usuario: nova } = await chamar(s.usuarios.convidar({
      nome: 'Tereza Nogueira Pinho', email: 'tereza.pinho@clinica.example', perfis: ['TERAPEUTA'], especialidade: 'Psicologia',
    }))
    expect(nova.ativo).toBe(true)
    expect(nova.ultimoAcessoEm).toBeNull()

    const erro = await erroDe(s.usuarios.convidar({
      nome: 'Outra pessoa', email: 'TEREZA.PINHO@clinica.example', perfis: ['COORDENADOR'],
    }))
    expect(erro.codigo).toBe('CONFLITO')
  })

  it('desativar vale na chamada seguinte, e nao no proximo login', async () => {
    await entrarComo('COORDENADOR')
    await chamar(s.autenticacao.trocarPerfil('ADMINISTRADOR'))
    const { usuario: alvo } = await chamar(s.usuarios.convidar({
      nome: 'Bruno Sales Ferraz', email: 'bruno.ferraz@clinica.example', perfis: ['TERAPEUTA'], especialidade: 'Psicologia',
    }))
    await chamar(s.usuarios.desativar(alvo.id))

    // A pessoa desativada segue com a sessao aberta no navegador dela; e a
    // chamada seguinte que descobre, no mesmo espirito da regra 5.
    const { gravarSessao } = await import('./infra')
    gravarSessao({ usuarioId: alvo.id, perfilAtivo: 'TERAPEUTA' })
    expect((await erroDe(s.pacientes.listar())).codigo).toBe('NAO_AUTENTICADO')
    expect(await chamar(s.autenticacao.sessaoAtual())).toBeNull()
  })

  it('administrador nao desativa a si mesmo', async () => {
    await entrarComo('COORDENADOR')
    await chamar(s.autenticacao.trocarPerfil('ADMINISTRADOR'))
    expect((await erroDe(s.usuarios.desativar('u-prof-3'))).codigo).toBe('CONFLITO')
  })

  it('item 13: o link para nova senha pela administracao nao e do responsavel, e exige motivo', async () => {
    await entrarComo('COORDENADOR')
    await chamar(s.autenticacao.trocarPerfil('ADMINISTRADOR'))
    expect((await erroDe(s.usuarios.linkNovaSenha('u-resp-1', 'Esqueceu a senha.'))).codigo).toBe('ACESSO_NEGADO')
    const semMotivo = await erroDe(s.usuarios.linkNovaSenha('u-prof-1', '   '))
    expect(semMotivo.codigo).toBe('VALIDACAO')
    expect(semMotivo.campos.motivo).toBeTruthy()
    // Quem ja definiu a senha nao recebe mais o link de primeiro acesso.
    expect((await erroDe(s.usuarios.novoLinkDeAcesso('u-prof-1'))).codigo).toBe('CONFLITO')
    expect((await chamar(s.usuarios.linkNovaSenha('u-prof-1', 'Esqueceu a senha.'))).token).toBeTruthy()
    await entrarComo('COORDENADOR')
    expect((await erroDe(s.usuarios.linkNovaSenha('u-prof-1', 'Esqueceu a senha.'))).codigo).toBe('ACESSO_NEGADO')
  })

  it('item 13: a trilha administrativa nao traz registro de paciente, nem pelo texto', async () => {
    // A exportacao recortada por paciente leva o paciente, e sai da trilha administrativa.
    await entrarComo('COORDENADOR')
    await chamar(s.auditoria.exportar({ pacienteId: 'p-001' }))
    expect(await ultimaAuditoria()).toMatchObject({ entidade: 'RegistroAuditoria', pacienteId: 'p-001' })
    expect((await erroDe(s.auditoria.listarAdministrativa())).codigo).toBe('ACESSO_NEGADO')

    await chamar(s.autenticacao.trocarPerfil('ADMINISTRADOR'))
    const itens = []
    for (let pagina = 1; ; pagina++) {
      const p = await chamar(s.auditoria.listarAdministrativa({ pagina }))
      expect(p.porPagina).toBe(20)
      itens.push(...p.itens)
      if (pagina * p.porPagina >= p.total) break
    }
    expect(itens.length).toBeGreaterThan(0)
    for (const item of itens) {
      expect(ENTIDADES_ADMINISTRATIVAS).toContain(item.entidade)
      expect(item).not.toHaveProperty('pacienteId')
      expect(item).not.toHaveProperty('ipOrigem')
    }
    const texto = JSON.stringify(itens)
    for (const paciente of banco.pacientes) expect(texto).not.toContain(paciente.nome)
    expect(texto).not.toMatch(/paciente p-/)
    expect(await ultimaAuditoria()).toMatchObject({ entidade: 'RegistroAuditoria', acao: 'LEITURA_AUTORIZADA', pacienteId: null })
  })

  it('item 13b: perfis e situacao com o valor anterior; a escola da familia sem o nome', async () => {
    await entrarComo('COORDENADOR')
    await chamar(s.autenticacao.trocarPerfil('ADMINISTRADOR'))
    const { usuario: alvo } = await chamar(s.usuarios.convidar({
      nome: 'Iara Moura Lins', email: 'iara.lins@clinica.example', perfis: ['TERAPEUTA'], especialidade: 'Psicologia',
    }))
    await chamar(s.usuarios.alterarPerfis(alvo.id, ['TERAPEUTA', 'COORDENADOR']))
    await chamar(s.usuarios.desativar(alvo.id))
    const daConta = (await chamar(s.auditoria.listarAdministrativa({ acao: 'ALTERACAO' }))).itens.filter((r) => r.idEntidade === alvo.id)
    expect(daConta.map((r) => r.valorAnterior)).toEqual(['{"ativo":true}', '{"perfis":["TERAPEUTA"]}'])

    await entrarComo('RESPONSAVEL')
    const escola = await chamar(s.escolas.cadastrar({ nome: 'Escola Municipal Ficticia do 13b', rede: 'Municipal', municipio: 'Manaus' }))
    const daFamilia = await ultimaAuditoria()
    expect(daFamilia).toMatchObject({ entidade: 'Escola', idEntidade: escola.id, perfil: 'RESPONSAVEL' })
    expect(daFamilia.usuarioNome).toBeTruthy()

    await entrarComo('COORDENADOR')
    await chamar(s.autenticacao.trocarPerfil('ADMINISTRADOR'))
    const itens = (await chamar(s.auditoria.listarAdministrativa())).itens
    expect(itens.find((r) => r.idEntidade === escola.id)).toMatchObject({ usuarioId: null, usuarioNome: null, perfil: 'RESPONSAVEL' })
    const daMae = await chamar(s.auditoria.listarAdministrativa({ usuarioId: daFamilia.usuarioId! }))
    expect(daMae.itens.some((r) => r.idEntidade === escola.id)).toBe(false)
  })

  it('item 13c: perfis com nome de tela, dados no Profissional, e nada sem mudanca', async () => {
    await entrarComo('COORDENADOR')
    await chamar(s.autenticacao.trocarPerfil('ADMINISTRADOR'))
    const { usuario: alvo } = await chamar(s.usuarios.convidar({
      nome: 'Otávio Reis Lima', email: 'otavio.lima@clinica.example', perfis: ['COORDENADOR'],
    }))
    const alteracoes = () => banco.auditoria.filter((r) => r.idEntidade === alvo.id && r.acao === 'ALTERACAO')
    await chamar(s.usuarios.alterarPerfis(alvo.id, ['COORDENADOR', 'TERAPEUTA']))
    expect(alteracoes().map((r) => r.detalhe)).toEqual(['Perfis: Coordenador clínico, Profissional da clínica'])
    await chamar(s.usuarios.alterarPerfis(alvo.id, ['TERAPEUTA', 'COORDENADOR']))
    expect(alteracoes()).toHaveLength(1)

    await entrarComo('TERAPEUTA')
    const eu = (await chamar(s.autenticacao.sessaoAtual()))!.usuario.id
    const dados = await chamar(s.usuarios.meusDadosProfissionais())
    const dosDados = () => banco.auditoria.filter((r) => r.idEntidade === eu && r.acao === 'ALTERACAO')
    const antes = dosDados().length
    await chamar(s.usuarios.atualizarMeusDadosProfissionais({ especialidade: 'Neuropsicologia', registroConselho: dados!.registroConselho }))
    expect(dosDados().slice(antes)).toEqual([expect.objectContaining({ entidade: 'Profissional' })])
    await chamar(s.usuarios.atualizarMeusDadosProfissionais({ especialidade: 'Neuropsicologia', registroConselho: dados!.registroConselho }))
    expect(dosDados()).toHaveLength(antes + 1)
  })

  it('encerrar tira a atividade da familia e guarda o historico', async () => {
    await entrarComo('TERAPEUTA')
    const ativas = await chamar(s.atividades.listarPorPaciente('p-001', { ativa: true, porPagina: 50 }))
    const atividade = ativas.itens[0]
    const execucoesAntes = await chamar(s.atividades.listarExecucoes(atividade.id, { porPagina: 50 }))

    const encerrada = await chamar(s.atividades.encerrar(atividade.id))
    expect(encerrada.ativa).toBe(false)
    expect(await ultimaAuditoria()).toMatchObject({
      acao: 'ALTERACAO', entidade: 'AtividadeCasa', idEntidade: atividade.id,
    })

    // Sai da lista ativa, mas o que a familia registrou nao se apaga.
    const depois = await chamar(s.atividades.listarPorPaciente('p-001', { ativa: true, porPagina: 50 }))
    expect(depois.itens.map((a) => a.id)).not.toContain(atividade.id)
    const execucoesDepois = await chamar(s.atividades.listarExecucoes(atividade.id, { porPagina: 50 }))
    expect(execucoesDepois.total).toBe(execucoesAntes.total)

    // Encerrada, a familia nao registra mais — e encerrar de novo nao faz sentido.
    expect((await erroDe(s.atividades.encerrar(atividade.id))).codigo).toBe('CONFLITO')
    await entrarComo('RESPONSAVEL')
    expect((await erroDe(s.atividades.registrarExecucao(atividade.id, 'SOZINHO'))).codigo).toBe('CONFLITO')
  })

  it('so a clinica encerra a prescricao', async () => {
    await entrarComo('TERAPEUTA')
    const ativas = await chamar(s.atividades.listarPorPaciente('p-001', { ativa: true, porPagina: 50 }))
    const atividade = ativas.itens[0]
    await entrarComo('RESPONSAVEL')
    expect((await erroDe(s.atividades.encerrar(atividade.id))).codigo).toBe('ACESSO_NEGADO')
  })

  it('atividade em casa sem objetivo do plano nao existe', async () => {
    await entrarComo('TERAPEUTA')
    const erro = await erroDe(s.atividades.prescrever({
      pacienteId: 'p-001', objetivoId: 'o-inexistente', titulo: 'Teste', descricao: '', passos: ['a'], dicas: '',
      frequenciaSemanal: 2, urlVideo: null,
    }))
    expect(erro.campos.objetivoId).toBeTruthy()
  })
})

describe('atividades de casa (item 15): as decisoes do Cowork valem sobre o mock', () => {
  const nova = (mudanca: Partial<NovaAtividadeCasa> = {}): NovaAtividadeCasa => ({
    pacienteId: 'p-001', objetivoId: 'o-001', titulo: 'Atividade do item 15', descricao: '', passos: ['Um passo.'],
    dicas: '', frequenciaSemanal: 2, urlVideo: null, ...mudanca,
  })

  it('so objetivo do plano vigente do paciente; e a validacao do compartilhado', async () => {
    naEquipe('p-002')
    await entrarComo('COORDENADOR')
    // pl-002 aguarda validacao; o-006 e do plano vigente de outro paciente.
    expect((await erroDe(s.atividades.prescrever(nova({ pacienteId: 'p-002', objetivoId: 'o-004' })))).campos.objetivoId).toBeTruthy()
    expect((await erroDe(s.atividades.prescrever(nova({ objetivoId: 'o-006' })))).campos.objetivoId).toBeTruthy()
    expect((await erroDe(s.atividades.prescrever(nova({ urlVideo: 'javascript:alert(1)' })))).campos.urlVideo).toBeTruthy()
    expect((await erroDe(s.atividades.prescrever(nova({ passos: Array.from({ length: 11 }, () => 'passo') })))).campos.passos).toBeTruthy()
  })

  it('um registro por dia, e o segundo diz quem ja registrou', async () => {
    await entrarComo('TERAPEUTA')
    const atividade = await chamar(s.atividades.prescrever(nova()))
    await entrarComo('RESPONSAVEL')
    await chamar(s.atividades.registrarExecucao(atividade.id, 'SOZINHO'))
    const repetido = await erroDe(s.atividades.registrarExecucao(atividade.id, 'NAO_QUIS'))
    expect(repetido.codigo).toBe('CONFLITO')
    expect(repetido.message).toMatch(/^Hoje já foi registrado por .+\.$/)
    expect((await chamar(s.atividades.listarExecucoes(atividade.id))).total).toBe(1)
    expect((await erroDe(s.atividades.registrarExecucao(atividade.id, 'SOZINHO', 'x'.repeat(501)))).campos.observacao).toBeTruthy()
  })

  it('encerrada, sai da lista da familia mesmo pedindo as encerradas, e o registro ouve as palavras da tela 16', async () => {
    await entrarComo('TERAPEUTA')
    const atividade = await chamar(s.atividades.prescrever(nova({ titulo: 'Para encerrar' })))
    await chamar(s.atividades.encerrar(atividade.id))
    expect((await chamar(s.atividades.listarPorPaciente('p-001', { ativa: false, porPagina: 50 }))).itens.map((a) => a.id)).toContain(atividade.id)
    await entrarComo('RESPONSAVEL')
    expect((await chamar(s.atividades.listarPorPaciente('p-001', { ativa: false, porPagina: 50 }))).itens.map((a) => a.id)).not.toContain(atividade.id)
    expect((await chamar(s.atividades.obter(atividade.id))).ativa).toBe(false)
    expect((await erroDe(s.atividades.registrarExecucao(atividade.id, 'SOZINHO'))).message).toBe('Esta atividade foi encerrada pela equipe.')
  })

  it('item 15b: para que serve e a redacao acessivel do objetivo, a tecnica nunca; a execucao diz quem registrou', async () => {
    const objetivo = banco.planos.flatMap((p) => p.objetivos).find((o) => o.id === 'o-001')!
    await entrarComo('TERAPEUTA')
    const atividade = await chamar(s.atividades.prescrever(nova({ titulo: 'Para que serve' })))
    expect(atividade.paraQue).toBe(objetivo.descricaoAcessivel)
    await entrarComo('RESPONSAVEL')
    const eu = (await chamar(s.autenticacao.sessaoAtual()))!.usuario
    const lista = await chamar(s.atividades.listarPorPaciente('p-001', { porPagina: 50 }))
    const uma = await chamar(s.atividades.obter(atividade.id))
    expect(uma.paraQue).toBe(objetivo.descricaoAcessivel)
    const registro = await chamar(s.atividades.registrarExecucao(atividade.id, 'COM_AJUDA'))
    expect(registro).toMatchObject({ responsavelId: eu.id, responsavelNome: eu.nome })
    const historico = await chamar(s.atividades.listarExecucoes(atividade.id))
    expect(historico.itens.map((e) => e.responsavelNome)).toEqual([eu.nome])
    for (const resposta of [lista, uma, registro, historico]) {
      expect(JSON.stringify(resposta)).not.toContain(objetivo.descricaoTecnica)
    }
  })
})


describe('painel da coordenacao — conta e aponta', () => {
  it('so o coordenador alcanca, e a tentativa negada fica auditada', async () => {
    for (const perfil of ['TERAPEUTA', 'RESPONSAVEL', 'PROFESSOR'] as const) {
      await entrarComo(perfil)
      expect((await erroDe(s.indicadores.resumo())).codigo).toBe('ACESSO_NEGADO')
      expect((await erroDe(s.indicadores.listarAlertas('PLANO_SEM_REVISAO'))).codigo).toBe('ACESSO_NEGADO')
      expect((await erroDe(s.indicadores.sessoesPorProfissional())).codigo).toBe('ACESSO_NEGADO')
      expect((await erroDe(s.indicadores.ponteEscola())).codigo).toBe('ACESSO_NEGADO')
      expect(await ultimaAuditoria()).toMatchObject({ acao: 'ACESSO_NEGADO', entidade: 'Indicadores' })
    }
  })

  it('nenhum numero sem rotulo de periodo, e a janela e movel', async () => {
    await entrarComo('COORDENADOR')
    const resumo = await chamar(s.indicadores.resumo())
    expect(resumo.temDados).toBe(true)
    for (const indicador of [
      resumo.pacientesEmAcompanhamento, resumo.sessoesUltimos7Dias,
      resumo.objetivosDominadosUltimos30Dias, resumo.planosComRevisaoProximos30Dias,
    ]) {
      expect(indicador.periodo).toMatch(/\d{2}\/\d{2}/)
      expect(indicador.valor).toBeGreaterThanOrEqual(0)
    }
    // Movel: o rotulo traz as duas pontas, nao "esta semana" nem "este mes".
    expect(resumo.sessoesUltimos7Dias.periodo).toMatch(/últimos 7 dias \(\d{2}(\/\d{2})? a \d{2}\/\d{2}\)/)
    expect(resumo.planosComRevisaoProximos30Dias.periodo).toMatch(/próximos 30 dias/)
  })

  it('o alerta aponta e nao descreve: so motivo, paciente, referencia e quantidade', async () => {
    await entrarComo('COORDENADOR')
    const pagina = await chamar(s.indicadores.listarAlertas('PLANO_SEM_REVISAO', { porPagina: 50 }))
    expect(pagina.total).toBeGreaterThan(0)
    for (const alerta of pagina.itens) {
      expect(Object.keys(alerta).sort())
        .toEqual(['motivo', 'paciente', 'quantidade', 'referenciaId', 'unidade'])
      expect(Object.keys(alerta.paciente).sort()).toEqual(['id', 'nome'])
    }
  })

  it('cada grupo vem do mais urgente para o menos', async () => {
    await entrarComo('COORDENADOR')
    // Espera ha mais tempo primeiro; quem nunca teve sessao vem antes de todos.
    for (const motivo of ['PLANO_SEM_REVISAO', 'PACIENTE_SEM_SESSAO', 'OBJETIVO_SEM_AVANCO'] as const) {
      const itens = (await chamar(s.indicadores.listarAlertas(motivo, { porPagina: 50 }))).itens
      const pesos = itens.map((a) => a.quantidade ?? Number.POSITIVE_INFINITY)
      expect(pesos).toEqual([...pesos].sort((x, y) => y - x))
    }
    // Consentimento e o contrario: o que vence antes aparece antes.
    const vencendo = (await chamar(s.indicadores.listarAlertas('CONSENTIMENTO_VENCENDO', { porPagina: 50 }))).itens
    const prazos = vencendo.map((a) => a.quantidade ?? 0)
    expect(prazos).toEqual([...prazos].sort((x, y) => x - y))
    expect(prazos.every((d) => d <= 30)).toBe(true)
  })

  it('os limiares sao os de dominio/regras, nao outros escritos no servico', async () => {
    await entrarComo('COORDENADOR')
    const planos = (await chamar(s.indicadores.listarAlertas('PLANO_SEM_REVISAO', { porPagina: 50 }))).itens
    expect(planos.every((a) => (a.quantidade ?? 0) > 90)).toBe(true)

    const semSessao = (await chamar(s.indicadores.listarAlertas('PACIENTE_SEM_SESSAO', { porPagina: 50 }))).itens
    expect(semSessao.every((a) => a.quantidade === null || a.quantidade > 15)).toBe(true)

    // Oito sessoes sem novo recorde, contadas em sessoes e nao em dias.
    const parados = (await chamar(s.indicadores.listarAlertas('OBJETIVO_SEM_AVANCO', { porPagina: 50 }))).itens
    expect(parados.length).toBeGreaterThan(0)
    for (const a of parados) {
      expect(a.unidade).toBe('sessoes')
      expect(a.quantidade ?? 0).toBeGreaterThanOrEqual(8)
    }
  })

  it('so o plano vigente gera alerta; vinculo encerrado nao conta a escola (item 19)', async () => {
    await entrarComo('COORDENADOR')
    const planos = await chamar(s.indicadores.listarAlertas('PLANO_SEM_REVISAO', { porPagina: 100 }))
    const plano = banco.planos.find((p) => p.id === planos.itens[0].referenciaId)!
    expect(plano.status).toBe('VIGENTE')
    const status = plano.status
    const situacoes = banco.vinculos.map((v) => v.status)
    try {
      plano.status = 'RASCUNHO'
      const depois = await chamar(s.indicadores.listarAlertas('PLANO_SEM_REVISAO', { porPagina: 100 }))
      expect(depois.itens.map((a) => a.referenciaId)).not.toContain(plano.id)

      expect((await chamar(s.indicadores.ponteEscola())).escolasComVinculoAtivo.valor).toBeGreaterThan(0)
      for (const v of banco.vinculos) v.status = 'ENCERRADO'
      expect((await chamar(s.indicadores.ponteEscola())).escolasComVinculoAtivo.valor).toBe(0)
    } finally {
      plano.status = status
      banco.vinculos.forEach((v, i) => { v.status = situacoes[i] })
    }
  })

  it('serie de grafico nao e paginada e traz a clinica inteira', async () => {
    await entrarComo('COORDENADOR')
    const serie = await chamar(s.indicadores.sessoesPorProfissional())
    expect(Object.keys(serie).sort()).toEqual(['itens', 'periodo'])
    // Todo profissional ativo aparece, mesmo com zero; quem saiu da equipe so
    // aparece se conduziu sessao na janela.
    const profissionais = await chamar(s.profissionais.listar({ porPagina: 50 }))
    for (const p of profissionais.itens) {
      expect(serie.itens.some((i) => i.profissional.id === p.id)).toBe(true)
    }
    const ativos = new Set(profissionais.itens.map((p) => p.id))
    for (const i of serie.itens) {
      if (!ativos.has(i.profissional.id)) expect(i.sessoes).toBeGreaterThan(0)
    }
    const sessoes = serie.itens.map((i) => i.sessoes)
    expect(sessoes).toEqual([...sessoes].sort((x, y) => y - x))
  })

  it('a ocorrencia sem leitura fica fora da mediana e aparece ao lado dela', async () => {
    await entrarComo('COORDENADOR')
    const antes = await chamar(s.indicadores.ponteEscola())
    expect(antes.aguardandoLeitura.quantidade).toBeGreaterThan(0)
    expect(antes.aguardandoLeitura.maisAntigaHaDias).not.toBeNull()
    expect(antes.tempoAteLeituraClinica.leituras).toBeGreaterThanOrEqual(3)
    expect(antes.tempoAteLeituraClinica.medianaHoras).not.toBeNull()

    const daEscola = (await chamar(s.ocorrencias.listarPorPaciente('p-001', { origem: 'ESCOLA', porPagina: 100 }))).itens
    const preliminar = daEscola.find((o) => o.leituraClinicaEm === null)!
    await chamar(s.ocorrencias.registrarLeituraClinica(preliminar.id))

    // A que era fila virou medida: as duas populacoes sao a mesma, separadas
    // pela leitura — por isso a mediana sozinha diria menos do que a verdade.
    const depois = await chamar(s.indicadores.ponteEscola())
    expect(depois.aguardandoLeitura.quantidade).toBe(antes.aguardandoLeitura.quantidade - 1)
    expect(depois.tempoAteLeituraClinica.leituras).toBe(antes.tempoAteLeituraClinica.leituras + 1)
  })

  it('o primeiro dia do rotulo entra na conta; o dia anterior, nao — em dias de Manaus', async () => {
    await entrarComo('COORDENADOR')
    // Congela o relogio: a fronteira nao pode andar no meio da verificacao.
    const original = relogio.agora
    const agora = original()
    relogio.agora = () => agora

    // Item 19: zero hora, em Manaus, do primeiro dia que o rotulo mostra — e
    // nao a da maquina que roda o teste.
    const dentro7 = janelaPassada(agora, 7).desde
    const fora7 = new Date(dentro7.getTime() - 1)
    const dentro30 = janelaPassada(agora, 30).desde
    const fora30 = new Date(dentro30.getTime() - 1)

    const sessao = (id: string, inicio: Date): Sessao => ({
      id, pacienteId: 'p-001', profissionalId: 'u-prof-1', numero: 900,
      inicioPrevistoEm: inicio.toISOString(), inicio: inicio.toISOString(),
      fim: inicio.toISOString(), local: 'Sala', situacao: 'ENCERRADA',
      statusSync: 'SINCRONIZADO', evolucao: 'Evolução de teste.', registros: [],
    })
    // A janela da ponte corre do registro da escola (item 19): a ocorrencia
    // escolar e o evento que ela gera na clinica.
    const v1 = banco.vinculos[0]
    const ocorrencia = (id: string, registradaEm: Date) => {
      banco.ocorrenciasEscolares.push({
        id, vinculoId: v1.id, pacienteId: v1.pacienteId, professorId: v1.professorId,
        ocorridoEm: registradaEm.toISOString(), registradaEm: registradaEm.toISOString(), corrigidaEm: null,
        tipo: '—', intensidade: 1, contexto: '—',
      })
      const gerada: OcorrenciaComportamental = {
        id: `oc-${id}`, pacienteId: v1.pacienteId, origem: 'ESCOLA', ocorridaEm: registradaEm.toISOString(),
        antecedente: '—', comportamento: '—', consequencia: '—', intensidade: 1,
        leituraClinicaEm: registradaEm.toISOString(), sessaoId: null, ocorrenciaEscolarId: id,
      }
      banco.ocorrenciasComportamentais.push(gerada)
    }

    try {
      const antes = await chamar(s.indicadores.resumo())
      const ponteAntes = await chamar(s.indicadores.ponteEscola())

      // O rotulo promete as duas pontas; o filtro tem de cumprir a primeira.
      const diaDe = (d: Date) => diaCivilEm(d).slice(8, 10)
      expect(antes.sessoesUltimos7Dias.periodo).toContain(`(${diaDe(dentro7)}`)
      expect(ponteAntes.ocorrenciasUltimos30Dias.periodo).toContain(`(${diaDe(dentro30)}`)

      banco.sessoes.push(sessao('s-fronteira-dentro', dentro7))
      ocorrencia('oe-fronteira-dentro', dentro30)
      const comDentro = await chamar(s.indicadores.resumo())
      const ponteComDentro = await chamar(s.indicadores.ponteEscola())
      expect(comDentro.sessoesUltimos7Dias.valor).toBe(antes.sessoesUltimos7Dias.valor + 1)
      expect(ponteComDentro.ocorrenciasUltimos30Dias.valor)
        .toBe(ponteAntes.ocorrenciasUltimos30Dias.valor + 1)

      // Um milissegundo antes da zero hora daquele dia ja e outro periodo.
      banco.sessoes.push(sessao('s-fronteira-fora', fora7))
      ocorrencia('oe-fronteira-fora', fora30)
      const comFora = await chamar(s.indicadores.resumo())
      const ponteComFora = await chamar(s.indicadores.ponteEscola())
      expect(comFora.sessoesUltimos7Dias.valor).toBe(comDentro.sessoesUltimos7Dias.valor)
      expect(ponteComFora.ocorrenciasUltimos30Dias.valor)
        .toBe(ponteComDentro.ocorrenciasUltimos30Dias.valor)
    } finally {
      relogio.agora = original
      banco.sessoes = banco.sessoes.filter((x) => !x.id.startsWith('s-fronteira'))
      banco.ocorrenciasComportamentais = banco.ocorrenciasComportamentais
        .filter((x) => !x.id.startsWith('oc-oe-fronteira'))
      banco.ocorrenciasEscolares = banco.ocorrenciasEscolares.filter((x) => !x.id.startsWith('oe-fronteira'))
    }
  })

  it('com menos de tres leituras no periodo, a mediana e nula', async () => {
    await entrarComo('COORDENADOR')
    const ponte = await chamar(s.indicadores.ponteEscola())
    if (ponte.tempoAteLeituraClinica.leituras < 3) {
      expect(ponte.tempoAteLeituraClinica.medianaHoras).toBeNull()
    } else {
      expect(ponte.tempoAteLeituraClinica.medianaHoras).toBeGreaterThan(0)
    }
    expect(ponte.escolasComVinculoAtivo.periodo).toMatch(/\d{2}\/\d{2}/)
  })
})


describe('relatorio de evolucao — documento clinico (UC09)', () => {
  // Item 18: o fim do periodo nao passa de hoje, no dia de Manaus.
  const pedido = {
    periodoInicio: '2026-01-01',
    periodoFim: diaCivilEm(new Date()),
    objetivoIds: ['o-001', 'o-002'],
    destinatario: 'PROFISSIONAIS' as const,
    consideracoes: 'Avanço consistente na comunicação funcional; a regulação sensorial segue exigindo apoio.',
  }

  it('a escola nunca alcanca o relatorio, e a tentativa fica auditada', async () => {
    await entrarComo('PROFESSOR')
    expect((await erroDe(s.relatorios.previsualizar('p-001', pedido))).codigo).toBe('ACESSO_NEGADO')
    expect((await erroDe(s.relatorios.emitir('p-001', pedido))).codigo).toBe('ACESSO_NEGADO')
    expect((await erroDe(s.relatorios.listarPorPaciente('p-001'))).codigo).toBe('ACESSO_NEGADO')
    expect(await ultimaAuditoria()).toMatchObject({
      acao: 'ACESSO_NEGADO', entidade: 'RelatorioEvolucao', pacienteId: 'p-001',
    })

    // A familia tambem nao: o relatorio e emitido PARA ela, nao POR ela.
    await entrarComo('RESPONSAVEL')
    expect((await erroDe(s.relatorios.emitir('p-001', pedido))).codigo).toBe('ACESSO_NEGADO')
  })

  it('sem consideracoes nao ha relatorio, e a previa nao as exige', async () => {
    await entrarComo('TERAPEUTA')
    // A previa monta o documento mesmo sem elas: e rascunho, nao emissao.
    const previa = await chamar(s.relatorios.previsualizar('p-001', { ...pedido, consideracoes: '' }))
    expect(previa.objetivos).toHaveLength(2)

    const erro = await erroDe(s.relatorios.emitir('p-001', { ...pedido, consideracoes: '   ' }))
    expect(erro.codigo).toBe('VALIDACAO')
    expect(erro.campos.consideracoes).toBe(
      'O relatório é a sua leitura clínica, não só os números. Escreva as suas considerações — elas não são geradas pelo sistema.',
    )
  })

  it('o destinatario decide qual das duas redacoes vai no documento', async () => {
    await entrarComo('TERAPEUTA')
    const plano = await chamar(s.planos.obterPorPaciente('p-001'))
    const objetivo = plano.objetivos.find((o) => o.id === 'o-001')!

    const paraEquipe = await chamar(s.relatorios.previsualizar('p-001', { ...pedido, objetivoIds: ['o-001'] }))
    const paraFamilia = await chamar(s.relatorios.previsualizar('p-001', {
      ...pedido, objetivoIds: ['o-001'], destinatario: 'FAMILIA',
    }))

    expect(paraEquipe.objetivos[0].redacao).toBe(objetivo.descricaoTecnica)
    expect(paraFamilia.objetivos[0].redacao).toBe(objetivo.descricaoAcessivel)
    expect(paraEquipe.objetivos[0].redacao).not.toBe(paraFamilia.objetivos[0].redacao)
  })

  it('emitir grava o conteudo com hash do proprio conteudo, e audita', async () => {
    await entrarComo('TERAPEUTA')
    const relatorio = await chamar(s.relatorios.emitir('p-001', pedido))

    expect(relatorio.autorNome).toBeTruthy()
    expect(relatorio.autorRegistro).toBeTruthy()
    // O hash e do conteudo emitido, nao um valor com cara de hash.
    expect(relatorio.hashConteudo).toBe(await resumoSha256(relatorio.conteudoEmitido))
    expect(await ultimaAuditoria()).toMatchObject({
      acao: 'CRIACAO', entidade: 'RelatorioEvolucao', idEntidade: relatorio.id, pacienteId: 'p-001',
    })

    // Abrir o emitido e leitura de dado do paciente: fica auditado (regra 6).
    await entrarComo('TERAPEUTA')
    const aberto = await chamar(s.relatorios.obter(relatorio.id))
    expect(aberto.hashConteudo).toBe(relatorio.hashConteudo)
    expect(await ultimaAuditoria()).toMatchObject({
      acao: 'LEITURA_AUTORIZADA', entidade: 'RelatorioEvolucao', idEntidade: relatorio.id,
      pacienteId: 'p-001',
    })

    const lista = await chamar(s.relatorios.listarPorPaciente('p-001', { porPagina: 50 }))
    expect(lista.itens.map((r) => r.id)).toContain(relatorio.id)
  })

  it('o emitido nao se regenera: mudar o dado depois nao muda o documento', async () => {
    await entrarComo('TERAPEUTA')
    const relatorio = await chamar(s.relatorios.emitir('p-001', { ...pedido, objetivoIds: ['o-001'] }))
    const redacaoNaEmissao = relatorio.conteudoEmitido.objetivos[0].redacao

    // Mexe no banco direto porque e exatamente isto que o campo existe para
    // resistir: o dado de origem mudando depois que a copia ja saiu.
    const objetivo = banco.planos
      .flatMap((p) => p.objetivos)
      .find((o) => o.id === 'o-001')!
    const original = objetivo.descricaoTecnica
    objetivo.descricaoTecnica = 'Redacao trocada depois da emissao.'
    try {
      const aberto = await chamar(s.relatorios.obter(relatorio.id))
      expect(aberto.conteudoEmitido.objetivos[0].redacao).toBe(redacaoNaEmissao)
      expect(await resumoSha256(aberto.conteudoEmitido)).toBe(aberto.hashConteudo)

      // Gerar de novo hoje produziria outro documento — que e o motivo de o
      // relatorio ser classe, e nao uma consulta.
      const agora = await chamar(s.relatorios.previsualizar('p-001', { ...pedido, objetivoIds: ['o-001'] }))
      expect(agora.objetivos[0].redacao).not.toBe(redacaoNaEmissao)
    } finally {
      objetivo.descricaoTecnica = original
    }
  })

  it('o mesmo relatorio muda de lingua com o destinatario', async () => {
    await entrarComo('TERAPEUTA')
    const paraEquipe = await chamar(s.relatorios.emitir('p-001', { ...pedido, objetivoIds: ['o-001'] }))
    const paraFamilia = await chamar(s.relatorios.emitir('p-001', {
      ...pedido, objetivoIds: ['o-001'], destinatario: 'FAMILIA',
    }))

    const daEquipe = paraEquipe.conteudoEmitido.objetivos[0]
    const daFamilia = paraFamilia.conteudoEmitido.objetivos[0]
    expect(daFamilia.redacao).not.toBe(daEquipe.redacao)
    expect(daFamilia.criterioTexto).not.toBe(daEquipe.criterioTexto)
    expect(daFamilia.periodoTexto).not.toBe(daEquipe.periodoTexto)

    // O documento da familia nao carrega percentual em lugar nenhum — nem
    // impresso, nem guardado: o que o hash cobre e o que ela recebeu.
    expect(JSON.stringify(paraFamilia.conteudoEmitido)).not.toContain('%')
    expect(JSON.stringify(paraEquipe.conteudoEmitido)).toContain('%')

    // E cada um continua conferindo contra o proprio conteudo.
    expect(paraFamilia.hashConteudo).toBe(await resumoSha256(paraFamilia.conteudoEmitido))
    expect(paraEquipe.hashConteudo).not.toBe(paraFamilia.hashConteudo)
  })

  it('sem registro no conselho nao se emite, e completar o perfil destrava', async () => {
    await entrarComo('TERAPEUTA')
    const sessao = await chamar(s.autenticacao.sessaoAtual())
    const autor = banco.profissionais.find((p) => p.id === sessao!.usuario.id)!
    const originais = { especialidade: autor.especialidade, registroConselho: autor.registroConselho }

    try {
      // Conta criada pela tela 14 sem o registro: a string vazia passava pelo
      // ?? e o documento saia sem a identificacao de quem assina.
      autor.registroConselho = ''
      const erro = await erroDe(s.relatorios.emitir('p-001', pedido))
      expect(erro.codigo).toBe('CONFLITO')
      expect(erro.message).toContain('registro no conselho')

      // Quem completa e o proprio dono, e a alteracao fica na auditoria.
      const atualizado = await chamar(s.usuarios.atualizarMeusDadosProfissionais({
        especialidade: 'Fonoaudiologia', registroConselho: 'CRFa 4321-FICT',
      }))
      expect(atualizado.registroConselho).toBe('CRFa 4321-FICT')
      expect(await ultimaAuditoria()).toMatchObject({
        // Item 13c: a especialidade e o registro sao do Profissional.
        acao: 'ALTERACAO', entidade: 'Profissional', idEntidade: autor.id,
      })

      const relatorio = await chamar(s.relatorios.emitir('p-001', pedido))
      expect(relatorio.autorRegistro).toBe('CRFa 4321-FICT')
      expect(relatorio.conteudoEmitido.objetivos.length).toBeGreaterThan(0)
    } finally {
      Object.assign(autor, originais)
    }
  })

  it('objetivo de outro plano nao entra no relatorio', async () => {
    await entrarComo('COORDENADOR')
    const erro = await erroDe(s.relatorios.emitir('p-001', { ...pedido, objetivoIds: ['o-007'] }))
    expect(erro.codigo).toBe('VALIDACAO')
  })

  it('periodo invertido e recusado no campo do periodo', async () => {
    await entrarComo('TERAPEUTA')
    const erro = await erroDe(s.relatorios.emitir('p-001', {
      ...pedido, periodoInicio: '2026-09-30', periodoFim: '2026-09-01',
    }))
    expect(erro.campos.periodo).toBeTruthy()
  })
})

describe('item 27: o alcance por profissional vale sobre o mock', () => {
  // p-007 e da equipe da u-prof-2 so: nem a Ana (u-prof-1) nem a coordenadora (u-prof-3) estao nela.
  const FORA = 'p-007'

  it('o profissional da clinica de fora: nem a lista, nem a ficha; a negativa fica na trilha com o paciente', async () => {
    await entrarComo('TERAPEUTA')
    expect((await chamar(s.pacientes.listar({ porPagina: 100 }))).itens.map((p) => p.id)).not.toContain(FORA)
    const erro = await erroDe(s.pacientes.obter(FORA))
    expect(erro.codigo).toBe('ACESSO_NEGADO')
    expect(erro.motivo).toBeUndefined()
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'ACESSO_NEGADO', pacienteId: FORA, usuarioId: 'u-prof-1' })
  })

  it('a coordenacao de fora ve o paciente na lista, marcado, mas a ficha pede supervisao; escrever, nunca', async () => {
    await entrarComo('COORDENADOR')
    const lista = await chamar(s.pacientes.listar({ porPagina: 100 }))
    expect(lista.itens.find((p) => p.id === FORA)).toMatchObject({ daMinhaEquipe: false })
    expect(lista.itens.find((p) => p.id === 'p-001')).toMatchObject({ daMinhaEquipe: true })
    for (const leitura of [() => s.pacientes.obter(FORA), () => s.sessoes.listarPorPaciente(FORA),
      () => s.ocorrencias.listarPorPaciente(FORA), () => s.pacientes.obterTrilhaAutonomia(FORA)]) {
      const erro = await erroDe(leitura())
      expect(erro.codigo).toBe('ACESSO_NEGADO')
      expect(erro.motivo).toBe('SUPERVISAO_NECESSARIA')
      expect(erro.message).toBe('Este paciente não é da sua equipe.')
    }
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'ACESSO_NEGADO', pacienteId: FORA, usuarioId: 'u-prof-3', detalhe: 'Fora da equipe, sem supervisão vigente.' })
    const escrita = await erroDe(s.sessoes.agendar(FORA, { inicioPrevistoEm: new Date(Date.now() + 86_400_000).toISOString(), local: 'Sala' }))
    expect(escrita.codigo).toBe('ACESSO_NEGADO')
    expect(escrita.message).toBe('Escrever exige estar na equipe do paciente.')
  })

  it('tela 12: a coordenacao de fora le e decide o plano que aguarda validacao, sem motivo; decidido, a leitura pede supervisao', async () => {
    const plano = banco.planos.find((p) => p.pacienteId === FORA)!
    Object.assign(plano, { status: 'AGUARDANDO_VALIDACAO', autorId: 'u-prof-2' })
    await entrarComo('COORDENADOR')
    expect((await chamar(s.planos.obterPorPaciente(FORA))).status).toBe('AGUARDANDO_VALIDACAO')
    expect((await chamar(s.planos.aprovar(plano.id))).status).toBe('VIGENTE')
    expect((await erroDe(s.planos.obterPorPaciente(FORA))).motivo).toBe('SUPERVISAO_NECESSARIA')
  })

  it('supervisao: o motivo, a linha da trilha, 8 horas, so leitura, e a equipe ve na ficha', async () => {
    await entrarComo('TERAPEUTA')
    expect((await erroDe(s.pacientes.pedirSupervisao(FORA, 'Motivo suficiente para o teste.'))).codigo).toBe('ACESSO_NEGADO')
    await entrarComo('COORDENADOR')
    expect((await erroDe(s.pacientes.pedirSupervisao(FORA, 'Curto.'))).campos.motivo).toBeTruthy()
    expect((await erroDe(s.pacientes.pedirSupervisao('p-001', 'Motivo suficiente para o teste.'))).codigo).toBe('CONFLITO')
    expect((await erroDe(s.pacientes.obterAlcance(FORA))).motivo).toBe('SUPERVISAO_NECESSARIA')

    const original = relogio.agora
    const agora = new Date()
    relogio.agora = () => agora
    try {
      const concedida = await chamar(s.pacientes.pedirSupervisao(FORA, '  Pedido da família na reunião.  '))
      expect(concedida).toMatchObject({ via: 'SUPERVISAO', motivo: 'Pedido da família na reunião.' })
      expect(await ultimaAuditoria()).toMatchObject({ acao: 'CONCESSAO_ACESSO', entidade: 'Supervisao', pacienteId: FORA, usuarioId: 'u-prof-3' })
      const ficha = await chamar(s.pacientes.obter(FORA))
      expect(ficha.acessosDeSupervisao).toBeNull()
      expect(await ultimaAuditoria()).toMatchObject({ acao: 'LEITURA_AUTORIZADA', detalhe: 'Ficha do paciente. (supervisão)' })
      expect((await chamar(s.pacientes.obterAlcance(FORA))).via).toBe('SUPERVISAO')
      expect((await erroDe(s.sessoes.agendar(FORA, { inicioPrevistoEm: new Date(agora.getTime() + 86_400_000).toISOString(), local: 'Sala' }))).message)
        .toBe('Durante a supervisão, só leitura. Escrever exige estar na equipe do paciente.')

      relogio.agora = () => new Date(agora.getTime() + 8 * 3_600_000 + 1_000)
      expect((await erroDe(s.pacientes.obter(FORA))).motivo).toBe('SUPERVISAO_NECESSARIA')

      // A equipe do paciente ve o acesso na ficha: aqui, a Ana (u-prof-1), posta na equipe.
      naEquipe(FORA, 'u-prof-1')
      await entrarComo('TERAPEUTA')
      expect((await chamar(s.pacientes.obter(FORA))).acessosDeSupervisao).toEqual([
        expect.objectContaining({ coordenador: { id: 'u-prof-3', nome: 'Juliana Prado Maciel' }, motivo: 'Pedido da família na reunião.' }),
      ])
    } finally {
      relogio.agora = original
      const paciente = banco.pacientes.find((p) => p.id === FORA)!
      paciente.equipeIds = paciente.equipeIds.filter((id) => id !== 'u-prof-1')
    }
  })

  it('equipe: so a coordenacao inclui e retira; nunca a si mesma; o responsavel pelo caso nao sai; quem sai perde o acesso', async () => {
    await entrarComo('TERAPEUTA')
    expect((await erroDe(s.pacientes.listarEquipe(FORA))).codigo).toBe('ACESSO_NEGADO')
    expect((await erroDe(s.pacientes.incluirNaEquipe(FORA, 'u-prof-1'))).codigo).toBe('ACESSO_NEGADO')
    await entrarComo('COORDENADOR')
    const antes = await chamar(s.pacientes.listarEquipe(FORA))
    expect(antes).toEqual([expect.objectContaining({ id: 'u-prof-2', responsavelPeloCaso: true })])
    expect((await erroDe(s.pacientes.incluirNaEquipe(FORA, 'u-prof-3'))).codigo).toBe('CONFLITO')
    expect((await erroDe(s.pacientes.incluirNaEquipe(FORA, 'u-resp-1'))).campos.profissionalId).toBeTruthy()
    expect((await erroDe(s.pacientes.retirarDaEquipe(FORA, 'u-prof-2'))).message).toBe('O responsável pelo caso não sai da equipe.')

    expect((await chamar(s.pacientes.incluirNaEquipe(FORA, 'u-prof-1'))).map((m) => m.id)).toContain('u-prof-1')
    expect(await ultimaAuditoria()).toMatchObject({ acao: 'ALTERACAO', entidade: 'EquipePaciente', pacienteId: FORA, valorAnterior: expect.stringContaining('u-prof-2') })
    await entrarComo('TERAPEUTA')
    expect((await chamar(s.pacientes.obter(FORA))).id).toBe(FORA)
    await entrarComo('COORDENADOR')
    await chamar(s.pacientes.retirarDaEquipe(FORA, 'u-prof-1'))
    await entrarComo('TERAPEUTA')
    expect((await erroDe(s.pacientes.obter(FORA))).codigo).toBe('ACESSO_NEGADO')
  })

  it('a conta com mais de um perfil entra no de menor alcance: a coordenadora da demonstracao entra como profissional da clinica', async () => {
    const sessao = await chamar(s.autenticacao.entrar('juliana.maciel@clinica.example', SENHA_DEMONSTRACAO))
    expect(sessao.perfilAtivo).toBe('TERAPEUTA')
  })
})
