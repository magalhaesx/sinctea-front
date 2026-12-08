import { expect, test, type Page } from '@playwright/test'
import { CONTAS, comPreferencias, entrar, esperarCarregar } from './apoio'

/**
 * As preferencias de leitura no celular (correcao de 07/12/2026). Na linha
 * unica, sobravam dois botoes numa linha e um na outra, desalinhados do
 * rotulo. Abaixo de 640 px, os tres ficam numa linha so, com a mesma largura,
 * sem rolagem horizontal — tambem com "Texto maior" e "Alto contraste" ligados,
 * que aumentam o texto e acrescentam o ✓. Na tela de entrada e na gaveta do menu.
 */

async function medirPreferencias(page: Page, onde: string) {
  return page.evaluate((seletor) => {
    const botoes = [...document.querySelectorAll<HTMLElement>(`${seletor} button[aria-pressed]`)]
    return {
      quantos: botoes.length,
      topos: botoes.map((b) => Math.round(b.getBoundingClientRect().top)),
      larguras: botoes.map((b) => Math.round(b.getBoundingClientRect().width)),
      rolagem: document.documentElement.scrollWidth > window.innerWidth,
    }
  }, onde)
}

for (const largura of [360, 375]) {
  for (const preferencias of [false, true]) {
    const nome = `${largura} px${preferencias ? ', com texto maior e alto contraste' : ''}`

    test(`preferencias no celular, na entrada · ${nome}`, async ({ browser }) => {
      const contexto = await browser.newContext({ viewport: { width: largura, height: 812 } })
      const page = await contexto.newPage()
      try {
        if (preferencias) await comPreferencias(page, { textoMaior: true, altoContraste: true })
        await page.goto('/#/app/entrar')
        await esperarCarregar(page)
        const m = await medirPreferencias(page, 'header')
        expect(m.quantos).toBe(3)
        expect(new Set(m.topos).size, 'os tres na mesma linha').toBe(1)
        expect(Math.max(...m.larguras) - Math.min(...m.larguras), 'a mesma largura').toBeLessThanOrEqual(1)
        expect(m.rolagem, 'sem rolagem horizontal').toBe(false)
      } finally {
        await contexto.close()
      }
    })
  }
}

test('preferencias no celular, na gaveta do menu · 375 px', async ({ browser }) => {
  const contexto = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const page = await contexto.newPage()
  try {
    await entrar(page, CONTAS.profissional)
    await page.getByRole('button', { name: 'Abrir o menu' }).click()
    const gaveta = page.getByRole('dialog', { name: 'Menu' })
    await expect(gaveta).toBeVisible()
    const m = await medirPreferencias(page, '[role="dialog"]')
    expect(m.quantos).toBe(3)
    expect(new Set(m.topos).size).toBe(1)
    expect(Math.max(...m.larguras) - Math.min(...m.larguras)).toBeLessThanOrEqual(1)
  } finally {
    await contexto.close()
  }
})
