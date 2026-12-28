// E2E FULL do Painel de Eventos de XP (/admin/eventos-xp) com Docker Postgres 17,
// backend Go real, frontend Web Vite e Playwright gravando vídeo e screenshots.
//
// Uso:
//   node scripts/e2e-painel-eventos-xp.mjs
import { execFileSync, spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync, statSync, unlinkSync } from 'node:fs'
import { createRequire } from 'node:module'
import net from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createE2E } from './lib/e2e.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BACKEND_DIR = path.join(ROOT, 'backend')
const FRONTEND_DIR = path.join(ROOT, 'frontend')
const require = createRequire(path.join(FRONTEND_DIR, 'package.json'))
const { chromium } = require('playwright')

const EVIDENCIAS = process.env.EVIDENCIAS ?? 'C:\\Users\\aguer\\OneDrive\\Documentos\\Evidencias'
const SHOTS = path.join(EVIDENCIAS, 'painel-eventos-xp-screenshots')
const FINAL_VIDEO = path.join(EVIDENCIAS, 'e2e-painel-eventos-xp-full.webm')
const PG_CONTAINER = 'salinha-e2e-xpevents-pg'
let PG_PORT = 0
let BACKEND_PORT = 0
let VITE_PORT = 0
let APP = ''
let BACKEND_URL = ''
let API = ''
let DB_URL = ''

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      server.close((err) => (err ? reject(err) : resolve(port)))
    })
    server.on('error', reject)
  })
}

mkdirSync(EVIDENCIAS, { recursive: true })
mkdirSync(SHOTS, { recursive: true })

const tmpDir = mkdtempSync(path.join(tmpdir(), 'salinha-e2e-xp-'))
const videoTempDir = path.join(tmpDir, 'videos')
mkdirSync(videoTempDir, { recursive: true })
const backendBin = path.join(tmpDir, process.platform === 'win32' ? 'concord-e2e.exe' : 'concord-e2e')
const backendLog = path.join(tmpDir, 'backend.log')
const viteLog = path.join(tmpDir, 'vite.log')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const pad = (n) => String(n).padStart(2, '0')
const toLocalInput = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`

const failures = []
const pageErrors = []
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${cond ? '' : '  ' + extra}`)
  if (!cond) failures.push(`${name}${extra ? ` (${extra})` : ''}`)
}

function runSync(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { stdio: 'pipe', encoding: 'utf8', ...opts })
}

async function waitFor(label, fn, timeoutMs = 60000, intervalMs = 500) {
  const deadline = Date.now() + timeoutMs
  let lastErr = ''
  while (Date.now() < deadline) {
    try {
      const ok = await fn()
      if (ok) return
    } catch (err) {
      lastErr = err?.message ?? String(err)
    }
    await sleep(intervalMs)
  }
  throw new Error(`Timeout aguardando ${label}${lastErr ? `: ${lastErr}` : ''}`)
}

function startPostgres() {
  try {
    runSync('docker', ['rm', '-f', PG_CONTAINER])
  } catch {
    // ignore
  }
  let image = 'postgres:17.11'
  try {
    runSync('docker', ['image', 'inspect', image])
  } catch {
    try {
      runSync('docker', ['image', 'inspect', 'postgres:17'])
      image = 'postgres:17'
    } catch {
      console.log(`Imagem local não encontrada; iniciando pull/run de ${image}...`)
    }
  }
  console.log(`Subindo Postgres Docker (${image}) na porta ${PG_PORT}...`)
  runSync('docker', [
    'run', '-d',
    '--name', PG_CONTAINER,
    '-p', `127.0.0.1:${PG_PORT}:5432`,
    '-e', 'POSTGRES_USER=concord-user',
    '-e', 'POSTGRES_PASSWORD=concord-password',
    '-e', 'POSTGRES_DB=concord',
    image
  ])
}

async function waitForPostgres() {
  await waitFor('Postgres ficar pronto', () => {
    try {
      runSync('docker', ['exec', PG_CONTAINER, 'pg_isready', '-U', 'concord-user', '-d', 'concord'])
      return true
    } catch {
      return false
    }
  }, 60000, 1000)
  console.log('Postgres pronto.')
}

