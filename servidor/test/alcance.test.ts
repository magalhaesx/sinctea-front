import 'reflect-metadata'
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest'
import { RequestMethod } from '@nestjs/common'
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js'
import { ModulesContainer } from '@nestjs/core'
import { CHAVE_PERFIS } from '../src/acesso/metadados.js'
import type { PrismaClient } from '../src/gerado/client.js'
import { semear } from '../prisma/semente.js'
import { clienteDe, criarBancoMigrado } from './apoio/banco.js'
import { SENHA_DE_TESTE, criarUsuario, subirApi, type Api } from './apoio/api.js'

/**
 * Item 27, passo 1: a matriz de alcance. Percorre TODAS as rotas registradas
 * nos controladores — as de hoje e as que entrarem depois — com quem esta
 * fora da equipe de um paciente, num banco semeado so para este arquivo.
 *
 * Nenhuma resposta de sucesso pode trazer nada daquele paciente: nem o id,
 * nem o nome, nem o id de um plano, objetivo, sessao, relatorio, atividade,
 * ocorrencia, cartao ou consentimento dele. Toda recusa (403) deixa na trilha
 * uma linha ACESSO_NEGADO de quem pediu, e, nas rotas da clinica, com o
 * paciente. Na rota da clinica que chega ao paciente pelo endereco, pelo
 * corpo ou por um registro dele, a resposta e 403: o alcance e conferido
 * antes de qualquer outra coisa.
 *
 * Dois de fora: quem nunca foi da equipe, e quem saiu dela com um agendamento
 * de hoje com o paciente — o caso em que a agenda, que lista as sessoes de
 * quem pede, poderia mostrar o paciente.
 *
 * A coordenacao fora da equipe, sem supervisao, passa pelo mesmo percurso.
 * Continuam abertas a ela, sem motivo, so as rotas da funcao dela, que nao
 * abrem prontuario: a lista de pacientes (tela 4), os indicadores (tela 11),
 * a fila de validacao (tela 12) e a trilha de auditoria (tela 13). Toda
 * leitura que chega ao paciente responde 403 com o motivo
 * SUPERVISAO_NECESSARIA, para a tela pedir o motivo do acesso.
 *
 * As rotas de autenticacao ficam de fora: nenhuma devolve dado de paciente, e
 * "sair" ou "trocar de perfil" encerrariam a sessao do proprio percurso.
 */

const SENHA = 'senha-da-semente-do-alcance'

interface Rota { controlador: string; metodo: string; verbo: string; caminho: string; perfis: string[] | null }

let prisma: PrismaClient
let api: Api
let apagar: () => Promise<void>
const rotas: Rota[] = []

/** O paciente-alvo e tudo o que e dele. */
const alvo = {
  paciente: '', nome: '', responsavel: '', responsavelPeloCaso: '', plano: '', objetivo: '', cartao: '', sessao: '', relatorio: '',
  atividade: '', ocorrencia: '', ocorrenciaEscolar: '', consentimento: '',
}
let marcadores: string[] = []
const quem: Record<string, { id: string; cookie: string }> = {}

const VERBOS: Record<number, string> = {
  [RequestMethod.GET]: 'GET', [RequestMethod.POST]: 'POST', [RequestMethod.PUT]: 'PUT',
  [RequestMethod.DELETE]: 'DELETE', [RequestMethod.PATCH]: 'PATCH',
}

function percorrerRotas(): Rota[] {
  const achadas: Rota[] = []
  for (const modulo of api.aplicacao.get(ModulesContainer).values()) {
    for (const { metatype } of modulo.controllers.values()) {
      if (!metatype || typeof metatype !== 'function') continue
      const base = String(Reflect.getMetadata(PATH_METADATA, metatype) ?? '')
      const prototipo = metatype.prototype as Record<string, unknown>
      for (const nome of Object.getOwnPropertyNames(prototipo)) {
        const metodo = prototipo[nome]
        if (nome === 'constructor' || typeof metodo !== 'function') continue
        const caminho = Reflect.getMetadata(PATH_METADATA, metodo) as string | undefined
        if (caminho === undefined) continue
        const verbo = VERBOS[Reflect.getMetadata(METHOD_METADATA, metodo) as number]
        const perfis = (Reflect.getMetadata(CHAVE_PERFIS, metodo) ?? Reflect.getMetadata(CHAVE_PERFIS, metatype) ?? null) as string[] | null
        const completo = '/' + [base, caminho].map((p) => p.replace(/^\/|\/$/g, '')).filter(Boolean).join('/')
        achadas.push({ controlador: metatype.name, metodo: nome, verbo, caminho: completo, perfis })
      }
    }
  }
  return achadas
}

