// E2E FULL da restrição de notificações e gestão de pedidos de entrada apenas
// para administradores e dono do servidor (issue #999), com Docker Postgres 17,
// backend Go real, frontend Web Vite, WebSocket real e Playwright gravando vídeo
// e screenshots.
//
// Uso:
//   node scripts/e2e-pedidos-entrada-administrador.mjs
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
const SHOTS = path.join(EVIDENCIAS, 'pedidos-entrada-admin-screenshots')
const FINAL_VIDEO = path.join(EVIDENCIAS, 'e2e-pedidos-entrada-administrador.webm')
const PG_CONTAINER = 'salinha-e2e-joinreq-pg'
const SERVER_NAME = 'Clube E2E 999'

const PERM_MANAGE_SERVER = 1 << 3 // 8
const PERM_ADMINISTRATOR = 1 << 7 // 128

let PG_PORT = 0
let BACKEND_PORT = 0
let VITE_PORT = 0
let APP = ''
let BACKEND_URL = ''
let API = ''
let WS_URL = ''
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

const tmpDir = mkdtempSync(path.join(tmpdir(), 'salinha-e2e-joinreq-'))
const videoTempDir = path.join(tmpDir, 'videos')
mkdirSync(videoTempDir, { recursive: true })
const backendBin = path.join(tmpDir, process.platform === 'win32' ? 'concord-e2e.exe' : 'concord-e2e')
const backendLog = path.join(tmpDir, 'backend.log')
const viteLog = path.join(tmpDir, 'vite.log')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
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

function spawnBackend() {
  const fd = openSync(backendLog, 'a')
  return spawn(backendBin, [], {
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
      PUBLIC_URL: APP
    }
  })
}

