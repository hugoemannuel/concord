// Garantias do .github/workflows/deploy.yml que, quebradas, só apareceriam em
// produção (o CI não roda testes). Lê o texto: os passos são uma lista simples.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

// No Windows o checkout é CRLF; as conferências contam com \n.
const ler = (nome) => readFileSync(new URL(`../.github/workflows/${nome}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const workflow = ler('deploy.yml')

/** Nome de cada passo, na ordem, com o texto do passo. */
function steps() {
  return workflow
    .split(/\n(?=      - (?:name|uses): )/)
    .slice(1)
    .map((text) => ({ name: /- name: (.+)/.exec(text)?.[1]?.trim() ?? '', text }))
}

function step(name) {
  const found = steps().find((s) => s.name === name)
  assert.ok(found, `passo "${name}" não existe`)
  return found
}

const position = (name) => steps().findIndex((s) => s.name === name)

test('o job pode criar releases (GITHUB_TOKEN com contents: write)', () => {
  assert.match(workflow, /\n {4}permissions:\n {6}contents: write\n/)
})

test('o instalador do Windows leva o helper da live, compilado antes noutro job', () => {
  assert.match(workflow, /\n {2}deploy:\n {4}needs: live-nativa\n/)
  assert.match(workflow, /\n {4}uses: \.\/\.github\/workflows\/live-nativa\.yml\n/)
  const baixar = 'Live nativa do Windows (compilada no job live-nativa)'
  assert.match(step(baixar).text, /name: concord-live-win\n\s+path: frontend\/resources\/win\n/)
  assert.ok(position(baixar) < position('App desktop (instalador assinado)'))
  const live = ler('live-nativa.yml')
  assert.match(live, /name: concord-live-win\n\s+path: frontend\/resources\/win\/concord-live\.exe\n\s+if-no-files-found: error/)
})

test('a GitHub Release sai depois dos instaladores e antes dos manifestos na VPS', () => {
  const release = position('GitHub Release')
  assert.ok(release > position('App desktop (instalador assinado)'))
  assert.ok(release > position('App desktop Linux (AppImage e .tar.gz assinados)'))
  // A VPS publica os latest*.yml; o Caddy manda os instaladores para a release.
  assert.ok(release < position('Publicar na VPS (backend + página de download + app web + atualização do app)'))
})

test('a release usa o token do Actions e o script do repo, sem ação de terceiros', () => {
  const { text } = step('GitHub Release')
  assert.match(text, /GH_TOKEN: \$\{\{ github\.token \}\}/)
  assert.match(text, /GH_REPO: \$\{\{ github\.repository \}\}/)
  assert.match(
    text,
    /node scripts\/github-release\.mjs "\$\{\{ steps\.version\.outputs\.version \}\}" backend\/updates changelog\/pending/
  )
  assert.doesNotMatch(text, /uses:/)
})

test('o Conferir segue o redirect dos instaladores e confere a release no GitHub', () => {
  const { text } = step('Conferir')
  assert.match(text, /curl_retry\(\) \{[\s\S]*?curl --retry 3 --retry-delay 2 --retry-max-time 30 "\$@"/)
  assert.match(text, /echo "::error::falha ao conferir \$url" >&2/)
  assert.match(text, /curl_retry -fsSIL "\$\{PUBLIC_URL%\/\}\/updates\/\$path"/)
  assert.match(text, /curl_retry -fsSL "\$\{PUBLIC_URL%\/\}\/updates\/\$path\.sig"/)
  assert.match(
    text,
    /curl_retry -fsSIL -o \/dev\/null "https:\/\/github\.com\/\$GITHUB_REPOSITORY\/releases\/download\/v\$\{\{ steps\.version\.outputs\.version \}\}\/\$path"/
  )
  assert.match(text, /curl_retry -fsS "\$\{PUBLIC_URL%\/\}\/healthz"/)
  assert.match(text, /curl_retry -fsS "\$\{SITE_URL%\/\}\/"/)
  assert.match(text, /curl_retry -fsS "\$\{WEB_URL%\/\}\/"/)
})