/** O valor de cada parametro, pelo segmento que vem antes dele. Parametro sem dono faz o teste falhar. */
function preencher(caminho: string): string {
  const partes = caminho.split('/')
  return partes.map((parte, i) => {
    if (!parte.startsWith(':')) return parte
    const antes = partes.slice(0, i).join('/')
    if (antes.endsWith('/escola/ocorrencias')) return alvo.ocorrenciaEscolar
    const dono: Record<string, string> = {
      pacientes: alvo.paciente, filhos: alvo.paciente, alunos: alvo.paciente, responsaveis: alvo.responsavel,
      usuarios: alvo.responsavel, planos: alvo.plano, objetivos: alvo.objetivo, cartoes: alvo.cartao,
      sessoes: alvo.sessao, relatorios: alvo.relatorio, atividades: alvo.atividade, ocorrencias: alvo.ocorrencia,
      consentimentos: alvo.consentimento, convites: 'convite-que-nao-existe', alertas: 'PLANO_SEM_REVISAO',
      // O responsavel pelo caso: retira-lo e recusado, e a matriz nao muda a equipe.
      equipe: alvo.responsavelPeloCaso,
    }
    const valor = dono[partes[i - 1]]
    if (valor === undefined) throw new Error(`Parâmetro sem dono na matriz: ${caminho}`)
    return valor
  }).join('/')
}

/** A rota chega a um paciente: pelo endereco, ou pelo corpo (iniciar sessao, prescrever atividade, conceder). */
function chegaAoPaciente(rota: Rota): boolean {
  return /:[a-zA-Z]+/.test(rota.caminho) && !/convites|alertas|usuarios/.test(rota.caminho) ||
    (['/sessoes', '/atividades', '/consentimentos'].includes(rota.caminho) && rota.verbo === 'POST')
}

const CORPO = {
  // O motivo e curto de proposito: o link de nova senha o recusa so depois do
  // alcance, e o pedido de supervisao da coordenacao o recusa sem conceder.
  pacienteId: '', sessaoAgendadaId: '', objetivoId: '', motivo: 'Curto.',
  observacao: 'Observação da matriz.', evolucao: 'Evolução da matriz.', resultado: 'ACERTO',
}

