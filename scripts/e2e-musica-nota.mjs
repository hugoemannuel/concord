// E2E da música na nota (issue #1039, docs/adr/0165) no app web, com backend e Chromium de verdade.
//
//   TEST_DATABASE_URL=<Postgres descartável> SHOTS=<pasta> [CHROME=<executável>] node scripts/e2e-musica-nota.mjs
//
// Sobe o backend e o Vite sozinho. A música é um WAV gerado aqui. Confere: escolher e cortar, só o trecho no servidor,
// outra pessoa ouvir no clique (nunca sozinho), parar ao fechar o perfil, nota de um servidor e tirar a música.
import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { createE2E } from './lib/e2e.mjs'
import { freePort, startBackend } from './lib/devBackend.mjs'
import { ROOT } from './lib/run.mjs'

const { chromium } = createRequire(path.join(ROOT, 'frontend/package.json'))('playwright')
const SHOTS = process.env.SHOTS ?? '/tmp/salinha-e2e-musica-nota'
mkdirSync(SHOTS, { recursive: true })

const failures = []
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : `  ${extra}`}`)
  if (!ok) failures.push(name)
}

/** 60 s de um tom em WAV mono de 16 bits. */
function song(seconds = 60, rate = 22_050) {
  const samples = seconds * rate
  const wav = Buffer.alloc(44 + samples * 2)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + samples * 2, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(samples * 2, 40)
  for (let i = 0; i < samples; i++) wav.writeInt16LE(Math.round(Math.sin((i * 2 * Math.PI * 440) / rate) * 8000), 44 + i * 2)
  return wav
}

const backend = await startBackend(process.env.TEST_DATABASE_URL)
const port = await freePort()
const APP = `http://localhost:${port}/`
const vite = spawn('npx', ['vite', '--config', 'vite.web.config.ts', '--port', String(port), '--strictPort'], {
  cwd: path.join(ROOT, 'frontend'),
  env: { ...process.env, WEB_BACKEND_URL: backend.origin },
  detached: true,
  stdio: 'ignore'
})
const until = async (test, what, ms = 60_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 250))) if (await test()) return
  throw new Error(`esperando ${what}`)
}
const clipsDir = path.join(backend.dir, 'uploads/profile/note-music')
const clips = () => readdirSync(clipsDir).map((f) => statSync(path.join(clipsDir, f)).size)

