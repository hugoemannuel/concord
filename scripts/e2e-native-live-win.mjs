// E2E da live pelo motor nativo no Windows (docs/adr/0135): a ana e a bia no app
// Electron de verdade, cada uma com o próprio perfil. A ana transmite uma janela
// de teste, a bia assiste; depois o motor é derrubado no meio (o Chromium assume a
// mesma janela), a live é encerrada pela janela que fecha, e a seguinte volta ao motor
// nativo. SEM_H265=1: a bia não decodifica o codec principal e recebe a reserva em H.264.
//
// Precisa: backend + LiveKit locais, `VITE_SERVER_URL=http://localhost:18080 npx
// electron-vite build` (frontend/out), o helper em frontend/resources/win
// (native/concord-live/construir-windows.mjs) e BANCADA_BIN (native/bancada-live).
// BACKEND_LOG: saída do backend sem SMTP (o link de confirmação do e-mail sai lá).
//   API=http://localhost:18080/api BACKEND_LOG=backend.log node scripts/e2e-native-live-win.mjs
import { createRequire } from 'module'
import { execFileSync, spawn, spawnSync } from 'child_process'
import { mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { createE2E } from './lib/e2e.mjs'
const require = createRequire(new URL('../frontend/package.json', import.meta.url))
const { chromium } = require('playwright')

const API = process.env.API ?? 'http://localhost:18080/api'
const TAMANHO = (process.env.TAMANHO ?? '2560x1440').split('x')
const FRONTEND = fileURLToPath(new URL('../frontend/', import.meta.url))
const PASTA = process.env.PASTA ?? mkdtempSync(join(tmpdir(), 'salinha-e2e-'))
const RESERVA = process.env.SEM_H265 === '1'
/** A reserva não passa de 1080p. */
const LARGURA = RESERVA ? 1920 : Number(TAMANHO[0])
const JANELA = 'Bancada da live'
const run = Date.now().toString(36)
const { api, makeUser } = createE2E({ api: API, run })
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

function check(desc, ok, detail) {
  if (!ok) throw new Error(`FAIL ${desc}: ${JSON.stringify(detail)}`)
  console.log(`PASS ${desc}: ${JSON.stringify(detail)}`)
}

async function waitFor(desc, fn, ok, timeout = 30000) {
  const start = Date.now()
  let last
  while (Date.now() - start < timeout) {
    last = await fn()
    if (ok(last)) return check(desc, true, last), last
    await dormir(400)
  }
  throw new Error(`FAIL ${desc}: ${JSON.stringify(last)}`)
}

/** Só os deste checkout: a Salinha instalada pode estar numa live de verdade. */
const helpers = () => {
  const comando = "Get-CimInstance Win32_Process -Filter \"Name='concord-live.exe'\" | ForEach-Object { \"$($_.ProcessId) $($_.ExecutablePath)\" }"
  const lista = execFileSync('powershell', ['-NoProfile', '-Command', comando], { encoding: 'utf8' })
  const daqui = lista.split(/\r?\n/).filter((l) => l.toLowerCase().includes(FRONTEND.toLowerCase()))
  return daqui.map((l) => parseInt(l, 10))
}

// O app fixa o perfil em %APPDATA%/Concord: aqui cada pessoa tem o dela, sem
// tocar no da Salinha instalada.
const isolar = join(PASTA, 'isolar.cjs')
writeFileSync(isolar, `const { app } = require('electron')
app.setPath('appData', process.env.PERFIL_E2E)
// Sem o H.265, que o próprio app liga ao abrir.
if (process.env.SEM_H265_AQUI) {
  const ligar = app.commandLine.appendSwitch.bind(app.commandLine)
  const fora = 'WebRtcAllowH265Receive,PlatformHEVCDecoderSupport'
  const valores = {
    'enable-features': (v) => v.split(',').filter((f) => !/H265|HEVC/i.test(f)).join(),
    'disable-features': (v) => v + ',' + fora
  }
  app.commandLine.appendSwitch = (nome, valor) => ligar(nome, valores[nome]?.(valor) ?? valor)
  ligar('disable-features', fora)
}
`)

/** Os que abriram, para fechar no fim mesmo se algum não chegou ao login. */
const apps = []

/** Abre o app e fala com ele pelo CDP (o _electron.launch do Playwright trava aqui). */
async function abrirApp(nome, porta) {
  const args = ['-r', isolar, `--remote-debugging-port=${porta}`, '--use-fake-device-for-media-stream', FRONTEND]
  const semH265 = RESERVA && nome === 'bia' ? { SEM_H265_AQUI: '1' } : {}
  const processo = spawn(require('electron'), args, {
    cwd: FRONTEND,
    env: { ...process.env, ...semH265, PERFIL_E2E: mkdtempSync(join(PASTA, `${nome}-`)) }
  })
  apps.push(processo)
  for (const saida of [processo.stdout, processo.stderr]) {
    saida.on('data', (d) => process.env.VERBOSO && console.log(`[${nome} main]`, String(d).trim()))
  }
  let browser
  let page
  for (let i = 0; !page && i < 60; i++) {
    await dormir(500)
    browser ??= await chromium.connectOverCDP(`http://127.0.0.1:${porta}`).catch(() => undefined)
    // A tela de abertura vem antes e fecha: a do app é a que tem o login.
    for (const p of browser?.contexts()[0]?.pages() ?? []) {
      if (await p.locator('input[autocomplete=username]').count().catch(() => 0)) page = p
    }
  }
  if (!page) throw new Error(`o app da ${nome} não abriu`)
  page.on('console', (m) => m.type() === 'error' && console.log(`[${nome}] console:`, m.text().slice(0, 300)))
  await page.waitForLoadState()
  return { processo, page }
}

async function login(page, user) {
  await page.fill('input[autocomplete=username]', user.email)
  await page.fill('input[type=password]', user.password)
  await page.click('button[type=submit]')
  await page.getByText('Adicionar amigo').first().waitFor({ timeout: 30000 })
}

async function prepararSala() {
  const [ana, bia] = [await makeUser('ana'), await makeUser('bia')]
  const server = await api('/servers', { token: ana.token, method: 'POST', body: { name: `E2E ${run}` } })
  const serverId = server.id ?? server.server?.id
  await api(`/servers/${serverId}/channels`, { token: ana.token, method: 'POST', body: { name: 'voz-e2e', type: 'voice' } })
  await api('/friends/request', { token: ana.token, method: 'POST', body: { username: bia.username } })
  await api(`/friends/${ana.username}/accept`, { token: bia.token, method: 'PUT' })
  await api(`/servers/${serverId}/invite`, { token: ana.token, method: 'POST', body: { user_id: bia.id } })
  const invites = await api('/invites', { token: bia.token })
  const invite = (Array.isArray(invites) ? invites : invites.invites).find((i) => (i.server_id ?? i.server?.id) === serverId)
  await api(`/invites/${invite.id}/accept`, { token: bia.token, method: 'POST' })
  return { ana, bia, serverId }
}

/** Conta nova: novidades, cartão da festa do dia e afins abrem por cima de tudo. */
async function fecharAvisos(page) {
  for (let i = 0; i < 12; i++) {
    await dormir(500)
    if (await page.getByRole('dialog').count()) await page.keyboard.press('Escape')
  }
}

async function entrarNaVoz(page, serverId) {
  await fecharAvisos(page)
  await page.evaluate((id) => { location.hash = `#/servers/${id}` }, serverId)
  await page.getByText('voz-e2e', { exact: true }).first().click()
  await page.getByRole('button', { name: 'Compartilhar tela' }).first().waitFor({ timeout: 30000 })
}

/** O vídeo que a página mostra: tamanho e quadros já exibidos. */
const video = (page) => page.evaluate(() => {
  const el = [...document.querySelectorAll('video')].find((v) => v.videoWidth > 0)
  return el ? { w: el.videoWidth, h: el.videoHeight, quadros: el.getVideoPlaybackQuality().totalVideoFrames, em: performance.now() } : null
})

async function fps(page, segundos = 4) {
  const a = await video(page)
  await dormir(segundos * 1000)
  const b = await video(page)
  return { tamanho: `${b.w}x${b.h}`, fps: Math.round(((b.quadros - a.quadros) * 1000) / (b.em - a.em)) }
}

const foto = (page, nome) => page.screenshot({ path: join(PASTA, `${nome}.png`) }).catch(() => {})

async function transmitir(page) {
  await page.getByRole('button', { name: 'Compartilhar tela' }).first().click()
  const dialogo = page.getByRole('dialog', { name: 'Compartilhe sua tela' })
  await dialogo.waitFor({ timeout: 15000 })
  await dialogo.getByRole('button', { name: 'Aplicativos' }).click()
  await dialogo.getByText(JANELA).first().click({ timeout: 15000 })
  await foto(page, '1-seletor')
  await dialogo.getByRole('button', { name: 'Compartilhar', exact: true }).click()
}

const abrirJanela = () => new Promise((ok, falha) => {
  const filho = spawn(process.env.BANCADA_BIN, ['janela', ...TAMANHO, '60', 'jogo'], { stdio: ['ignore', 'pipe', 'ignore'] })
  filho.on('error', falha)
  filho.stdout.once('data', (d) => ok({ filho, hwnd: String(d).trim() }))
})
const mexer = (hwnd, acao) => execFileSync(process.env.BANCADA_BIN, ['mexer', hwnd, acao])

let falhou = false
let a
let b
let janela = await abrirJanela()
try {
  const { ana, bia, serverId } = await prepararSala()
  ;[a, b] = await Promise.all([abrirApp('ana', 9331), abrirApp('bia', 9332)])
  await Promise.all([login(a.page, ana), login(b.page, bia)])
  await entrarNaVoz(a.page, serverId)
  await entrarNaVoz(b.page, serverId)

  await transmitir(a.page)
  await waitFor('o motor nativo assumiu a live', helpers, (p) => p.length === 1, 15000)
  await b.page.getByRole('button', { name: 'Assistir transmissão' }).first().click({ timeout: 30000 })
  await waitFor('a bia recebe no tamanho da fonte', () => video(b.page), (v) => v?.w === LARGURA && v.quadros > 60)
  const ritmo = await fps(b.page)
  check('fluidez no app da bia', ritmo.fps >= 50, ritmo)
  await foto(a.page, '2-ana-ao-vivo')
  await foto(b.page, '3-bia-assistindo')

  mexer(janela.hwnd, 'minimizar')
  await dormir(1500)
  await foto(a.page, '4-ana-minimizada')
  mexer(janela.hwnd, 'restaurar')
  await dormir(1500)
  check('voltou ao ritmo depois de minimizar', (await fps(b.page, 3)).fps >= 50, 'ok')

  // O <video> da live nova começa a contar do zero: é assim que se sabe que trocou.
  const antes = (await video(b.page)).quadros
  const caiu = Date.now()
  process.kill(helpers()[0])
  await waitFor('o motor caiu: o Chromium assume a mesma janela', () => video(b.page), (v) => v && v.quadros < antes, 20000)
  console.log(`a bia ficou ${((Date.now() - caiu) / 1000).toFixed(1)} s sem a live`)
  check('sem motor nativo depois da queda', helpers().length === 0, helpers())
  await foto(b.page, '5-bia-depois-da-queda')
  check('a live segue andando pelo Chromium', (await fps(b.page, 3)).fps > 10, 'ok')

  mexer(janela.hwnd, 'fechar')
  // `exact`: "Parar de compartilhar tela" também contém o nome.
  const parada = a.page.getByRole('button', { name: 'Compartilhar tela', exact: true })
  await waitFor('janela fechada encerra a live', () => parada.count(), (n) => n > 0, 15000)

  janela = await abrirJanela()
  await transmitir(a.page)
  await waitFor('uma queda só: a live seguinte volta ao motor nativo', helpers, (p) => p.length === 1, 15000)
} catch (error) {
  falhou = true
  console.error(error)
  if (a) await foto(a.page, 'erro-ana')
  if (b) await foto(b.page, 'erro-bia')
} finally {
  console.log('imagens em', PASTA)
  for (const processo of apps) spawnSync('taskkill', ['/PID', String(processo.pid), '/T', '/F'])
  janela.filho.kill()
}
process.exit(falhou ? 1 : 0)
