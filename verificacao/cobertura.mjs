/**
 * npm run test:cobertura (item 25, revisto no item 26): cada pacote medido
 * pelos proprios testes, numa execucao do vitest por pacote, e depois a
 * verificacao que atravessa os pacotes, sem cobertura.
 *
 * Por que separado: com os projetos somados numa execucao so, o v8 com o
 * remapeamento pela arvore do codigo perdia cobertura na soma — os modulos de
 * acesso do servidor, que rodam em toda requisicao, saiam com 91,9% em vez de
 * 100%, e o total variava de uma execucao para a outra. Medido sozinho, cada
 * pacote da sempre o mesmo numero.
 *
 * O recorte de cada execucao e COBERTURA_DE (vite.config.ts); os limites de 60%
 * das regras criticas valem na execucao do pacote delas. O resumo sai no fim.
 */
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const VITEST = join(RAIZ, 'node_modules', 'vitest', 'vitest.mjs')

const rodar = (projeto, comCobertura) => {
  console.log(`\n=== ${projeto}${comCobertura ? ', com cobertura' : ''}`)
  const r = spawnSync(process.execPath, [VITEST, 'run', '--project', projeto, ...(comCobertura ? ['--coverage'] : [])], {
    cwd: RAIZ, stdio: 'inherit', env: { ...process.env, ...(comCobertura ? { COBERTURA_DE: projeto } : {}) },
  })
  return r.status ?? 1
}

const falhas = []
for (const pacote of ['front', 'compartilhado', 'servidor']) if (rodar(pacote, true) !== 0) falhas.push(pacote)
if (rodar('verificacao', false) !== 0) falhas.push('verificacao')

const resumo = spawnSync(process.execPath, [join(RAIZ, 'verificacao', 'resumo-cobertura.mjs')], { cwd: RAIZ, stdio: 'inherit' })
if (resumo.status !== 0) falhas.push('resumo')

if (falhas.length > 0) {
  console.error(`\nReprovado: ${falhas.join(', ')}.`)
  process.exit(1)
}