let browser
try {
  await until(() => fetch(APP).then((r) => r.ok, () => false), 'o Vite')
  const { api, makeUser } = createE2E({ api: `${backend.origin}/api`, run: Date.now().toString(36), readLog: backend.readLog })
  const [ana, bia] = [await makeUser('ana'), await makeUser('bia')]
  await api('/friends/request', { token: ana.token, method: 'POST', body: { username: bia.username } })
  await api(`/friends/${ana.username}/accept`, { token: bia.token, method: 'PUT' })
  const music = async () => (await api(`/users/${ana.id}/profile`, { token: bia.token })).note_music

  browser = await chromium.launch({ executablePath: process.env.CHROME })
  const errors = []
  const open = async (user, viewport) => {
    const page = await (await browser.newContext({ viewport, hasTouch: viewport.width < 600 })).newPage()
    page.setDefaultNavigationTimeout(120_000)
    page.on('pageerror', (e) => errors.push(`${user.name}: ${e.message}`))
    page.on('response', async (r) => {
      if (r.status() >= 400 && r.url().includes('/api/')) console.log(`     ${user.name}: ${r.status()} ${r.request().method()} ${r.url()} ${await r.text().catch(() => '')}`)
    })
    // Conta o que toca sem depender de placa de som.
    await page.addInitScript(() => {
      window.__plays = 0
      window.__audios = []
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        window.__plays++
        window.__audios.push(this)
        return play.call(this)
      }
    })
    await page.goto(`${APP}login`)
    await page.fill('input[autocomplete=username]', user.email)
    await page.fill('input[type=password]', user.password)
    await page.click('button[type=submit]')
    await page.waitForURL((url) => !url.href.includes('login'), { timeout: 120_000 })
    for (let quiet = 0; quiet < 3; ) {
      await page.waitForTimeout(450)
      const dialogs = await page.getByRole('dialog').count()
      if (dialogs) await page.keyboard.press('Escape')
      quiet = dialogs ? 0 : quiet + 1
    }
    return page
  }
  const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) })

  // 1. Pelo cartão: o texto digitado vai junto, e só o trecho chega ao servidor.
  const page = await open(ana, { width: 1280, height: 800 })
  await page.goto(`${APP}friends`)
  await page.getByRole('button', { name: 'Abrir meu perfil' }).click()
  const card = page.getByRole('dialog', { name: /^Perfil de/ })
  await card.getByRole('button', { name: 'Adicionar uma nota' }).click()
  await card.getByRole('textbox', { name: 'Nota' }).fill('ouvindo no repeat')
  await shot(page, '1-editor')
  await card.getByRole('button', { name: 'Adicionar música' }).click()
  const modal = page.getByRole('dialog', { name: 'Música na nota' })
  check('o texto digitado foi junto', (await modal.getByRole('textbox', { name: 'Nota' }).inputValue()) === 'ouvindo no repeat')
  const file = song()
  await modal.locator('input[type=file]').setInputFiles({ name: 'minha_musica.wav', mimeType: 'audio/wav', buffer: file })
  const title = modal.getByRole('textbox', { name: 'Nome da música' })
  await title.waitFor()
  check('nome sugerido pelo arquivo', (await title.inputValue()) === 'minha musica')
  await title.fill('Evidências')
  await modal.getByLabel('Começo do trecho').fill('20000')
  await modal.getByRole('button', { name: 'Ouvir trecho' }).click()
  await modal.getByRole('button', { name: 'Parar' }).waitFor()
  await shot(page, '2-janela')
  await modal.getByRole('button', { name: 'Salvar' }).click()
  const closed = await modal.waitFor({ state: 'detached', timeout: 30_000 }).then(() => true, () => false)
  if (!closed) {
    await shot(page, 'erro-ao-salvar')
    throw new Error(`a janela não fechou: ${await modal.innerText()}`)
  }
  const saved = await music()
  check('salvou nome e 30 s', saved?.title === 'Evidências' && saved.duration_ms === 30_000, JSON.stringify(saved))
  check('só o trecho no servidor (menos de 1 MB)', clips().length === 1 && clips()[0] < 1024 * 1024 && clips()[0] < file.length / 2, `${clips()}`)
  check('a prévia parou ao salvar', await page.evaluate(() => window.__audios.every((a) => a.paused)))

  // 2. A outra pessoa, no celular: nada toca sozinho, toca no clique e para ao fechar.
  const other = await open(bia, { width: 360, height: 740 })
  await other.goto(`${APP}friends`)
  const before = await other.evaluate(() => window.__plays)
  await other.getByText(ana.name, { exact: false }).first().click()
  const theirs = other.getByRole('dialog', { name: /^Perfil de/ })
  const play = theirs.getByRole('button', { name: 'Tocar Evidências' })
  const opened = await play.waitFor({ timeout: 8_000 }).then(() => true, () => false)
  await shot(other, '3-cartao-360')
  if (opened) {
    check('nada toca sozinho', (await other.evaluate(() => window.__plays)) === before)
    await play.click()
    await theirs.getByRole('button', { name: 'Parar Evidências' }).waitFor()
    await until(() => other.evaluate(() => window.__audios.at(-1)?.currentTime > 0.3), 'o áudio andar', 10_000)
    check('toca no clique', true)
    await shot(other, '4-tocando-360')
    await other.keyboard.press('Escape')
    await theirs.waitFor({ state: 'detached' })
    check('fechar o perfil para a música', await other.evaluate(() => window.__audios.at(-1).paused))
    check('sem rolagem lateral em 360 px', await other.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  } else check('a outra pessoa abre o cartão com a música', false)

  // 3. Configurações → Perfis → Nota: a mesma música, e tirar deixa o texto.
  await page.getByRole('button', { name: /Configurações/ }).first().click()
  await page.getByRole('button', { name: 'Perfis', exact: true }).first().click()
  await page.getByRole('button', { name: 'Editar nota' }).last().click()
  const settings = page.getByRole('dialog', { name: 'Nota', exact: true })
  await settings.getByRole('button', { name: 'Trocar música' }).waitFor()
  await shot(page, '5-configuracoes')
  await settings.getByRole('button', { name: 'Tirar a música' }).click()
  await settings.getByRole('button', { name: 'Adicionar música' }).waitFor()
  const cleared = await api('/users/me', { token: ana.token })
  check('tirar deixa o texto e apaga o arquivo', !cleared.note_music && cleared.status_text === 'ouvindo no repeat' && clips().length === 0, `${clips()}`)
  check('nenhum erro de página', errors.length === 0, errors.join(' | '))
} finally {
  await browser?.close()
  // O npx abre o Vite num filho: o sinal vai para o grupo que este script criou.
  process.kill(-vite.pid, 'SIGTERM')
  await backend.stop()
}
console.log(failures.length ? `\n${failures.length} falha(s)` : '\ntudo certo')
process.exit(failures.length ? 1 : 0)
