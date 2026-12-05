import { afterAll, afterEach, beforeAll, describe, expect, inject, it, vi } from 'vitest'
import type { PrismaClient } from '../src/gerado/client.js'
import { clienteDe, criarBancoMigrado } from './apoio/banco.js'
import { criarUsuario, subirApi, type Api } from './apoio/api.js'

/**
 * Item 27: o acesso de supervisao da coordenacao, pela API, num banco que
 * comeca vazio. Fora da equipe, a coordenacao le a ficha so com o motivo
 * escrito; a concessao e a propria linha da trilha (CONCESSAO_ACESSO, entidade
 * Supervisao), vale 8 horas e so para ler, e a equipe do paciente a ve na
 * ficha. O profissional da clinica nao pede supervisao.
 */

let prisma: PrismaClient
let api: Api
let apagar: () => Promise<void>
const u: Record<string, string> = {}
const c: Record<string, string> = {}
const p: Record<string, string> = {}

const MOTIVO = 'Revisão do caso pedida pela família na reunião de 04/12.'
const HORA = 3_600_000

const ficha = (cookie: string) => api.pedir('GET', `/pacientes/${p.miguel}`, { cookie })
const alcance = (cookie: string) => api.pedir('GET', `/pacientes/${p.miguel}/alcance`, { cookie })
const pedirSupervisao = (cookie: string, motivo?: unknown) =>
  api.pedir('POST', `/pacientes/${p.miguel}/supervisao`, { cookie, corpo: motivo === undefined ? {} : { motivo } })
const concessoes = () => prisma.registroAuditoria.findMany({
  where: { acao: 'CONCESSAO_ACESSO', entidade: 'Supervisao', pacienteId: p.miguel }, orderBy: { ocorridoEm: 'asc' },
})
const ultimaDe = (where: Record<string, unknown>) =>
  prisma.registroAuditoria.findFirst({ where, orderBy: [{ ocorridoEm: 'desc' }, { id: 'desc' }] })

beforeAll(async () => {
  const banco = await criarBancoMigrado(inject('urlAdministrativa'), 'sinctea_supervisao')
  apagar = banco.apagar
  prisma = clienteDe(banco.url)
  api = await subirApi(banco.url)

  u.ana = await criarUsuario(prisma, { email: 'ana@teste.example', nome: 'Ana Ficticia', perfis: ['TERAPEUTA'] })
  u.bruno = await criarUsuario(prisma, { email: 'bruno@teste.example', nome: 'Bruno Ficticio', perfis: ['TERAPEUTA'] })
  u.coord = await criarUsuario(prisma, { email: 'coord@teste.example', nome: 'Caio Coordenador', perfis: ['COORDENADOR'] })
  u.dupla = await criarUsuario(prisma, { email: 'dupla@teste.example', nome: 'Duda Dupla', perfis: ['COORDENADOR', 'TERAPEUTA'] })
  for (const nome of ['ana', 'bruno', 'coord', 'dupla']) c[nome] = await api.entrar(`${nome}@teste.example`)

  p.miguel = (await api.pedir('POST', '/pacientes', {
    cookie: c.ana, corpo: { nome: 'Miguel Ficticio Santana', dataNascimento: '2019-03-12', nivelSuporte: 2, profissionalResponsavelId: u.ana },
  })).corpo.id
  p.plano = (await api.pedir('POST', `/pacientes/${p.miguel}/plano`, { cookie: c.ana, corpo: { dataInicio: '2026-10-01', dataRevisao: '2027-04-01' } })).corpo.id
}, 60_000)

afterEach(() => { vi.useRealTimers() })

afterAll(async () => {
  await api?.fechar()
  await prisma?.$disconnect()
  await apagar?.()
})

