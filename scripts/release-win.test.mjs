// Publicar do próprio PC sem o motor da live levaria todo mundo no Windows de volta ao
// Chromium sem ninguém notar (docs/adr/0135): o release-win.sh para antes de mexer em algo.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const PACKAGE = '{"version":"1.2.3"}'

/** Um repositório só com o script; CI=1 sem a chave faz ele parar logo depois da conferência. */
function release({ exe = false, env = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'release-win-'))
  for (const dir of ['scripts', 'backend', 'frontend/resources/win']) mkdirSync(join(root, dir), { recursive: true })
  copyFileSync(fileURLToPath(new URL('./release-win.sh', import.meta.url)), join(root, 'scripts/release-win.sh'))
  writeFileSync(join(root, 'frontend/package.json'), PACKAGE)
  if (exe) writeFileSync(join(root, 'frontend/resources/win/concord-live.exe'), 'x')
  const { status, stderr } = spawnSync('bash', ['scripts/release-win.sh'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, CI: '1', PUBLIC_URL: 'http://localhost', SKIP_NATIVE_LIVE: '', ...env }
  })
  return { status, stderr, version: readFileSync(join(root, 'frontend/package.json'), 'utf8') }
}

test('sem o concord-live.exe: para, diz o que fazer e não sobe a versão', () => {
  const { status, stderr, version } = release()
  assert.equal(status, 1)
  assert.match(stderr, /concord-live\.exe/)
  assert.match(stderr, /SKIP_NATIVE_LIVE=1/)
  assert.equal(version, PACKAGE)
})

test('com ele, ou pedindo para publicar sem: segue até a chave de assinatura', () => {
  for (const opcoes of [{ exe: true }, { env: { SKIP_NATIVE_LIVE: '1' } }]) {
    const { stderr } = release(opcoes)
    assert.doesNotMatch(stderr, /concord-live\.exe/)
    assert.match(stderr, /chave de assinatura ausente/)
  }
})