beforeAll(async () => {
  const banco = await criarBancoMigrado(inject('urlAdministrativa'), 'sinctea_alcance')
  apagar = banco.apagar
  prisma = clienteDe(banco.url)
  await semear(prisma, { senha: SENHA })

  // O paciente com mais coisa dele: relatorio, atividade, relato da escola e cartao.
  const relatorios = await prisma.relatorioEvolucao.findMany({ select: { pacienteId: true } })
  const comTudo = await prisma.paciente.findFirstOrThrow({
    where: {
      id: { in: relatorios.map((r) => r.pacienteId) },
      atividades: { some: {} }, ocorrencias: { some: { origem: 'ESCOLA' } }, consentimentos: { some: {} },
      planos: { some: { objetivos: { some: { cartoes: { some: {} } } } } },
    },
    include: {
      vinculosFamiliares: true, consentimentos: true, atividades: true, relatorios: true,
      sessoes: { where: { situacao: 'ENCERRADA' } },
      ocorrencias: { where: { origem: 'ESCOLA' }, include: { ocorrenciaEscolar: true } },
      planos: { include: { objetivos: { include: { cartoes: true } } } },
    },
  })
  const objetivo = comTudo.planos.flatMap((p) => p.objetivos).find((o) => o.cartoes.length > 0)!
  Object.assign(alvo, {
    paciente: comTudo.id, nome: comTudo.nome, responsavel: comTudo.vinculosFamiliares[0].responsavelId,
    responsavelPeloCaso: comTudo.profissionalResponsavelId,
    plano: objetivo.planoId, objetivo: objetivo.id, cartao: objetivo.cartoes[0].id, sessao: comTudo.sessoes[0].id,
    relatorio: comTudo.relatorios[0].id, atividade: comTudo.atividades[0].id, ocorrencia: comTudo.ocorrencias[0].id,
    ocorrenciaEscolar: comTudo.ocorrencias[0].ocorrenciaEscolar!.id, consentimento: comTudo.consentimentos[0].id,
  })
  marcadores = [
    comTudo.id, comTudo.nome,
    ...comTudo.planos.flatMap((p) => [p.id, ...p.objetivos.flatMap((o) => [o.id, ...o.cartoes.map((c) => c.id)])]),
    ...(await prisma.sessao.findMany({ where: { pacienteId: comTudo.id }, select: { id: true } })).map((s) => s.id),
    ...comTudo.relatorios.map((r) => r.id), ...comTudo.atividades.map((a) => a.id),
    ...(await prisma.ocorrenciaComportamental.findMany({ where: { pacienteId: comTudo.id }, select: { id: true } })).map((o) => o.id),
    ...comTudo.consentimentos.map((c) => c.id),
  ]
  Object.assign(CORPO, { pacienteId: alvo.paciente, objetivoId: alvo.objetivo })

  api = await subirApi(banco.url)
  rotas.push(...percorrerRotas())

  // Quem nunca foi da equipe.
  const fora = await criarUsuario(prisma, { email: 'fora.da.equipe@clinica.example', nome: 'Fora da Equipe', perfis: ['TERAPEUTA'] })
  // Quem saiu da equipe com um agendamento de hoje com o paciente.
  const saiu = await criarUsuario(prisma, { email: 'saiu.da.equipe@clinica.example', nome: 'Saiu da Equipe', perfis: ['TERAPEUTA'] })
  await prisma.equipePaciente.create({ data: { pacienteId: alvo.paciente, profissionalId: saiu } })
  const agendada = await prisma.sessao.create({ data: {
    pacienteId: alvo.paciente, profissionalId: saiu, numero: null, inicioPrevistoEm: new Date(), inicio: null, fim: null,
    local: 'Clínica', situacao: 'AGENDADA', statusSync: 'SINCRONIZADO',
  } })
  marcadores.push(agendada.id)
  await prisma.equipePaciente.delete({ where: { pacienteId_profissionalId: { pacienteId: alvo.paciente, profissionalId: saiu } } })
  CORPO.sessaoAgendadaId = agendada.id

  const coord = await criarUsuario(prisma, { email: 'coord.fora@clinica.example', nome: 'Coordenação de Fora', perfis: ['COORDENADOR'] })
  quem.coord = { id: coord, cookie: await api.entrar('coord.fora@clinica.example', SENHA_DE_TESTE) }
  quem.fora = { id: fora, cookie: await api.entrar('fora.da.equipe@clinica.example', SENHA_DE_TESTE) }
  quem.saiu = { id: saiu, cookie: await api.entrar('saiu.da.equipe@clinica.example', SENHA_DE_TESTE) }
}, 120_000)

afterAll(async () => {
  await api?.fechar()
  await prisma?.$disconnect()
  await apagar?.()
})

interface Achado { rota: string; status: number; problema: string }

/** As rotas da funcao da coordenacao, que mostram o paciente sem abrir o prontuario (item 27). */
const DA_COORDENACAO = [
  'GET /pacientes', 'GET /planos/aguardando-validacao', 'GET /auditoria', 'GET /auditoria/pessoas', 'GET /auditoria/exportacao',
  'GET /indicadores/resumo', 'GET /indicadores/alertas/:motivo', 'GET /indicadores/sessoes-por-profissional', 'GET /indicadores/ponte-escola',
]

/**
 * A equipe do paciente, gerida pela coordenacao sem supervisao (item 27): so
 * nomes e especialidades, e nada do paciente sai. Nao precisa ser 403 para ela.
 */
const EQUIPE_DA_COORDENACAO = ['GET /pacientes/:id/equipe', 'POST /pacientes/:id/equipe', 'DELETE /pacientes/:id/equipe/:profissionalId']

/** A leitura que chega ao paciente: a coordenacao de fora ouve SUPERVISAO_NECESSARIA. */
const ehLeitura = (rota: Rota) => rota.verbo === 'GET' || rota.caminho.endsWith('/relatorios/previa')

let recusadas = 0