describe('sem supervisao, a coordenacao de fora nao abre a ficha', () => {
  it('a ficha e o alcance respondem 403 com SUPERVISAO_NECESSARIA, e a negativa fica na trilha com o paciente', async () => {
    const r = await ficha(c.coord)
    expect(r.status).toBe(403)
    expect(r.corpo).toMatchObject({ codigo: 'ACESSO_NEGADO', motivo: 'SUPERVISAO_NECESSARIA', mensagem: 'Este paciente não é da sua equipe.' })
    expect(await ultimaDe({ usuarioId: u.coord, acao: 'ACESSO_NEGADO' }))
      .toMatchObject({ pacienteId: p.miguel, detalhe: 'Fora da equipe, sem supervisão vigente.' })
    expect((await alcance(c.coord)).corpo.motivo).toBe('SUPERVISAO_NECESSARIA')
    // A equipe alcanca pela equipe, e a coordenacao pela supervisao, mais nada.
    expect((await alcance(c.ana)).corpo).toEqual({ via: 'EQUIPE' })
  })

  it('sem motivo, so com espacos ou curto demais, recusado no campo, e nenhuma concessao nasce', async () => {
    for (const motivo of [undefined, '   ', 'Revisar.', 'x'.repeat(501), 42]) {
      const r = await pedirSupervisao(c.coord, motivo)
      expect(r.status, String(motivo)).toBe(422)
      expect(r.corpo.campos.motivo).toBeTruthy()
    }
    expect(await concessoes()).toHaveLength(0)
    expect((await ficha(c.coord)).status).toBe(403)
  })

  it('o profissional da clinica nao pede supervisao: nem o de fora, nem a conta que tambem e coordenacao, com o perfil da clinica ativo', async () => {
    for (const quem of ['bruno', 'dupla']) {
      const r = await pedirSupervisao(c[quem], MOTIVO)
      expect(r.status, quem).toBe(403)
      expect(await ultimaDe({ usuarioId: u[quem], acao: 'ACESSO_NEGADO' })).toMatchObject({ entidade: 'Supervisao', pacienteId: p.miguel })
    }
    expect(await concessoes()).toHaveLength(0)
  })

  it('quem e da equipe nao precisa de supervisao', async () => {
    await prisma.equipePaciente.create({ data: { pacienteId: p.miguel, profissionalId: u.dupla } })
    try {
      const dupla = await api.entrar('dupla@teste.example')
      await api.pedir('POST', '/auth/perfil', { cookie: dupla, corpo: { perfil: 'COORDENADOR' } })
      const r = await pedirSupervisao(dupla, MOTIVO)
      expect(r.status).toBe(409)
      expect(r.corpo.mensagem).toBe('Este paciente é da sua equipe: o acesso já é seu, sem supervisão.')
    } finally {
      await prisma.equipePaciente.delete({ where: { pacienteId_profissionalId: { pacienteId: p.miguel, profissionalId: u.dupla } } })
    }
  })
})

