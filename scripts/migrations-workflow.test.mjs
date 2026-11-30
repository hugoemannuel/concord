// Migration nova com número abaixo da maior já aplicada é pulada em silêncio
// pelo migrador (docs/HOSPEDAGEM.md, regra 8). Foi assim que a 000209 (colunas
// do changelog) nunca rodou na VPS e as Novidades quebraram da 0.6.104 à
// 0.6.106. O check-migrations.mjs sabe comparar com o destino; estes testes
// garantem que o CI o chama assim antes de o banco de produção ver a migration.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

// Sem os \r do checkout em CRLF (Windows).
const read = (name) =>
  readFileSync(new URL(`../.github/workflows/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')

test('o deploy compara as migrations com a main anterior antes de publicar', () => {
  const workflow = read('deploy.yml')
  // HEAD^1 é a main que estava no ar: precisa de dois commits no checkout.
  assert.match(workflow, /uses: actions\/checkout@v\d+\n\s+with:\n\s+fetch-depth: 2\n/)
  assert.match(workflow, /node scripts\/check-migrations\.mjs HEAD\^1\n/)
})

test('o PR para a main compara as migrations com a main', () => {
  const workflow = read('pr-main.yml')
  assert.match(workflow, /fetch-depth: 0/)
  assert.match(workflow, /node scripts\/check-migrations\.mjs origin\/main\n/)
})
