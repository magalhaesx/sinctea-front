import { expect, test, type Page } from '@playwright/test'
import { CONTAS, comPreferencias, entrar, esperarCarregar, trocarPerfil } from './apoio'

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

/**
 * Tela 14 (correcao de 07/12/2026, por decisao do Lucas): sem os textos de
 * apoio — o subtitulo, quem a tela cadastra, o texto da coordenacao e a dica
 * da especialidade. A dica desalinhava a especialidade dos outros tres campos;
 * sem ela, os quatro ficam na mesma linha, tambem com o profissional da clinica
 * marcado, quando ela aparecia.
 */
test('tela 14: os quatro campos da conta na mesma linha, sem os textos de apoio · 1280 px', async ({ browser }) => {
  const contexto = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await contexto.newPage()
  try {
    await entrar(page, CONTAS.coordenacao)
    await trocarPerfil(page, 'ADMINISTRADOR')
    await page.goto('/#/app/admin/usuarios')
    await esperarCarregar(page)
    for (const perfil of ['Profissional da clínica', 'Coordenador clínico']) {
      await page.getByRole('checkbox', { name: perfil }).first().check()
    }
    const topos = await page.evaluate(() => ['nome', 'email', 'especialidade', 'registro']
      .map((id) => Math.round(document.getElementById(id)!.getBoundingClientRect().top)))
    expect(new Set(topos).size, `os quatro na mesma linha: ${topos.join(', ')}`).toBe(1)
    const texto = await page.locator('main').innerText()
    for (const removido of [
      'Quem tem conta, com que perfil e desde quando',
      'Esta tela cadastra apenas a equipe da clínica',
      'A coordenação valida planos',
      'Obrigatória para o profissional da clínica',
    ]) expect(texto, removido).not.toContain(removido)
  } finally {
    await contexto.close()
  }
})
