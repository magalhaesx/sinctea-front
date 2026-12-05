import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest'
import type { PrismaClient } from '../src/gerado/client.js'
import { clienteDe, criarBancoMigrado } from './apoio/banco.js'
import { criarUsuario, subirApi, type Api } from './apoio/api.js'

/**
 * Item 27: a equipe do paciente, gerida pela coordenacao, pela API, num banco
 * que comeca vazio. So a coordenacao inclui e retira, sem supervisao e sem ver
 * nada clinico; o responsavel pelo caso nunca sai; a coordenacao nao se
 * inclui; quem sai perde o acesso no pedido seguinte, e os agendamentos dele
 * com o paciente sao cancelados junto. Cada mudanca e uma ALTERACAO na trilha,
 * com a lista anterior.
 */

let prisma: PrismaClient
let api: Api
let apagar: () => Promise<void>
const u: Record<string, string> = {}
const c: Record<string, string> = {}
const p: Record<string, string> = {}

const equipe = (cookie: string) => api.pedir('GET', `/pacientes/${p.miguel}/equipe`, { cookie })
const incluir = (cookie: string, profissionalId: unknown) =>
  api.pedir('POST', `/pacientes/${p.miguel}/equipe`, { cookie, corpo: { profissionalId } })
const retirar = (cookie: string, profissionalId: string) => api.pedir('DELETE', `/pacientes/${p.miguel}/equipe/${profissionalId}`, { cookie })
const ultimaDe = (where: Record<string, unknown>) =>
  prisma.registroAuditoria.findFirst({ where, orderBy: [{ ocorridoEm: 'desc' }, { id: 'desc' }] })

beforeAll(async () => {
  const banco = await criarBancoMigrado(inject('urlAdministrativa'), 'sinctea_equipe')
  apagar = banco.apagar
  prisma = clienteDe(banco.url)
  api = await subirApi(banco.url)

  u.ana = await criarUsuario(prisma, { email: 'ana@teste.example', nome: 'Ana Ficticia', perfis: ['TERAPEUTA'] })
  u.bruno = await criarUsuario(prisma, { email: 'bruno@teste.example', nome: 'Bruno Ficticio', perfis: ['TERAPEUTA'] })
  u.coord = await criarUsuario(prisma, { email: 'coord@teste.example', nome: 'Caio Coordenador', perfis: ['COORDENADOR', 'TERAPEUTA'] })
  u.adm = await criarUsuario(prisma, { email: 'adm@teste.example', nome: 'Ada Administradora', perfis: ['ADMINISTRADOR'] })
  u.inativo = await criarUsuario(prisma, { email: 'inativo@teste.example', perfis: ['TERAPEUTA'], ativo: false })
  for (const nome of ['ana', 'bruno', 'coord', 'adm']) c[nome] = await api.entrar(`${nome}@teste.example`)
  // O Caio tambem atende: entra como profissional da clinica (item 27) e troca para a coordenacao.
  expect((await api.pedir('POST', '/auth/perfil', { cookie: c.coord, corpo: { perfil: 'COORDENADOR' } })).status).toBe(200)

  p.miguel = (await api.pedir('POST', '/pacientes', {
    cookie: c.ana, corpo: { nome: 'Miguel Ficticio Santana', dataNascimento: '2019-03-12', nivelSuporte: 2, profissionalResponsavelId: u.ana },
  })).corpo.id
}, 60_000)

afterAll(async () => {
  await api?.fechar()
  await prisma?.$disconnect()
  await apagar?.()
})