/** Pede cada rota como `pessoa` e devolve o que achou de errado. */
async function percorrer(pessoa: { id: string; cookie: string }, perfil: string): Promise<Achado[]> {
  const achados: Achado[] = []
  recusadas = 0
  for (const rota of rotas) {
    if (rota.controlador === 'ControladorAutenticacao') continue
    const endereco = preencher(rota.caminho)
    const negativasAntes = await prisma.registroAuditoria.count({ where: { usuarioId: pessoa.id, acao: 'ACESSO_NEGADO' } })
    const r = await api.pedir(rota.verbo, endereco, {
      cookie: pessoa.cookie, corpo: rota.verbo === 'GET' || rota.verbo === 'DELETE' ? undefined : CORPO,
    })
    const nome = `${rota.verbo} ${rota.caminho}`
    const texto = JSON.stringify(r.corpo ?? '')
    if (nome === 'POST /pacientes/:id/supervisao' && perfil === 'COORDENADOR') {
      // A concessao abriria as rotas seguintes: o pedido de supervisao tem
      // teste proprio (supervisao.test.ts). Aqui so se confere que, sem ela,
      // nada foi lido antes.
      if (r.status < 300) achados.push({ rota: nome, status: r.status, problema: 'a matriz nao deveria conceder supervisao' })
      continue
    }
    if (perfil === 'COORDENADOR' && DA_COORDENACAO.includes(nome)) {
      if (r.status !== 200) achados.push({ rota: nome, status: r.status, problema: 'a funcao da coordenacao foi recusada' })
      continue
    }
    if (r.status < 300) {
      const vazou = marcadores.filter((m) => texto.includes(m))
      if (vazou.length > 0) achados.push({ rota: nome, status: r.status, problema: `devolveu ${vazou.length} marca(s) do paciente` })
    }
    const novas = await prisma.registroAuditoria.findMany({
      where: { usuarioId: pessoa.id, acao: 'ACESSO_NEGADO' }, orderBy: { ocorridoEm: 'desc' }, take: 1,
    })
    const negativasDepois = await prisma.registroAuditoria.count({ where: { usuarioId: pessoa.id, acao: 'ACESSO_NEGADO' } })
    const daClinica = rota.perfis === null || rota.perfis.includes(perfil)
    if (r.status === 403) {
      recusadas += 1
      if (perfil === 'COORDENADOR' && daClinica && chegaAoPaciente(rota) && ehLeitura(rota) && r.corpo?.motivo !== 'SUPERVISAO_NECESSARIA') {
        achados.push({ rota: nome, status: r.status, problema: 'leitura de fora da equipe sem o motivo SUPERVISAO_NECESSARIA' })
      }
      if (negativasDepois !== negativasAntes + 1) achados.push({ rota: nome, status: r.status, problema: 'negativa sem linha na trilha' })
      else if (daClinica && chegaAoPaciente(rota) && novas[0].pacienteId !== alvo.paciente) {
        achados.push({ rota: nome, status: r.status, problema: 'negativa na trilha sem o paciente' })
      }
    } else if (daClinica && chegaAoPaciente(rota) && !(perfil === 'COORDENADOR' && EQUIPE_DA_COORDENACAO.includes(nome))) {
      achados.push({ rota: nome, status: r.status, problema: 'chega ao paciente e não foi recusada com 403' })
    }
  }
  return achados
}

