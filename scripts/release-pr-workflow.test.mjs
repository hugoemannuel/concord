// Garantias dos workflows do PR de release que só apareceriam no GitHub: o
// check "tipo-do-pr" do PR de release sai sem depender de token pessoal
// (o RELEASE_PR_TOKEN vencia e o check ficava sem rodar). Lê o texto.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (name) => readFileSync(new URL(`../.github/workflows/${name}`, import.meta.url), 'utf8')
const releasePr = read('release-pr.yml')
const prMain = read('pr-main.yml')

/** O texto do passo com esse nome. */
function step(workflow, name) {
  const found = workflow.split(/\n(?=      - (?:name|uses): )/).find((s) => s.includes(`- name: ${name}\n`))
  assert.ok(found, `passo "${name}" não existe`)
  return found
}

test('o release-pr chama o check do PR para a main depois de abrir ou atualizar o PR', () => {
  const sync = releasePr.indexOf('- name: Abrir ou atualizar o PR de release')
  const run = releasePr.indexOf('- name: Rodar o check do PR de release')
  assert.ok(sync > 0 && run > sync, 'o check roda depois do sync')
  const text = step(releasePr, 'Rodar o check do PR de release')
  // PR aberto com o token do job não dispara pull_request; workflow_dispatch dispara.
  assert.match(text, /gh workflow run pr-main\.yml --ref develop/)
  assert.match(text, /GH_TOKEN: \$\{\{ github\.token \}\}/)
  // Só quando há PR de release aberto: senão o check falharia num commit sem PR.
  assert.match(text, /gh pr list --base main --head develop --state open/)
})

test('o release-pr pode disparar workflows, e só com o token do job (sem segredo pessoal)', () => {
  assert.match(releasePr, /\npermissions:\n(?: {2}.+\n)* {2}actions: write\n/)
  assert.doesNotMatch(step(releasePr, 'Rodar o check do PR de release'), /secrets\./)
})

test('uma falha ao chamar o check não derruba o PR de release (só avisa)', () => {
  assert.match(step(releasePr, 'Rodar o check do PR de release'), /\|\| echo "::warning/)
})

test('o pr-main aceita ser chamado (workflow_dispatch) além dos eventos de PR', () => {
  assert.match(prMain, /\non:\n {2}pull_request:\n/)
  assert.match(prMain, /\n {2}workflow_dispatch:\n/)
  assert.match(prMain, /\npermissions:\n(?: {2}.+\n)* {2}pull-requests: read\n/)
})

test('chamado pelo release-pr, o título vem do PR de release aberto e a origem é a branch do run', () => {
  const text = step(prMain, 'Conferir título e branch de origem')
  assert.match(text, /"\$GITHUB_EVENT_NAME" = "workflow_dispatch"/)
  assert.match(text, /gh pr list --repo "\$GITHUB_REPOSITORY" --base main --head "\$PR_HEAD" --state open --json title/)
  assert.match(text, /PR_HEAD="\$GITHUB_REF_NAME"/)
  assert.match(text, /node scripts\/check-pr-main\.mjs/)
})

test('o título do PR nunca entra interpolado no comando: só por variável de ambiente', () => {
  const text = step(prMain, 'Conferir título e branch de origem')
  const [env, run] = text.split(/\n {8}run: /)
  assert.match(env, /EVENT_TITLE: \$\{\{ github\.event\.pull_request\.title \}\}/)
  assert.doesNotMatch(run, /\$\{\{/)
})