function buildBackend() {
  console.log('Compilando backend Go...')
  execFileSync('go', ['build', '-o', backendBin, './cmd'], { cwd: BACKEND_DIR, stdio: 'inherit' })
}

function spawnBackend(techIds = '') {
  const fd = openSync(backendLog, 'a')
  const proc = spawn(backendBin, [], {
    cwd: BACKEND_DIR,
    stdio: ['ignore', fd, fd],
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(BACKEND_PORT),
      DATABASE_URL: DB_URL,
      JWT_SECRET: 'e2e-jwt-secret-super-seguro-com-mais-de-32-chars',
      LIVEKIT_API_KEY: 'concord',
      LIVEKIT_API_SECRET: 'e2e-livekit-secret-super-seguro-com-mais-de-32-chars',
      SMTP_HOST: '',
      RESEND_API_KEY: '',
      PUBLIC_URL: APP,
      TECH_TEAM_USER_IDS: techIds
    }
  })
  return proc
}

async function waitForBackend(proc) {
  await waitFor('backend responder', async () => {
    if (proc && proc.exitCode !== null) {
      throw new Error(`backend saiu com código ${proc.exitCode}`)
    }
    const res = await fetch(`${API}/xp-events/active`)
    return res.status < 500
  }, 60000, 500)
}

function startVite() {
  const viteBin = path.join(FRONTEND_DIR, 'node_modules', 'vite', 'bin', 'vite.js')
  const outDir = path.join(tmpDir, 'dist-web')
  console.log('Compilando bundle web (vite build -> tmp)...')
  execFileSync(process.execPath, [viteBin, 'build', '--config', 'vite.web.config.ts', '--outDir', outDir], {
    cwd: FRONTEND_DIR,
    stdio: 'inherit',
    env: { ...process.env, WEB_BACKEND_URL: BACKEND_URL }
  })
  console.log(`Subindo Vite preview em 127.0.0.1:${VITE_PORT}...`)
  const fd = openSync(viteLog, 'a')
  const proc = spawn(process.execPath, [viteBin, 'preview', '--config', 'vite.web.config.ts', '--outDir', outDir, '--host', '127.0.0.1', '--port', String(VITE_PORT), '--strictPort'], {
    cwd: FRONTEND_DIR,
    stdio: ['ignore', fd, fd],
    env: { ...process.env, WEB_BACKEND_URL: BACKEND_URL }
  })
  return proc
}

async function waitForVite(proc) {
  await waitFor('Vite web responder', async () => {
    if (proc && proc.exitCode !== null) {
      throw new Error(`vite preview saiu com código ${proc.exitCode}`)
    }
    const res = await fetch(APP)
    return res.status === 200
  }, 60000, 500)
  console.log('Vite web pronto.')
}

async function killProcess(proc) {
  if (!proc || proc.killed || proc.exitCode !== null) return
  proc.kill()
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 4000)
    proc.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
  })
}

// Acha uma data/hora futura livre que não colida com o feriado nem com eventos existentes.
function findFreeSlot({ startDaysAhead, hour, durationHours, avoidEvents }) {
  const ranges = avoidEvents
    .filter(Boolean)
    .map((e) => [Date.parse(e.starts_at), Date.parse(e.ends_at)])
  // Evita dias de feriado nacional fixos próximos (1/1, 21/4, 1/5, 7/9, 12/10, 2/11, 15/11, 20/11, 25/12) e Carnaval 2027 (8-9/2).
  const isKnownHolidayDay = (d) => {
    const md = `${d.getMonth() + 1}-${d.getDate()}`
    const ymd = `${d.getFullYear()}-${md}`
    return ['1-1', '4-21', '5-1', '9-7', '10-12', '11-2', '11-15', '11-20', '12-25'].includes(md)
      || ['2027-2-8', '2027-2-9', '2027-3-26', '2027-5-27'].includes(ymd)
  }
  const touchesKnownHoliday = (start, end) => {
    for (let t = new Date(start.getFullYear(), start.getMonth(), start.getDate()); t.getTime() < end.getTime(); t.setDate(t.getDate() + 1)) {
      if (isKnownHolidayDay(t)) return true
    }
    return false
  }
  for (let offset = startDaysAhead; offset < startDaysAhead + 60; offset++) {
    const start = new Date()
    start.setDate(start.getDate() + offset)
    start.setHours(hour, 0, 0, 0)
    const end = new Date(start.getTime() + durationHours * 3600_000)
    if (touchesKnownHoliday(start, end)) continue
    const overlaps = ranges.some(([s, e]) => start.getTime() < e && s < end.getTime())
    if (!overlaps) return start
  }
  throw new Error('Não encontrei janela livre futura para o teste E2E')
}

