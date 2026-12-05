import { describe, expect, it } from 'vitest'
import { textoDaFaixa } from './contextoSupervisao'

describe('a faixa da supervisao (item 27)', () => {
  it('diz ate que hora de Manaus vale, e o motivo como foi escrito', () => {
    const agora = new Date('2026-12-05T13:00:00.000Z') // 09:00 em Manaus
    expect(textoDaFaixa({ ate: '2026-12-05T21:15:00.000Z', motivo: 'Revisão pedida pela família.' }, agora))
      .toBe('Acesso de supervisão até 17:15: Revisão pedida pela família.')
  })

  it('se o fim cai em outro dia de Manaus, diz o dia', () => {
    const agora = new Date('2026-12-05T23:00:00.000Z') // 19:00 em Manaus
    expect(textoDaFaixa({ ate: '2026-12-06T07:00:00.000Z', motivo: 'Plantão.' }, agora))
      .toBe('Acesso de supervisão até 03:00 de 06/12: Plantão.')
  })
})