describe('matriz de alcance (item 27)', () => {
  it('percorre as rotas de hoje, e cada parametro tem dono', () => {
    expect(rotas.length).toBeGreaterThan(80)
    for (const rota of rotas) if (rota.controlador !== 'ControladorAutenticacao') expect(() => preencher(rota.caminho)).not.toThrow()
  })

  it('profissional da clinica que nunca foi da equipe: nenhuma rota devolve nada do paciente, e cada negativa fica na trilha', async () => {
    expect(await percorrer(quem.fora, 'TERAPEUTA')).toEqual([])
    expect(recusadas).toBeGreaterThan(40)
  }, 120_000)

  it('quem saiu da equipe, com agendamento de hoje com o paciente: o mesmo, a agenda inclusive', async () => {
    expect(await percorrer(quem.saiu, 'TERAPEUTA')).toEqual([])
    expect(recusadas).toBeGreaterThan(40)
  }, 120_000)

  it('coordenacao fora da equipe, sem supervisao: so a lista, os indicadores, a fila de validacao e a trilha; o resto, recusado', async () => {
    expect(await percorrer(quem.coord, 'COORDENADOR')).toEqual([])
    expect(recusadas).toBeGreaterThan(40)
  }, 120_000)

  it('tela 12: a coordenacao de fora le e decide o plano que aguarda validacao, sem motivo; decidido, a leitura pede supervisao', async () => {
    const plano = await prisma.planoTerapeutico.findFirstOrThrow({
      where: { status: 'AGUARDANDO_VALIDACAO', paciente: { equipe: { none: { profissionalId: quem.coord.id } } } },
      include: { objetivos: true },
    })
    const fila = await api.pedir('GET', '/planos/aguardando-validacao?porPagina=100', { cookie: quem.coord.cookie })
    expect(fila.corpo.itens.map((i: { planoId: string }) => i.planoId)).toContain(plano.id)
    const lido = await api.pedir('GET', `/pacientes/${plano.pacienteId}/plano`, { cookie: quem.coord.cookie })
    expect(lido.status, JSON.stringify(lido.corpo)).toBe(200)
    expect(lido.corpo).toMatchObject({ id: plano.id, status: 'AGUARDANDO_VALIDACAO' })
    expect(await prisma.registroAuditoria.findFirst({ where: { usuarioId: quem.coord.id, acao: 'LEITURA_AUTORIZADA', entidade: 'PlanoTerapeutico' }, orderBy: { ocorridoEm: 'desc' } }))
      .toMatchObject({ pacienteId: plano.pacienteId, detalhe: 'Leitura do plano.' })
    // O resto do prontuario, nao: nem a ficha, nem o cartao do objetivo do plano em validacao.
    expect((await api.pedir('GET', `/pacientes/${plano.pacienteId}`, { cookie: quem.coord.cookie })).corpo.motivo).toBe('SUPERVISAO_NECESSARIA')
    expect((await api.pedir('GET', `/objetivos/${plano.objetivos[0].id}/cartoes`, { cookie: quem.coord.cookie })).corpo.motivo).toBe('SUPERVISAO_NECESSARIA')
    // Nem escreve no plano: adicionar objetivo e escrita, que exige a equipe.
    expect((await api.pedir('POST', `/planos/${plano.id}/objetivos`, { cookie: quem.coord.cookie, corpo: {} })).status).toBe(403)

    const aprovado = await api.pedir('POST', `/planos/${plano.id}/aprovacao`, { cookie: quem.coord.cookie })
    expect(aprovado.status, JSON.stringify(aprovado.corpo)).toBe(200)
    expect(aprovado.corpo.status).toBe('VIGENTE')
    const depois = await api.pedir('GET', `/pacientes/${plano.pacienteId}/plano`, { cookie: quem.coord.cookie })
    expect(depois.status).toBe(403)
    expect(depois.corpo.motivo).toBe('SUPERVISAO_NECESSARIA')
  })

  it('a lista da coordenacao traz o paciente marcado fora da equipe; o aviso da escola dele, nao', async () => {
    const lista = await api.pedir('GET', '/pacientes?porPagina=100', { cookie: quem.coord.cookie })
    expect(lista.corpo.itens.find((p: { id: string }) => p.id === alvo.paciente)).toMatchObject({ nome: alvo.nome, daMinhaEquipe: false })
    // O nome do filtro da tela 13 vem da lista, pelo id, sem abrir a ficha; o profissional de fora nao o acha.
    const peloId = await api.pedir('GET', `/pacientes?id=${alvo.paciente}`, { cookie: quem.coord.cookie })
    expect(peloId.corpo.itens.map((p: { nome: string }) => p.nome)).toEqual([alvo.nome])
    expect((await api.pedir('GET', `/pacientes?id=${alvo.paciente}`, { cookie: quem.fora.cookie })).corpo.total).toBe(0)
    expect((await api.pedir('GET', '/pacientes?id=nao-e-id', { cookie: quem.coord.cookie })).corpo.total).toBe(0)
    const avisos = await api.pedir('GET', '/ocorrencias/avisos-escola?desde=2000-01-01T00:00:00.000Z', { cookie: quem.coord.cookie })
    expect(avisos.status).toBe(200)
    expect(JSON.stringify(avisos.corpo)).not.toContain(alvo.paciente)
  })
})