async function openClient(browser, user, { viewport = { width: 1280, height: 800 }, record = false, onPage } = {}) {
  const context = await browser.newContext({
    viewport,
    hasTouch: viewport.width < 600,
    ...(record ? { recordVideo: { dir: videoTempDir, size: viewport } } : {})
  })
  const page = await context.newPage()
  if (onPage) onPage(page)
  page.setDefaultNavigationTimeout(120000)
  page.setDefaultTimeout(120000)
  page.on('pageerror', (e) => pageErrors.push(`[${user.name}] ${e.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(`[browser:${user.name}]`, msg.text())
  })
  page.on('response', (res) => {
    if (res.status() >= 400) console.error(`[http:${user.name}] ${res.status()} ${res.url()}`)
  })
  await page.goto(APP + 'login', { waitUntil: 'domcontentloaded' })
  await page.locator('input[autocomplete=username]').waitFor({ timeout: 120000 })
  await page.fill('input[autocomplete=username]', user.email)
  await page.fill('input[type=password]', user.password)
  await page.click('button[type=submit]')
  await page.waitForURL((url) => !url.href.includes('login'), { timeout: 120000 })
  for (let quiet = 0; quiet < 3;) {
    await page.waitForTimeout(450)
    const open = await page.getByRole('dialog').count()
    if (open) await page.keyboard.press('Escape')
    quiet = open ? 0 : quiet + 1
  }
  return { context, page }
}

const pause = (page, ms = 750) => page.waitForTimeout(ms)
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) })

let backendProc = null
let viteProc = null
let browser = null
let adminCtx = null
let userCtx = null
let adminPageRef = null
let userPageRef = null

try {
  // Aloca portas livres dinamicamente para evitar colisão com processos residuais.
  PG_PORT = await getFreePort()
  BACKEND_PORT = await getFreePort()
  VITE_PORT = await getFreePort()
  APP = `http://127.0.0.1:${VITE_PORT}/`
  BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`
  API = `${BACKEND_URL}/api`
  DB_URL = `postgres://concord-user:concord-password@127.0.0.1:${PG_PORT}/concord?sslmode=disable`
  console.log(`Portas alocadas: pg=${PG_PORT}, backend=${BACKEND_PORT}, vite=${VITE_PORT}`)

  // Limpa screenshots anteriores nesta pasta para manter a evidência limpa.
  for (const f of readdirSync(SHOTS)) {
    if (f.endsWith('.png')) unlinkSync(path.join(SHOTS, f))
  }

  startPostgres()
  await waitForPostgres()
  buildBackend()

  console.log('Boot 1 do backend (bootstrap de usuários)...')
  backendProc = spawnBackend('')
  await waitForBackend(backendProc)

  const run = Date.now().toString(36)
  const { api, request, makeUser } = createE2E({ api: API, run, readLog: () => readFileSync(backendLog, 'utf8') })
  const admin = await makeUser('AdminXP')
  const comum = await makeUser('ComumXP')
  console.log(`Usuários criados: admin=${admin.id}, comum=${comum.id}`)

  console.log(`Reiniciando backend com TECH_TEAM_USER_IDS=${admin.id}...`)
  await killProcess(backendProc)
  backendProc = spawnBackend(admin.id)
  await waitForBackend(backendProc)
  // Aguarda um instante para o ticker inicial do xpevent sortear e gravar o primeiro evento.
  await sleep(1500)

  viteProc = startVite()
  await waitForVite(viteProc)

  // Cenário 1a: API fora do time responde 404.
  const deniedApi = await request('/admin/xp-events', { token: comum.token })
  check('1. API /api/admin/xp-events retorna 404 para quem não é do time', deniedApi.status === 404, `status=${deniedApi.status}`)

  const asAdmin = (p, opts = {}) => api(p, { token: admin.token, ...opts })

  const defaultChrome = process.platform === 'win32'
    ? ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => existsSync(p))
    : undefined
  browser = await chromium.launch({ executablePath: process.env.CHROME ?? defaultChrome })
  const adminClient = await openClient(browser, admin, {
    viewport: { width: 1280, height: 800 },
    record: true,
    onPage: (p) => { adminPageRef = p }
  })
  adminCtx = adminClient.context
  const page = adminClient.page
  adminPageRef = page

  const userClient = await openClient(browser, comum, {
    viewport: { width: 1280, height: 800 },
    onPage: (p) => { userPageRef = p }
  })
  userCtx = userClient.context
  const userPage = userClient.page

  // Cenário 1b: UI fora do time vê "Página não encontrada.".
  await userPage.goto(APP + 'admin/eventos-xp')
  await userPage.getByText('Página não encontrada.').waitFor({ timeout: 30000 })
  check('1. UI /admin/eventos-xp esconde painel para usuário comum', await userPage.getByText('Página não encontrada.').isVisible())

  // Mantém usuário comum em /friends pronto para conferir WS em tempo real.
  await userPage.goto(APP + 'friends')
  await pause(userPage, 800)

  // Cenário 2: Visão geral sem "Só pela API, ainda sem tela" e aba Eventos de XP após Desempenho.
  await page.goto(APP + 'admin/visao-geral')
  await page.getByRole('tab', { name: 'Eventos de XP' }).waitFor({ timeout: 30000 })
  await pause(page, 900)
  check('2. Visão geral não mostra "Só pela API, ainda sem tela"', (await page.getByText('Só pela API, ainda sem tela').count()) === 0)
  const tabNames = await page.getByRole('tab').allInnerTexts()
  const idxPerf = tabNames.findIndex((t) => t.trim() === 'Desempenho')
  const idxXp = tabNames.findIndex((t) => t.trim() === 'Eventos de XP')
  check('2. Aba Eventos de XP fica logo após Desempenho', idxPerf >= 0 && idxXp === idxPerf + 1, JSON.stringify(tabNames))
  await shot(page, '01-visao-geral-sem-api-only-1280')

  await page.getByRole('tab', { name: 'Eventos de XP' }).click()
  await page.getByRole('heading', { name: 'Ativo agora' }).waitFor({ timeout: 15000 })
  await page.getByText('Sorteado').first().waitFor({ timeout: 15000 })
  await pause(page, 900)
  check('2. Aba exibe evento Sorteado automático e Próximo feriado', await page.getByText('Feriado (3x)').isVisible())
  await shot(page, '02-aba-eventos-xp-inicial-1280')

  const initialOverview = await asAdmin('/admin/xp-events')
  const holiday = initialOverview.next_holiday
  const initialDrawn = initialOverview.upcoming.find((e) => !e.manual)
  check('2. API retorna próximo feriado e sorteado inicial', Boolean(holiday && initialDrawn))

  // Cenário 3: Bloqueio de colisão com feriado (409).
  const holidayCollision = new Date(Date.parse(holiday.starts_at) + 10 * 3600_000)
  await page.getByRole('button', { name: 'Novo evento' }).click()
  const formModal = page.getByRole('dialog', { name: 'Novo evento de XP' })
  await formModal.waitFor()
  await formModal.getByRole('button', { name: 'Agendar data' }).click()
  await formModal.locator('input[name="starts_at"]').fill(toLocalInput(holidayCollision))
  await formModal.getByRole('button', { name: '1 h', exact: true }).click()
  await pause(page, 500)
  await formModal.getByRole('button', { name: 'Agendar evento', exact: true }).click()
  await formModal.getByRole('alert').getByText('A data escolhida coincide com um feriado ou outro evento.').waitFor({ timeout: 10000 })
  check('3. Bloqueia colisão com feriado (409)', true)
  await shot(page, '03-bloqueio-colisao-feriado-1280')

  // Cenário 4: Agendar evento manual futuro + Banner em tempo real (WS) para usuário comum.
  const manualStart = findFreeSlot({
    startDaysAhead: 2,
    hour: 15,
    durationHours: 2,
    avoidEvents: [holiday, ...initialOverview.upcoming, initialOverview.active]
  })
  await formModal.locator('select[name="kind"]').selectOption('happy_hour')
  await formModal.locator('input[name="starts_at"]').fill(toLocalInput(manualStart))
  await formModal.getByRole('button', { name: '2 h', exact: true }).click()
  await pause(page, 500)
  await formModal.getByRole('button', { name: 'Agendar evento', exact: true }).click()
  await page.getByText('Evento agendado.').waitFor({ timeout: 10000 })
  await pause(page, 900)
  check('4. Evento manual agendado com selo Manual', (await page.getByText('Manual').count()) >= 1)
  await shot(page, '04-manual-agendado-1280')

  const afterManualCheck = await asAdmin('/admin/xp-events')
  const expectedNextAfterManual = [...afterManualCheck.upcoming, holiday]
    .filter(Boolean)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0]
  const expectedKindName = {
    happy_hour: 'Happy Hour',
    weekend: 'Weekend XP',
    madrugada: 'Madrugada Premiada',
    maratona: 'Maratona Salinha',
    surpresa: 'Evento Surpresa',
    feriado: 'Feriado Especial'
  }[expectedNextAfterManual.kind]
  await userPage.locator('section[aria-label^="Próximo evento de XP:"]').getByText(expectedKindName).waitFor({ timeout: 15000 })
  check(`4. Usuário comum vê o mais próximo no banner (${expectedKindName})`, true)
  await shot(userPage, '05-usuario-ve-proximo-banner-1280')

  // Cenário 5: Bloqueio de colisão com outro evento agendado (409).
  await page.getByRole('button', { name: 'Novo evento', exact: true }).click()
  await formModal.waitFor()
  await formModal.getByRole('button', { name: 'Agendar data', exact: true }).click()
  await formModal.locator('input[name="starts_at"]').fill(toLocalInput(manualStart))
  await formModal.getByRole('button', { name: '1 h', exact: true }).click()
  await formModal.getByRole('button', { name: 'Agendar evento', exact: true }).click()
  await formModal.getByRole('alert').getByText('A data escolhida coincide com um feriado ou outro evento.').waitFor({ timeout: 10000 })
  check('5. Bloqueia colisão com evento já agendado (409)', true)
  await formModal.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await pause(page, 400)

  // Cenário 6: Alterar data, tipo e duração (48h) do próximo evento sorteado.
  const afterManual = await asAdmin('/admin/xp-events')
  const manualEv = afterManual.upcoming.find((e) => e.manual)
  const drawnEv = afterManual.upcoming.find((e) => !e.manual)
  const drawnCard = page.locator('li', { hasText: 'Sorteado' }).first()
  await drawnCard.getByRole('button', { name: 'Alterar data', exact: true }).click()
  const editModal = page.getByRole('dialog', { name: 'Alterar evento de XP' })
  await editModal.waitFor()
  const newDrawnStart = findFreeSlot({
    startDaysAhead: 6,
    hour: 10,
    durationHours: 48,
    avoidEvents: [holiday, manualEv, afterManual.active]
  })
  await editModal.locator('select[name="kind"]').selectOption('weekend')
  await editModal.locator('input[name="starts_at"]').fill(toLocalInput(newDrawnStart))
  await editModal.getByRole('button', { name: '2 d', exact: true }).click()
  await pause(page, 600)
  await editModal.getByRole('button', { name: 'Salvar alteração', exact: true }).click()
  await page.getByText('Evento atualizado.').waitFor({ timeout: 10000 })
  await pause(page, 900)
  const afterEdit = await asAdmin('/admin/xp-events')
  const editedDrawn = afterEdit.upcoming.find((e) => e.id === drawnEv.id)
  const editedDurMin = Math.round((Date.parse(editedDrawn.ends_at) - Date.parse(editedDrawn.starts_at)) / 60_000)
  check('6. Sorteado alterado para Weekend XP com 48 h (2 d)', editedDrawn?.kind === 'weekend' && editedDurMin === 2880, JSON.stringify(editedDrawn))
  await shot(page, '06-sorteado-alterado-48h-1280')
  // Com o sorteado movido para depois do manual, o banner do usuário comum atualiza via WS para Happy Hour!
  await userPage.locator('section[aria-label^="Próximo evento de XP:"]').getByText('Happy Hour').waitFor({ timeout: 15000 })
  check('6. Banner do usuário comum atualiza via WS para manual mais próximo (Happy Hour)', true)
  await shot(userPage, '06b-usuario-ve-manual-ws-1280')

  // Cenário 7: Cancelar sorteado futuro -> re-sorteio automático imediato + Histórico.
  await page.locator('li', { hasText: 'Sorteado' }).first().getByRole('button', { name: 'Cancelar', exact: true }).click()
  const cancelDrawnModal = page.getByRole('dialog', { name: 'Cancelar evento agendado?' })
  await cancelDrawnModal.waitFor()
  check(
    '7. Modal avisa sobre re-sorteio automático',
    await cancelDrawnModal.getByText('Este evento será cancelado e o sistema sorteará automaticamente outro no lugar.').isVisible()
  )
  await shot(page, '07-modal-cancelar-sorteado-1280')
  await cancelDrawnModal.getByRole('button', { name: 'Cancelar evento', exact: true }).click()
  await page.getByText('Evento cancelado.').waitFor({ timeout: 10000 })
  await pause(page, 900)

  const afterCancelDrawn = await asAdmin('/admin/xp-events')
  const newDrawn = afterCancelDrawn.upcoming.find((e) => !e.manual)
  const cancelledInHistory = afterCancelDrawn.history.find((e) => e.id === drawnEv.id && e.status === 'cancelled')
  check('7. Novo sorteado diferente foi criado automaticamente', Boolean(newDrawn && newDrawn.id !== drawnEv.id))
  check('7. Sorteado cancelado aparece no Histórico recente como Cancelado', Boolean(cancelledInHistory))
  await shot(page, '08-apos-cancelar-resortear-1280')

  // Cenário 8: Disparar evento agora + Banner ativo em tempo real + Encerrar agora.
  await page.getByRole('button', { name: 'Novo evento', exact: true }).click()
  await formModal.waitFor()
  await formModal.getByRole('button', { name: 'Começar agora', exact: true }).click()
  await formModal.locator('select[name="kind"]').selectOption('surpresa')
  await formModal.getByRole('button', { name: '30 min', exact: true }).click()
  await pause(page, 500)
  await formModal.getByRole('button', { name: 'Disparar agora', exact: true }).click()
  await page.getByText('Evento disparado.').waitFor({ timeout: 10000 })
  await page.getByRole('button', { name: 'Encerrar agora', exact: true }).waitFor({ timeout: 10000 })
  await pause(page, 900)
  check('8. Evento ativo exibe Evento Surpresa e Encerrar agora', await page.getByRole('button', { name: 'Encerrar agora', exact: true }).isVisible())
  await shot(page, '09-evento-ativo-1280')

  await userPage.locator('section[aria-label="Evento de XP ativo"]').getByText('Evento Surpresa').waitFor({ timeout: 15000 })
  check('8. Usuário comum vê Evento Surpresa ativo em tempo real (WS)', true)
  await shot(userPage, '10-usuario-ve-ativo-banner-1280')

  await page.getByRole('button', { name: 'Encerrar agora', exact: true }).click()
  const cancelActiveModal = page.getByRole('dialog', { name: 'Encerrar evento agora?' })
  await cancelActiveModal.waitFor()
  await cancelActiveModal.getByRole('button', { name: 'Encerrar agora', exact: true }).click()
  await page.getByText('Nenhum evento de XP ativo agora.').waitFor({ timeout: 10000 })
  check('8. Encerrar agora volta para estado vazio', true)
  await pause(page, 600)

  // Cenário 9: Cancelar o manual futuro agendado.
  await page.locator('li', { hasText: 'Manual' }).first().getByRole('button', { name: 'Cancelar', exact: true }).click()
  const cancelManualModal = page.getByRole('dialog', { name: 'Cancelar evento agendado?' })
  await cancelManualModal.waitFor()
  check(
    '9. Modal avisa saída da agenda e do banner',
    await cancelManualModal.getByText('O evento sai da agenda e do banner de próximo evento.').isVisible()
  )
  await cancelManualModal.getByRole('button', { name: 'Cancelar evento', exact: true }).click()
  await pause(page, 800)

  // Cenário 10: Aba Auditoria exibe as 3 ações traduzidas.
  await page.getByRole('tab', { name: 'Auditoria' }).click()
  await page.locator('table').getByText('agendou um evento de XP').first().waitFor({ timeout: 15000 })
  await pause(page, 900)
  const auditHtml = await page.locator('table').innerText()
  check('10. Auditoria mostra "agendou um evento de XP"', auditHtml.includes('agendou um evento de XP'))
  check('10. Auditoria mostra "alterou um evento de XP"', auditHtml.includes('alterou um evento de XP'))
  check('10. Auditoria mostra "cancelou um evento de XP"', auditHtml.includes('cancelou um evento de XP'))
  check('10. Auditoria mostra alvo "Evento de XP"', auditHtml.includes('Evento de XP'))
  await shot(page, '11-auditoria-eventos-xp-1280')

  // Cenário 11: Responsividade (768 px e 360 px).
  await page.getByRole('tab', { name: 'Eventos de XP' }).click()
  await page.getByRole('heading', { name: 'Ativo agora' }).waitFor({ timeout: 15000 })
  await page.setViewportSize({ width: 768, height: 800 })
  await pause(page, 700)
  const overflow768 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  check('11. Sem overflow horizontal em 768 px', overflow768 <= 1, `overflow=${overflow768}`)
  await shot(page, '12-responsivo-768')

  await page.setViewportSize({ width: 360, height: 740 })
  await pause(page, 700)
  const overflow360 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  check('11. Sem overflow horizontal em 360 px', overflow360 <= 1, `overflow=${overflow360}`)
  await shot(page, '13-responsivo-360')

  // Fecha contextos para finalizar flush do vídeo.
  const video = page.video()
  await userCtx.close()
  userCtx = null
  await page.close()
  const rawVideoPath = video ? await video.path() : null
  await adminCtx.close()
  adminCtx = null

  if (rawVideoPath) {
    copyFileSync(rawVideoPath, FINAL_VIDEO)
    const size = statSync(FINAL_VIDEO).size
    console.log(`VIDEO=${FINAL_VIDEO} (${size} bytes)`)
  }
} catch (err) {
  failures.push(String(err))
  console.error('ERRO E2E:', err)
  if (adminPageRef) {
    await adminPageRef.screenshot({ path: path.join(SHOTS, 'debug-error.png') }).catch(() => {})
  }
  if (userPageRef) {
    await userPageRef.screenshot({ path: path.join(SHOTS, 'debug-user-error.png') }).catch(() => {})
  }
  if (existsSync(viteLog)) {
    const tail = readFileSync(viteLog, 'utf8').split(/\r?\n/).slice(-40).join('\n')
    console.error('--- ULTIMAS LINHAS DO VITE.LOG ---\n' + tail)
  }
  if (existsSync(backendLog)) {
    const tail = readFileSync(backendLog, 'utf8').split(/\r?\n/).slice(-40).join('\n')
    console.error('--- ULTIMAS LINHAS DO BACKEND.LOG ---\n' + tail)
  }
} finally {
  if (userCtx) await userCtx.close().catch(() => {})
  if (adminCtx) await adminCtx.close().catch(() => {})
  if (browser) await browser.close().catch(() => {})
  await killProcess(viteProc)
  await killProcess(backendProc)
  try {
    runSync('docker', ['rm', '-f', PG_CONTAINER])
    console.log(`Container ${PG_CONTAINER} removido.`)
  } catch {
    // ignore
  }
  try {
    rmSync(tmpDir, { recursive: true, force: true })
  } catch {
    // ignore
  }
}

if (pageErrors.length) {
  console.log('PAGE ERRORS:', pageErrors)
  failures.push(`${pageErrors.length} erro(s) de página`)
}
console.log(failures.length ? `\nFALHAS (${failures.length}): ${failures.join('; ')}` : '\nE2E FULL: TUDO CERTO!')
process.exit(failures.length ? 1 : 0)