describe('com o motivo, a supervisao: 8 horas, so leitura, na trilha e na ficha', () => {
  it('a concessao e a propria linha da trilha, com o motivo, e a resposta diz ate quando vale', async () => {
    const r = await pedirSupervisao(c.coord, `  ${MOTIVO}  `)
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    expect(r.corpo).toMatchObject({ via: 'SUPERVISAO', motivo: MOTIVO })
    expect(new Date(r.corpo.ate).getTime() - new Date(r.corpo.concedidaEm).getTime()).toBe(8 * HORA)
    const [linha] = await concessoes()
    expect(linha).toMatchObject({
      usuarioId: u.coord, perfil: 'COORDENADOR', idEntidade: p.miguel, pacienteId: p.miguel,
      detalhe: `Acesso de supervisão por 8 horas, só leitura. Motivo: ${MOTIVO}`,
    })
    // Imutavel: o gatilho da trilha recusa a alteracao.
    await expect(prisma.registroAuditoria.update({ where: { id: linha.id }, data: { detalhe: 'outro' } })).rejects.toThrow()
  })

  it('a coordenacao le a ficha e o resto do prontuario, e cada leitura diz "(supervisão)" na trilha', async () => {
    const f = await ficha(c.coord)
    expect(f.status).toBe(200)
    // Quem le com a supervisao nao ve os acessos de supervisao: so a equipe.
    expect(f.corpo.acessosDeSupervisao).toBeNull()
    expect(await ultimaDe({ usuarioId: u.coord, acao: 'LEITURA_AUTORIZADA' }))
      .toMatchObject({ entidade: 'Paciente', pacienteId: p.miguel, detalhe: 'Ficha do paciente. (supervisão)' })
    for (const caminho of [`/pacientes/${p.miguel}/plano`, `/pacientes/${p.miguel}/sessoes`, `/pacientes/${p.miguel}/trilha`]) {
      expect((await api.pedir('GET', caminho, { cookie: c.coord })).status, caminho).toBe(200)
      expect((await ultimaDe({ usuarioId: u.coord, acao: 'LEITURA_AUTORIZADA' }))?.detalhe, caminho).toMatch(/ \(supervisão\)$/)
    }
    expect((await alcance(c.coord)).corpo).toMatchObject({ via: 'SUPERVISAO', motivo: MOTIVO })
  })

  it('escrever durante a supervisao: 403, e a negativa fica na trilha com o paciente', async () => {
    const escritas = [
      () => api.pedir('POST', `/planos/${p.plano}/objetivos`, { cookie: c.coord, corpo: {} }),
      () => api.pedir('POST', `/pacientes/${p.miguel}/agendamentos`, { cookie: c.coord, corpo: {} }),
      () => api.pedir('POST', '/sessoes', { cookie: c.coord, corpo: { pacienteId: p.miguel } }),
      () => api.pedir('POST', `/pacientes/${p.miguel}/responsaveis`, { cookie: c.coord, corpo: {} }),
    ]
    for (const escrever of escritas) {
      const r = await escrever()
      expect(r.status).toBe(403)
      expect(r.corpo.mensagem).toBe('Durante a supervisão, só leitura. Escrever exige estar na equipe do paciente.')
      expect(await ultimaDe({ usuarioId: u.coord, acao: 'ACESSO_NEGADO' }))
        .toMatchObject({ pacienteId: p.miguel, detalhe: 'Escrita durante a supervisão: escrever exige estar na equipe.' })
    }
    expect(await prisma.sessao.count({ where: { pacienteId: p.miguel } })).toBe(0)
  })

  it('a equipe ve na ficha quem abriu, quando e por que; a supervisao nao vale para o perfil da clinica da mesma pessoa', async () => {
    const daEquipe = await ficha(c.ana)
    expect(daEquipe.corpo.acessosDeSupervisao).toEqual([
      expect.objectContaining({ coordenador: { id: u.coord, nome: 'Caio Coordenador' }, motivo: MOTIVO }),
    ])
    // A Duda pede como coordenacao e troca para o perfil da clinica: fora da equipe, nada.
    await api.pedir('POST', '/auth/perfil', { cookie: c.dupla, corpo: { perfil: 'COORDENADOR' } })
    expect((await pedirSupervisao(c.dupla, MOTIVO)).status).toBe(201)
    expect((await ficha(c.dupla)).status).toBe(200)
    await api.pedir('POST', '/auth/perfil', { cookie: c.dupla, corpo: { perfil: 'TERAPEUTA' } })
    const comoClinica = await ficha(c.dupla)
    expect(comoClinica.status).toBe(403)
    expect(comoClinica.corpo.motivo).toBeUndefined()
  })

  it('vence em 8 horas (relogio controlado): depois disso, a ficha pede o motivo de novo; a equipe ve o acesso por 30 dias', async () => {
    const [primeira] = await concessoes()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(primeira.ocorridoEm.getTime() + 8 * HORA - 60_000))
    expect((await ficha(c.coord)).status).toBe(200)
    vi.setSystemTime(new Date(primeira.ocorridoEm.getTime() + 8 * HORA + 1_000))
    const vencida = await ficha(c.coord)
    expect(vencida.status).toBe(403)
    expect(vencida.corpo.motivo).toBe('SUPERVISAO_NECESSARIA')
    expect((await alcance(c.coord)).corpo.motivo).toBe('SUPERVISAO_NECESSARIA')

    // A sessao vence em 24 horas sem uso: a Ana entra de novo a cada salto do relogio.
    vi.setSystemTime(new Date(primeira.ocorridoEm.getTime() + 29 * 24 * HORA))
    const aos29 = await ficha(await api.entrar('ana@teste.example'))
    expect(aos29.corpo.acessosDeSupervisao.map((a: { coordenador: { id: string } }) => a.coordenador.id)).toContain(u.coord)
    vi.setSystemTime(new Date(primeira.ocorridoEm.getTime() + 31 * 24 * HORA))
    expect((await ficha(await api.entrar('ana@teste.example'))).corpo.acessosDeSupervisao).toEqual([])
  })
})

describe('o que nao muda (item 27)', () => {
  it('a trilha da coordenacao mostra a concessao, e os indicadores respondem, sem motivo', async () => {
    const trilha = await api.pedir('GET', '/auditoria?entidade=Supervisao', { cookie: c.coord })
    expect(trilha.status).toBe(200)
    expect(trilha.corpo.itens.map((i: { acao: string }) => i.acao)).toContain('CONCESSAO_ACESSO')
    expect((await api.pedir('GET', '/indicadores/resumo', { cookie: c.coord })).status).toBe(200)
  })
})