async function waitForBackend(proc) {
  await waitFor('backend responder', async () => {
    if (proc && proc.exitCode !== null) {
      throw new Error(`backend saiu com código ${proc.exitCode}`)
    }
    const res = await fetch(`${API}/xp-events/active`)
    return res.status < 500
  }, 60000, 500)
  console.log('Backend pronto.')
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
  return spawn(process.execPath, [viteBin, 'preview', '--config', 'vite.web.config.ts', '--outDir', outDir, '--host', '127.0.0.1', '--port', String(VITE_PORT), '--strictPort'], {
    cwd: FRONTEND_DIR,
    stdio: ['ignore', fd, fd],
    env: { ...process.env, WEB_BACKEND_URL: BACKEND_URL }
  })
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

function connectWs(user, serverId) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS_URL}?token=${user.token}`)
    const client = {
      ws,
      events: [],
      mark: () => client.events.length,
      since: (mark, type) => client.events.slice(mark).filter((ev) => ev.type === type),
      close: () => {
        try { ws.close() } catch { /* ignore */ }
      }
    }
    ws.onmessage = (e) => {
      try { client.events.push(JSON.parse(e.data)) } catch { /* ignore */ }
    }
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'subscribe', payload: { room: `server:${serverId}` } }))
      ws.send(JSON.stringify({ type: 'subscribe', payload: { room: `user:${user.id}` } }))
      resolve(client)
    }
    ws.onerror = (e) => reject(new Error(`ws error (${user.name}): ${e.message ?? ''}`))
  })
}

async function dismissDialogs(page) {
  for (let quiet = 0; quiet < 3;) {
    await page.waitForTimeout(450)
    const open = await page.getByRole('dialog').count()
    if (open) await page.keyboard.press('Escape')
    quiet = open ? 0 : quiet + 1
  }
}

async function loginOnPage(page, user) {
  await page.goto(APP + 'login', { waitUntil: 'domcontentloaded' })
  await page.locator('input[autocomplete=username]').waitFor({ timeout: 120000 })
  await page.fill('input[autocomplete=username]', user.email)
  await page.fill('input[type=password]', user.password)
  await page.click('button[type=submit]')
  await page.waitForURL((url) => !url.href.includes('login'), { timeout: 120000 })
  await dismissDialogs(page)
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
  await loginOnPage(page, user)
  return { context, page }
}

const pause = (page, ms = 700) => page.waitForTimeout(ms)
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
const railBadge = (page) => page.locator('[role="img"][aria-label*="pedido de entrada"], [role="img"][aria-label*="pedidos de entrada"]')
const pendingRowBtn = (page, label) => page.getByRole('button', { name: label, exact: true })

async function openServer(page, serverName = SERVER_NAME) {
  await page.getByRole('button', { name: serverName, exact: true }).click()
  await page.locator('aside button', { hasText: serverName }).first().waitFor({ timeout: 15000 })
  await pause(page, 600)
}

let backendProc = null
let viteProc = null
let browser = null
const contexts = []
const pages = {}
const wsClients = []

try {
  PG_PORT = await getFreePort()
  BACKEND_PORT = await getFreePort()
  VITE_PORT = await getFreePort()
  APP = `http://127.0.0.1:${VITE_PORT}/`
  BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`
  API = `${BACKEND_URL}/api`
  WS_URL = `ws://127.0.0.1:${BACKEND_PORT}/ws`
  DB_URL = `postgres://concord-user:concord-password@127.0.0.1:${PG_PORT}/concord?sslmode=disable`
  console.log(`Portas alocadas: pg=${PG_PORT}, backend=${BACKEND_PORT}, vite=${VITE_PORT}`)

  for (const f of readdirSync(SHOTS)) {
    if (f.endsWith('.png')) unlinkSync(path.join(SHOTS, f))
  }

  startPostgres()
  await waitForPostgres()
  buildBackend()
  backendProc = spawnBackend()
  await waitForBackend(backendProc)

  const run = Date.now().toString(36)
  const { api, request, makeUser } = createE2E({ api: API, run, readLog: () => readFileSync(backendLog, 'utf8') })
  const [dono, admin, gerente, membro, cand1, cand2, cand3] = await Promise.all([
    makeUser('DonoReq'),
    makeUser('AdminReq'),
    makeUser('GerenteReq'),
    makeUser('MembroReq'),
    makeUser('CandUm'),
    makeUser('CandDois'),
    makeUser('CandTres')
  ])
  console.log(`Usuários criados: dono=${dono.id}, admin=${admin.id}, gerente=${gerente.id}, membro=${membro.id}`)

  const srv = await api('/servers', { method: 'POST', token: dono.token, body: { name: SERVER_NAME } })
  const sid = srv.id
  const { code } = await api(`/servers/${sid}/invite-code`, { token: dono.token })
  for (const u of [admin, gerente, membro]) {
    await api('/invites/join', { method: 'POST', token: u.token, body: { code } })
  }

  const adminRole = await api(`/servers/${sid}/roles`, {
    method: 'POST',
    token: dono.token,
    body: { name: 'Admin', permissions: PERM_ADMINISTRATOR }
  })
  const gerenteRole = await api(`/servers/${sid}/roles`, {
    method: 'POST',
    token: dono.token,
    body: { name: 'Gerente', permissions: PERM_MANAGE_SERVER }
  })
  await api(`/servers/${sid}/members/${admin.id}/roles/${adminRole.id}`, { method: 'PUT', token: dono.token })
  await api(`/servers/${sid}/members/${gerente.id}/roles/${gerenteRole.id}`, { method: 'PUT', token: dono.token })

  // Coloca o servidor no rank global para aceitar pedidos de entrada.
  runSync('docker', [
    'exec', PG_CONTAINER,
    'psql', '-U', 'concord-user', '-d', 'concord',
    '-c', `INSERT INTO server_levels (server_id, xp) VALUES ('${sid}', 100) ON CONFLICT (server_id) DO UPDATE SET xp = 100;`
  ])
  await api(`/servers/${sid}/ranking-visibility`, { method: 'PUT', token: dono.token, body: { show: true } })
  const rank = await api('/server-ranking', { token: cand1.token })
  const rankedEntry = (rank.entries ?? []).find((e) => e.server_id === sid)
  check('Setup: servidor aparece visível no rank global', Boolean(rankedEntry && rankedEntry.name === SERVER_NAME), JSON.stringify(rank.entries))

  // Conecta clientes WebSocket reais antes do primeiro pedido.
  const [wsDono, wsAdmin, wsGerente, wsMembro] = await Promise.all([
    connectWs(dono, sid),
    connectWs(admin, sid),
    connectWs(gerente, sid),
    connectWs(membro, sid)
  ])
  wsClients.push(wsDono, wsAdmin, wsGerente, wsMembro)
  await sleep(700)

  // === Cenário 1: API + WebSocket ao criar o primeiro pedido ===
  const marks = {
    dono: wsDono.mark(),
    admin: wsAdmin.mark(),
    gerente: wsGerente.mark(),
    membro: wsMembro.mark()
  }
  const req1Res = await request(`/servers/${sid}/join-request`, { method: 'POST', token: cand1.token })
  check('1. CandUm envia pedido de entrada (201 pending)', req1Res.status === 201 && req1Res.body?.state === 'pending', `${req1Res.status} ${req1Res.text}`)
  await sleep(800)

  check('1. WS server:join_requests chegou ao dono', wsDono.since(marks.dono, 'server:join_requests').length >= 1)
  check('1. WS server:join_requests chegou ao admin (ADMINISTRATOR)', wsAdmin.since(marks.admin, 'server:join_requests').length >= 1)
  check('1. WS server:join_requests NÃO chegou ao gerente (só MANAGE_SERVER)', wsGerente.since(marks.gerente, 'server:join_requests').length === 0)
  check('1. WS server:join_requests NÃO chegou ao membro comum', wsMembro.since(marks.membro, 'server:join_requests').length === 0)

  const countsDono = await api('/join-requests/counts', { token: dono.token })
  const countsAdmin = await api('/join-requests/counts', { token: admin.token })
  const countsGerente = await api('/join-requests/counts', { token: gerente.token })
  const countsMembro = await api('/join-requests/counts', { token: membro.token })
  check('1. /join-requests/counts retorna 1 para dono', countsDono?.[sid] === 1, JSON.stringify(countsDono))
  check('1. /join-requests/counts retorna 1 para admin', countsAdmin?.[sid] === 1, JSON.stringify(countsAdmin))
  check('1. /join-requests/counts omite servidor para gerente', !(sid in (countsGerente ?? {})), JSON.stringify(countsGerente))
  check('1. /join-requests/counts omite servidor para membro', !(sid in (countsMembro ?? {})), JSON.stringify(countsMembro))

  const listDono = await request(`/servers/${sid}/join-requests`, { token: dono.token })
  const listAdmin = await request(`/servers/${sid}/join-requests`, { token: admin.token })
  const listGerente = await request(`/servers/${sid}/join-requests`, { token: gerente.token })
  const listMembro = await request(`/servers/${sid}/join-requests`, { token: membro.token })
  const req1Id = listAdmin.body?.[0]?.id
  check('1. GET join-requests 200 com CandUm para dono', listDono.status === 200 && listDono.body?.length === 1, `${listDono.status}`)
  check('1. GET join-requests 200 com CandUm para admin', listAdmin.status === 200 && Boolean(req1Id), `${listAdmin.status}`)
  check('1. GET join-requests 403 missing_permission para gerente', listGerente.status === 403 && listGerente.body?.code === 'missing_permission', `${listGerente.status} ${listGerente.text}`)
  check('1. GET join-requests 403 missing_permission para membro', listMembro.status === 403 && listMembro.body?.code === 'missing_permission', `${listMembro.status} ${listMembro.text}`)

  for (const [label, user] of [['gerente', gerente], ['membro', membro]]) {
    const condutaRes = await request(`/servers/${sid}/join-requests/${req1Id}/conduta`, { token: user.token })
    const approveRes = await request(`/servers/${sid}/join-requests/${req1Id}/approve`, { method: 'POST', token: user.token })
    const declineRes = await request(`/servers/${sid}/join-requests/${req1Id}/decline`, { method: 'POST', token: user.token })
    check(`1. ${label} recebe 403 em conduta/approve/decline`,
      condutaRes.status === 403 && condutaRes.body?.code === 'missing_permission' &&
      approveRes.status === 403 && approveRes.body?.code === 'missing_permission' &&
      declineRes.status === 403 && declineRes.body?.code === 'missing_permission',
      `conduta=${condutaRes.status} approve=${approveRes.status} decline=${declineRes.status}`)
  }

  // Sobe o bundle Web no Vite preview e abre os clientes Playwright.
  viteProc = startVite()
  await waitForVite(viteProc)

  const defaultChrome = process.platform === 'win32'
    ? ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => existsSync(p))
    : undefined
  browser = await chromium.launch({ executablePath: process.env.CHROME ?? defaultChrome })

  // === Cenário 2: UI — membro comum ===
  const membroClient = await openClient(browser, membro, { onPage: (p) => { pages.membro = p } })
  contexts.push(membroClient.context)
  const membroPage = membroClient.page
  await openServer(membroPage)
  await pause(membroPage, 600)
  check('2. UI membro NÃO vê selo vermelho no ícone', (await railBadge(membroPage).count()) === 0)
  check('2. UI membro NÃO vê faixa de pedidos nos canais', (await pendingRowBtn(membroPage, '1 pedido de entrada').count()) === 0)
  await shot(membroPage, '01-membro-sem-indicador')

  // === Cenário 3: UI — gerente (só MANAGE_SERVER) ===
  const gerenteClient = await openClient(browser, gerente, { onPage: (p) => { pages.gerente = p } })
  contexts.push(gerenteClient.context)
  const gerentePage = gerenteClient.page
  await openServer(gerentePage)
  await pause(gerentePage, 600)
  check('3. UI gerente NÃO vê selo vermelho no ícone', (await railBadge(gerentePage).count()) === 0)
  check('3. UI gerente NÃO vê faixa de pedidos nos canais', (await pendingRowBtn(gerentePage, '1 pedido de entrada').count()) === 0)
  await gerentePage.locator('aside button', { hasText: SERVER_NAME }).first().click()
  await gerentePage.getByRole('menuitem', { name: 'Configurações do servidor' }).click()
  const gerenteSettings = gerentePage.getByRole('dialog', { name: 'Configurações do servidor' }).or(gerentePage.locator('[aria-label="Configurações do servidor"]')).first()
  await gerenteSettings.waitFor({ timeout: 15000 })
  await pause(gerentePage, 600)
  check('3. UI gerente vê Perfil do servidor e Convites', (await gerenteSettings.getByRole('button', { name: 'Perfil do servidor' }).isVisible()) && (await gerenteSettings.getByRole('button', { name: 'Convites' }).isVisible()))
  check('3. UI gerente NÃO vê seção Pedidos de entrada', (await gerenteSettings.getByRole('button', { name: /Pedidos de entrada/ }).count()) === 0)
  await shot(gerentePage, '02-gerente-sem-badge-e-sem-secao')

  // === Cenário 4: UI — admin (ADMINISTRATOR) e dono ===
  const adminClient = await openClient(browser, admin, { record: true, onPage: (p) => { pages.admin = p } })
  contexts.push(adminClient.context)
  const adminPage = adminClient.page
  await adminPage.locator('[role="img"][aria-label="1 pedido de entrada"]').waitFor({ timeout: 15000 })
  check('4. UI admin vê selo vermelho "1 pedido de entrada" no ícone', true)
  await openServer(adminPage)
  await pendingRowBtn(adminPage, '1 pedido de entrada').waitFor({ timeout: 15000 })
  check('4. UI admin vê faixa "1 pedido de entrada" nos canais', true)
  await pendingRowBtn(adminPage, '1 pedido de entrada').click()
  const adminSettings = adminPage.locator('[aria-label="Configurações do servidor"]').first()
  await adminSettings.waitFor({ timeout: 15000 })
  await adminSettings.getByText(`@${cand1.username}`).waitFor({ timeout: 15000 })
  await pause(adminPage, 700)
  check('4. UI admin abre Pedidos de entrada com CandUm e botões Aceitar/Recusar',
    (await adminSettings.getByRole('button', { name: 'Aceitar' }).isVisible()) &&
    (await adminSettings.getByRole('button', { name: 'Recusar' }).isVisible()))
  await shot(adminPage, '03-admin-badge-e-secao')

  const donoClient = await openClient(browser, dono, { onPage: (p) => { pages.dono = p } })
  contexts.push(donoClient.context)
  const donoPage = donoClient.page
  await donoPage.locator('[role="img"][aria-label="1 pedido de entrada"]').waitFor({ timeout: 15000 })
  await openServer(donoPage)
  await pendingRowBtn(donoPage, '1 pedido de entrada').waitFor({ timeout: 15000 })
  await pause(donoPage, 600)
  check('4. UI dono vê selo vermelho e faixa "1 pedido de entrada"', true)
  await shot(donoPage, '04-dono-badge-e-faixa')

  // === Cenário 5: Revogação e restauração dinâmica do cargo Admin (tempo real) ===
  await api(`/servers/${sid}/members/${admin.id}/roles/${adminRole.id}`, { method: 'DELETE', token: dono.token })
  await waitFor('admin perder badge, faixa e aba Pedidos de entrada em tempo real', async () => {
    const badgeCount = await railBadge(adminPage).count()
    const rowCount = await pendingRowBtn(adminPage, '1 pedido de entrada').count()
    const tabCount = await adminPage.locator('[aria-label="Configurações do servidor"] button', { hasText: 'Pedidos de entrada' }).count()
    return badgeCount === 0 && rowCount === 0 && tabCount === 0
  }, 15000, 300)
  check('5. Rebaixar admin fecha/esconde Pedidos de entrada, selo e faixa sem reload', true)
  // Fecha configurações se ainda estiverem abertas em outra aba para mostrar barra + canais limpos.
  await adminPage.keyboard.press('Escape')
  await pause(adminPage, 600)
  await shot(adminPage, '05-admin-rebaixado-sem-badge')

  await api(`/servers/${sid}/members/${admin.id}/roles/${adminRole.id}`, { method: 'PUT', token: dono.token })
  await adminPage.locator('[role="img"][aria-label="1 pedido de entrada"]').waitFor({ timeout: 15000 })
  await pendingRowBtn(adminPage, '1 pedido de entrada').waitFor({ timeout: 15000 })
  check('5. Restaurar cargo Admin traz selo e faixa de volta em tempo real', true)

  // === Cenário 6: Segundo pedido + aprovar e recusar pela UI ===
  const req2Res = await request(`/servers/${sid}/join-request`, { method: 'POST', token: cand2.token })
  check('6. CandDois envia segundo pedido (201 pending)', req2Res.status === 201 && req2Res.body?.state === 'pending', `${req2Res.status} ${req2Res.text}`)
  await adminPage.locator('[role="img"][aria-label="2 pedidos de entrada"]').waitFor({ timeout: 15000 })
  await pause(gerentePage, 800)
  check('6. UI admin sobe para "2 pedidos de entrada" em tempo real', true)
  check('6. UI gerente continua sem selo vermelho', (await railBadge(gerentePage).count()) === 0)

  await pendingRowBtn(adminPage, '2 pedidos de entrada').click()
  await adminSettings.waitFor({ timeout: 15000 })
  const cand1Item = adminSettings.locator('li', { hasText: `@${cand1.username}` })
  const cand2Item = adminSettings.locator('li', { hasText: `@${cand2.username}` })
  await cand1Item.waitFor({ timeout: 15000 })
  await cand2Item.waitFor({ timeout: 15000 })
  await cand1Item.getByRole('button', { name: 'Aceitar' }).click()
  await cand1Item.waitFor({ state: 'detached', timeout: 15000 })
  await cand2Item.getByRole('button', { name: 'Recusar' }).click()
  await cand2Item.waitFor({ state: 'detached', timeout: 15000 })
  await adminSettings.getByText('Nenhum pedido de entrada no momento.').waitFor({ timeout: 15000 })
  check('6. Admin aceita CandUm e recusa CandDois pela UI', true)
  await adminPage.keyboard.press('Escape')
  await waitFor('selo sumir para admin e dono', async () => {
    return (await railBadge(adminPage).count()) === 0 && (await railBadge(donoPage).count()) === 0
  }, 15000, 300)
  check('6. Selo some em tempo real para admin e dono após resolver todos', true)
  await shot(adminPage, '06-apos-aprovar-e-recusar')

  const cand1Servers = await api('/servers', { token: cand1.token })
  const cand2Servers = await api('/servers', { token: cand2.token })
  check('6. API confirma CandUm membro e CandDois não membro',
    (cand1Servers ?? []).some((s) => s.id === sid) && !(cand2Servers ?? []).some((s) => s.id === sid))

  // === Cenário 7: Logout + troca de conta no mesmo navegador (regressão endSessionState) ===
  const req3Res = await request(`/servers/${sid}/join-request`, { method: 'POST', token: cand3.token })
  check('7. CandTres envia pedido (201 pending)', req3Res.status === 201 && req3Res.body?.state === 'pending', `${req3Res.status} ${req3Res.text}`)
  await adminPage.locator('[role="img"][aria-label="1 pedido de entrada"]').waitFor({ timeout: 15000 })
  await adminPage.getByRole('button', { name: 'Configurações do usuário' }).click()
  await adminPage.getByRole('button', { name: 'Sair', exact: true }).click()
  await adminPage.waitForURL((url) => url.href.includes('login'), { timeout: 30000 })
  await loginOnPage(adminPage, membro)
  await openServer(adminPage)
  await pause(adminPage, 900)
  check('7. Após logout de admin e login de membro, nenhum selo vaza', (await railBadge(adminPage).count()) === 0)
  check('7. Após logout de admin e login de membro, nenhuma faixa vaza', (await pendingRowBtn(adminPage, '1 pedido de entrada').count()) === 0)
  await shot(adminPage, '07-troca-conta-sem-vazamento')

  // === Cenário 8: Responsividade (768 px e 360 px) na seção Pedidos de entrada ===
  await pendingRowBtn(donoPage, '1 pedido de entrada').click()
  const donoSettings = donoPage.locator('[aria-label="Configurações do servidor"]').first()
  await donoSettings.waitFor({ timeout: 15000 })
  await donoSettings.getByText(`@${cand3.username}`).waitFor({ timeout: 15000 })

  await donoPage.setViewportSize({ width: 768, height: 800 })
  await pause(donoPage, 700)
  const overflow768 = await donoPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  check('8. Sem overflow horizontal em 768 px', overflow768 <= 1, `overflow=${overflow768}`)
  await shot(donoPage, '08-responsivo-768')

  await donoPage.setViewportSize({ width: 360, height: 740 })
  await pause(donoPage, 700)
  const overflow360 = await donoPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  check('8. Sem overflow horizontal em 360 px', overflow360 <= 1, `overflow=${overflow360}`)
  await shot(donoPage, '09-responsivo-360')

  // Finaliza vídeo gravado do contexto admin.
  const video = adminPage.video()
  for (const ctx of contexts) {
    if (ctx !== adminClient.context) await ctx.close().catch(() => {})
  }
  await adminPage.close()
  const rawVideoPath = video ? await video.path() : null
  await adminClient.context.close()
  contexts.length = 0

  if (rawVideoPath) {
    copyFileSync(rawVideoPath, FINAL_VIDEO)
    const size = statSync(FINAL_VIDEO).size
    console.log(`VIDEO=${FINAL_VIDEO} (${size} bytes)`)
  }
} catch (err) {
  failures.push(String(err))
  console.error('ERRO E2E:', err)
  for (const [name, p] of Object.entries(pages)) {
    if (p && !p.isClosed()) {
      await p.screenshot({ path: path.join(SHOTS, `debug-${name}.png`) }).catch(() => {})
    }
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
  for (const ws of wsClients) ws.close()
  for (const ctx of contexts) await ctx.close().catch(() => {})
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
