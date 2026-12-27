// Garantias do .github/workflows/release-pr.yml que só apareceriam no GitHub:
// o check "tipo-do-pr" do PR de release sai sem depender de token pessoal (o
// RELEASE_PR_TOKEN vencia e o check ficava sem rodar). Lê o texto.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const releasePr = readFileSync(new URL('../.github/workflows/release-pr.yml', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const STEP = 'Check do PR de release (status tipo-do-pr)'

/** O texto do passo com esse nome. */
function step(name) {
  const found = releasePr.split(/\n(?=      - (?:name|uses): )/).find((s) => s.includes(`- name: ${name}\n`))
  assert.ok(found, `passo "${name}" não existe`)
  return found
}

test('o check do PR de release roda depois de abrir ou atualizar o PR', () => {
  const sync = releasePr.indexOf('- name: Abrir ou atualizar o PR de release')
  assert.ok(sync > 0 && releasePr.indexOf(`- name: ${STEP}`) > sync)
})

test('é a mesma conferência do pr-main: migrations contra a main, título e origem', () => {
  const text = step(STEP)
  assert.match(text, /node scripts\/check-migrations\.mjs origin\/main && node scripts\/check-pr-main\.mjs/)
  assert.match(text, /export PR_TITLE PR_HEAD=develop/)
})

test('o resultado sai como status do commit do PR, com o nome do check', () => {
  const text = step(STEP)
  assert.match(text, /gh api "repos\/\$GITHUB_REPOSITORY\/statuses\/\$sha"/)
  assert.match(text, /-f context=tipo-do-pr/)
  assert.match(text, /state=success/)
  assert.match(text, /state=failure/)
  assert.match(releasePr, /\npermissions:\n(?: {2}.+\n)* {2}statuses: write\n/)
})

test('só com PR de release aberto, e só com o token do job (sem segredo pessoal)', () => {
  const text = step(STEP)
  assert.match(text, /gh pr list --base main --head develop --state open/)
  assert.match(text, /if \[ -z "\$number" \]; then exit 0; fi/)
  assert.match(text, /GH_TOKEN: \$\{\{ github\.token \}\}/)
  assert.doesNotMatch(text, /secrets\./)
})

test('o título do PR nunca entra interpolado no comando, e falha ao publicar só avisa', () => {
  const run = step(STEP).split(/\n {8}run: /)[1]
  assert.doesNotMatch(run, /\$\{\{/)
  assert.match(run, /\|\| echo "::warning/)
})