describe('a equipe do paciente (item 27)', () => {
  it('so a coordenacao ve e gere; a negativa fica na trilha com o paciente', async () => {
    for (const quem of ['ana', 'bruno', 'adm']) {
      expect((await equipe(c[quem])).status, quem).toBe(403)
      expect((await incluir(c[quem], u.bruno)).status, quem).toBe(403)
      expect((await retirar(c[quem], u.ana)).status, quem).toBe(403)
      expect(await ultimaDe({ usuarioId: u[quem], acao: 'ACESSO_NEGADO' }), quem).toMatchObject({ pacienteId: p.miguel })
    }
  })

  it('a coordenacao de fora le a equipe sem supervisao: so nome, especialidade e quem responde pelo caso', async () => {
    const r = await equipe(c.coord)
    expect(r.status).toBe(200)
    expect(r.corpo).toEqual([{ id: u.ana, nome: 'Ana Ficticia', especialidade: 'Fonoaudiologia', responsavelPeloCaso: true }])
    expect(await ultimaDe({ usuarioId: u.coord, acao: 'LEITURA_AUTORIZADA' }))
      .toMatchObject({ entidade: 'EquipePaciente', pacienteId: p.miguel, detalhe: 'Equipe do paciente.' })
    // A ficha continua pedindo supervisao: gerir a equipe nao abre o prontuario.
    expect((await api.pedir('GET', `/pacientes/${p.miguel}`, { cookie: c.coord })).corpo.motivo).toBe('SUPERVISAO_NECESSARIA')
  })

  it('inclui so profissional da clinica ativo, nem a si mesma, nem quem ja esta', async () => {
    for (const alvo of [u.adm, u.inativo, 'nao-e-id', undefined]) {
      const r = await incluir(c.coord, alvo)
      expect(r.status, String(alvo)).toBe(422)
      expect(r.corpo.campos.profissionalId).toBe('Escolha um profissional da clínica ativo.')
    }
    const propria = await incluir(c.coord, u.coord)
    expect(propria.status).toBe(409)
    expect(propria.corpo.mensagem).toBe('Você não se inclui na equipe: outra pessoa da coordenação faz a inclusão.')
    expect((await incluir(c.coord, u.ana)).status).toBe(409)
    expect(await prisma.equipePaciente.count({ where: { pacienteId: p.miguel } })).toBe(1)
  })

  it('incluido, o Bruno alcanca o paciente no pedido seguinte; a trilha guarda a lista anterior', async () => {
    expect((await api.pedir('GET', `/pacientes/${p.miguel}`, { cookie: c.bruno })).status).toBe(403)
    const r = await incluir(c.coord, u.bruno)
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    expect(r.corpo.map((m: { id: string }) => m.id).sort()).toEqual([u.ana, u.bruno].sort())
    expect(await ultimaDe({ usuarioId: u.coord, acao: 'ALTERACAO' })).toMatchObject({
      entidade: 'EquipePaciente', idEntidade: p.miguel, pacienteId: p.miguel,
      detalhe: 'Inclusão na equipe: Bruno Ficticio · Fonoaudiologia.',
      valorAnterior: JSON.stringify({ equipe: [{ id: u.ana, nome: 'Ana Ficticia' }] }),
    })
    expect((await api.pedir('GET', `/pacientes/${p.miguel}`, { cookie: c.bruno })).status).toBe(200)
  })

  it('o responsavel pelo caso nunca sai', async () => {
    const r = await retirar(c.coord, u.ana)
    expect(r.status).toBe(409)
    expect(r.corpo.mensagem).toBe('O responsável pelo caso não sai da equipe.')
    expect(await prisma.equipePaciente.count({ where: { pacienteId: p.miguel, profissionalId: u.ana } })).toBe(1)
  })

  it('retirado, o Bruno perde o acesso no pedido seguinte, e o agendamento dele com o paciente e cancelado junto', async () => {
    const amanha = new Date(Date.now() + 2 * 86_400_000)
    amanha.setUTCHours(15, 0, 0, 0)
    const agendada = await api.pedir('POST', `/pacientes/${p.miguel}/agendamentos`, {
      cookie: c.bruno, corpo: { inicioPrevistoEm: amanha.toISOString(), local: 'Sala 2' },
    })
    expect(agendada.status, JSON.stringify(agendada.corpo)).toBe(201)

    const r = await retirar(c.coord, u.bruno)
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    expect(r.corpo.map((m: { id: string }) => m.id)).toEqual([u.ana])
    expect(await ultimaDe({ usuarioId: u.coord, acao: 'ALTERACAO' })).toMatchObject({
      entidade: 'EquipePaciente', pacienteId: p.miguel,
      detalhe: 'Retirada da equipe: Bruno Ficticio · Fonoaudiologia. Agendamentos com o paciente cancelados junto: 1.',
      valorAnterior: JSON.stringify({ equipe: [{ id: u.ana, nome: 'Ana Ficticia' }, { id: u.bruno, nome: 'Bruno Ficticio' }] }),
    })
    expect((await prisma.sessao.findUniqueOrThrow({ where: { id: agendada.corpo.id } })).situacao).toBe('CANCELADA')
    // O pedido seguinte ja e negado, e a negativa fica na trilha.
    expect((await api.pedir('GET', `/pacientes/${p.miguel}`, { cookie: c.bruno })).status).toBe(403)
    expect((await api.pedir('POST', '/sessoes', { cookie: c.bruno, corpo: { pacienteId: p.miguel } })).status).toBe(403)
    expect(await ultimaDe({ usuarioId: u.bruno, acao: 'ACESSO_NEGADO' })).toMatchObject({ pacienteId: p.miguel })
    // Quem nao e da equipe nao sai dela.
    expect((await retirar(c.coord, u.bruno)).status).toBe(404)
  })
})
