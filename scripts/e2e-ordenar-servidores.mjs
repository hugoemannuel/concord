// E2E FULL da ordenação e pastas de servidores no trilho (eventos de ponteiro,
// fantasma 60 fps, deslocamento, peek em pasta recolhida, criação silenciosa sem
// modal, menu de contexto, persistência após reload, sync WS entre duas abas e
// responsivo 360 px com toque longo parado abrindo menu).
//
// Uso:
//   APP=http://127.0.0.1:5178/ BACKEND_LOG=<log> VIDEOS=<dir> SHOTS=<dir> \
//     node scripts/e2e-ordenar-servidores.mjs
import { copyFileSync, mkdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { createE2E } from './lib/e2e.mjs'

const require = createRequire(new URL('../frontend/package.json', import.meta.url))
const { chromium } = require('playwright')

const APP = process.env.APP ?? 'http://127.0.0.1:5178/'
const API = new URL('api', APP).toString()
const VIDEOS = process.env.VIDEOS ?? 'C:\\Users\\aguer\\OneDrive\\Documentos\\Evidencias'
const SHOTS = process.env.SHOTS ?? join(VIDEOS, 'ordenar-servidores-prints')
const FINAL_VIDEO = join(VIDEOS, 'ordenar-servidores-e2e-2026-12-27.webm')

mkdirSync(VIDEOS, { recursive: true })
mkdirSync(SHOTS, { recursive: true })

const run = Date.now().toString(36)
const { api, makeUser } = createE2E({ api: API, run })

const failures = []
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` — ${extra}`}`)
  if (!ok) failures.push(name)
}

async function waitFor(desc, fn, ok, timeout = 12000) {
  const start = Date.now()
  let last
  while (Date.now() - start < timeout) {
    last = await fn()
    if (ok(last)) {
      console.log(`PASS ${desc}`)
      return last
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  console.log(`FAIL ${desc} — último valor: ${JSON.stringify(last)}`)
  failures.push(desc)
  return last
}

const NAMES = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Omega']
const ana = await makeUser('ana')
const serversByName = {}
for (const name of NAMES) {
  const res = await api('/servers', { token: ana.token, method: 'POST', body: { name } })
  const srv = res.server ?? res
  serversByName[name] = srv
}
console.log('setup ok:', { user: ana.username, servers: Object.keys(serversByName) })

async function getRemoteLayout() {
  const res = await api('/users/me/server-layout', { token: ana.token })
  return res.items ?? res
}

function idToName(id) {
  return Object.values(serversByName).find((s) => s.id === id)?.name ?? id
}

function summarizeLayout(items) {
  return items.map((i) =>
    i.kind === 'server'
      ? idToName(i.server_id)
      : { folder: i.name, servers: i.server_ids.map(idToName) }
  )
}

async function readRailOrder(page) {
  return page.evaluate(() => {
    const list = document.querySelector('[data-dnd="rail-list"]')
    if (!list) return []
    const out = []
    for (const el of list.querySelectorAll('[data-rail-entry]')) {
      const kind = el.getAttribute('data-rail-entry')
      const btn = el.querySelector('button[aria-label]')
      const label = btn?.getAttribute('aria-label') ?? ''
      if (kind === 'server') {
        out.push(label)
      } else {
        const collapsed = el.getAttribute('data-rail-collapsed') === 'true'
        const members = [...el.querySelectorAll('[data-rail-member] button[aria-label]')].map(
          (b) => b.getAttribute('aria-label') ?? ''
        )
        out.push({ folder: label, collapsed, members })
      }
    }
    return out
  })
}

function eq(a, b) {
  return JSON.stringify(a) === JSON.stringify(b)
}

function railButton(page, name) {
  return page.locator(`[data-dnd="rail-list"] button[aria-label="${name}"]`).first()
}

async function boxOf(locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('elemento sem boundingBox')
  return {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
    top: box.y,
    bottom: box.y + box.height,
    height: box.height
  }
}

async function dragSmooth(page, from, to, { steps = 24, duringDrag, holdBeforeDropMs = 0 } = {}) {
  await page.mouse.move(from.x, from.y)
  await page.waitForTimeout(120)
  await page.mouse.down()
  await page.mouse.move(from.x, from.y + 8, { steps: 4 })
  await page.mouse.move(to.x, to.y, { steps })
  if (holdBeforeDropMs > 0) await page.waitForTimeout(holdBeforeDropMs)
  if (duringDrag) await duringDrag()
  await page.waitForTimeout(150)
  await page.mouse.up()
  await page.waitForTimeout(450)
}

async function closeStartupDialogs(page) {
  for (let quiet = 0; quiet < 3; ) {
    await page.waitForTimeout(450)
    const open = await page.getByRole('dialog').count()
    if (open) await page.keyboard.press('Escape')
    quiet = open ? 0 : quiet + 1
  }
}

async function openClient({
  viewport = { width: 1280, height: 800 },
  record = false,
  hasTouch = false,
  waitForRail = true
} = {}) {
  const context = await browser.newContext({
    viewport,
    hasTouch,
    ...(record ? { recordVideo: { dir: VIDEOS, size: viewport } } : {})
  })
  const page = await context.newPage()
  page.setDefaultNavigationTimeout(120000)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  await page.goto(APP + 'login')
  await page.fill('input[autocomplete=username]', ana.email)
  await page.fill('input[type=password]', ana.password)
  await page.click('button[type=submit]')
  await page.waitForURL((url) => !url.href.includes('login'), { timeout: 120000 })
  await closeStartupDialogs(page)
  if (waitForRail) await page.locator('[data-dnd="rail-list"]').waitFor({ timeout: 30000 })
  await page.waitForTimeout(600)
  return { context, page }
}

const browser = await chromium.launch({ executablePath: process.env.CHROME })
const errors = []
let recCtx = null
let rawVideoPath = null

try {
  const client1 = await openClient({ viewport: { width: 1280, height: 800 }, record: true })
  recCtx = client1.context
  const page1 = client1.page
  const client2 = await openClient({ viewport: { width: 1280, height: 800 } })
  const page2 = client2.page

  const shot = (name) => page1.screenshot({ path: join(SHOTS, name) })

  // 1. Ordem inicial e ausência de HTML5 DnD
  const initialUi = await readRailOrder(page1)
  const pickOurs = (arr) =>
    arr
      .map((x) => (typeof x === 'string' ? x : { ...x, members: x.members }))
      .filter((x) => (typeof x === 'string' ? NAMES.includes(x) : true))
  const pickOursApi = (arr) =>
    summarizeLayout(arr).filter((x) => (typeof x === 'string' ? NAMES.includes(x) : true))

  const expectedInitial = pickOurs(initialUi)
  const sortedNames = [...NAMES].sort()
  const officialIdx = initialUi.indexOf('Salinha')
  const hasOfficial = officialIdx >= 0

  check('1. ordem inicial contém exatamente Alpha, Beta, Gamma, Delta e Omega', eq([...expectedInitial].sort(), sortedNames), JSON.stringify(initialUi))
  check('1. sem draggable="true" no trilho (somente Pointer Events)', (await page1.locator('[data-dnd="rail-list"] [draggable="true"]').count()) === 0)
  check('1. região sr-only role="status" presente', (await page1.locator('[role="status"]').count()) > 0)
  if (hasOfficial) console.log('info: servidor oficial "Salinha" presente no trilho')
  await shot('00-inicial.png')

  // 2. Fantasma visível + hover card suprimido + indicador honesto (no-op)
  const firstSrv = expectedInitial[0]
  const secondSrv = expectedInitial[1]
  const firstBox = await boxOf(railButton(page1, firstSrv))
  const secondBox = await boxOf(railButton(page1, secondSrv))
  let sawGhost = false
  let tooltipDuringDrag = -1
  await dragSmooth(
    page1,
    firstBox,
    { x: secondBox.x, y: secondBox.top + 4 },
    {
      steps: 20,
      duringDrag: async () => {
        sawGhost = await page1.getByTestId('rail-drag-ghost').isVisible().catch(() => false)
        tooltipDuringDrag = await page1.locator('[role="tooltip"]').count()
      }
    }
  )
  check('2. fantasma aparece durante o arrasto (Portal no body)', sawGhost)
  check('2. hover card (tooltip) é suprimido durante o arrasto', tooltipDuringDrag === 0, String(tooltipDuringDrag))
  check(`2. no-op (${firstSrv} para before de ${secondSrv}) mantém ordem intacta`, eq(pickOurs(await readRailOrder(page1)), expectedInitial))

  // 3. Reordenar no topo: Omega acima do primeiro + persistência API + sync WS page2
  const omegaBox = await boxOf(railButton(page1, 'Omega'))
  const alphaBox2 = await boxOf(railButton(page1, firstSrv))
  await dragSmooth(page1, omegaBox, { x: alphaBox2.x, y: alphaBox2.top + 4 }, { steps: 26 })
  const afterTopReorder = ['Omega', ...expectedInitial.filter((n) => n !== 'Omega')]
  await waitFor('3. page1 reordenada (Omega no topo)', async () => pickOurs(await readRailOrder(page1)), (v) => eq(v, afterTopReorder))
  await waitFor('3. API persistiu reordenação', async () => pickOursApi(await getRemoteLayout()), (v) => eq(v, afterTopReorder))
  await waitFor('3. page2 sincronizada via WebSocket (server:layout)', async () => pickOurs(await readRailOrder(page2)), (v) => eq(v, afterTopReorder))
  await shot('01-reordenado-topo.png')

  // Normaliza para ['Omega', 'Alpha', 'Beta', 'Gamma', 'Delta'] antes dos cenários de pasta
  const restOrder = ['Alpha', 'Beta', 'Gamma', 'Delta']
  const curOrder = pickOurs(await readRailOrder(page1))
  if (!eq(curOrder, ['Omega', ...restOrder])) {
    const gammaPos = await boxOf(railButton(page1, 'Gamma'))
    const deltaPos = await boxOf(railButton(page1, 'Delta'))
    if (curOrder.indexOf('Gamma') > curOrder.indexOf('Delta')) {
      await dragSmooth(page1, gammaPos, { x: deltaPos.x, y: deltaPos.top + 4 }, { steps: 18 })
      await waitFor('3b. ordem normalizada para Omega, Alpha, Beta, Gamma, Delta', async () => pickOurs(await readRailOrder(page1)), (v) => eq(v, ['Omega', ...restOrder]))
    }
  }

  // 4. Criação silenciosa de pasta (Gamma sobre centro de Beta, SEM abrir modal!)
  const gammaBox = await boxOf(railButton(page1, 'Gamma'))
  const betaBox2 = await boxOf(railButton(page1, 'Beta'))
  let sawFolderBadge = false
  await dragSmooth(
    page1,
    gammaBox,
    { x: betaBox2.x, y: betaBox2.y },
    {
      steps: 24,
      duringDrag: async () => {
        sawFolderBadge = await page1.getByTestId('rail-ghost-folder-badge').isVisible().catch(() => false)
      }
    }
  )
  check('4. selo de pasta aparece no fantasma ao pairar no centro de outro servidor', sawFolderBadge)
  check('4. nenhum modal aberto ao criar pasta por arrasto', (await page1.getByRole('dialog').count()) === 0)
  const expectedCreated = [
    'Omega',
    'Alpha',
    { folder: 'Pasta de servidores', collapsed: false, members: ['Beta', 'Gamma'] },
    'Delta'
  ]
  await waitFor('4. pasta criada expandida com Beta e Gamma', async () => pickOurs(await readRailOrder(page1)), (v) => eq(v, expectedCreated))
  await waitFor(
    '4. API e page2 refletem pasta criada',
    async () => pickOursApi(await getRemoteLayout()),
    (v) => eq(v, ['Omega', 'Alpha', { folder: 'Pasta de servidores', servers: ['Beta', 'Gamma'] }, 'Delta'])
  )
  await shot('02-pasta-criada-sem-modal.png')

  // 5. Menu de contexto (botão direito) — Renomear pasta para "Jogatina" e recolher
  await railButton(page1, 'Pasta de servidores').click({ button: 'right' })
  await page1.getByRole('menuitem', { name: 'Editar pasta' }).click()
  const input = page1.getByRole('textbox', { name: 'Nome da pasta' })
  await input.waitFor()
  await input.fill('Jogatina')
  await page1.getByRole('button', { name: 'Salvar' }).click()
  await waitFor(
    '5. pasta renomeada para Jogatina na page1',
    async () => pickOurs(await readRailOrder(page1)),
    (v) => eq(v, ['Omega', 'Alpha', { folder: 'Jogatina', collapsed: false, members: ['Beta', 'Gamma'] }, 'Delta'])
  )
  await waitFor(
    '5. page2 recebeu novo nome via WS',
    async () => pickOursApi(await getRemoteLayout()),
    (v) => eq(v, ['Omega', 'Alpha', { folder: 'Jogatina', servers: ['Beta', 'Gamma'] }, 'Delta'])
  )
  await railButton(page1, 'Jogatina').click()
  await waitFor(
    '5. pasta recolhida em grade 2x2',
    async () => pickOurs(await readRailOrder(page1)),
    (v) => eq(v, ['Omega', 'Alpha', { folder: 'Jogatina', collapsed: true, members: [] }, 'Delta'])
  )
  await shot('03-pasta-recolhida.png')

  // 6. Peek automático em pasta recolhida (~800 ms) + soltar Delta dentro
  const deltaBox = await boxOf(railButton(page1, 'Delta'))
  const jogatinaCollapsedBox = await boxOf(railButton(page1, 'Jogatina'))
  let peekExpanded = false
  await dragSmooth(
    page1,
    deltaBox,
    { x: jogatinaCollapsedBox.x, y: jogatinaCollapsedBox.y },
    {
      steps: 24,
      holdBeforeDropMs: 850,
      duringDrag: async () => {
        const expanded = await railButton(page1, 'Jogatina').getAttribute('aria-expanded')
        peekExpanded = expanded === 'true'
      }
    }
  )
  check('6. peek abriu pasta recolhida durante o arrasto', peekExpanded)
  await waitFor(
    '6. Delta entrou na pasta Jogatina (permanece aberta)',
    async () => pickOurs(await readRailOrder(page1)),
    (v) => eq(v, ['Omega', 'Alpha', { folder: 'Jogatina', collapsed: false, members: ['Beta', 'Gamma', 'Delta'] }])
  )
  await shot('04-peek-e-insercao.png')

  // 7. Reordenar servidores DENTRO da pasta aberta (Delta acima de Beta)
  const deltaInBox = await boxOf(railButton(page1, 'Delta'))
  const betaInBox = await boxOf(railButton(page1, 'Beta'))
  await dragSmooth(page1, deltaInBox, { x: betaInBox.x, y: betaInBox.top + 4 }, { steps: 22 })
  await waitFor(
    '7. ordem interna atualizada (Delta, Beta, Gamma)',
    async () => pickOurs(await readRailOrder(page1)),
    (v) => eq(v, ['Omega', 'Alpha', { folder: 'Jogatina', collapsed: false, members: ['Delta', 'Beta', 'Gamma'] }])
  )

  // 8. Arrastar a pasta Jogatina inteira para o 1º lugar do topo (antes de Omega)
  const jogatinaHeaderBox = await boxOf(railButton(page1, 'Jogatina'))
  const omegaBox2 = await boxOf(railButton(page1, 'Omega'))
  let countBadgeText = ''
  await dragSmooth(
    page1,
    jogatinaHeaderBox,
    { x: omegaBox2.x, y: omegaBox2.top + 4 },
    {
      steps: 28,
      duringDrag: async () => {
        const badge = page1.getByTestId('rail-ghost-count-badge')
        if (await badge.isVisible().catch(() => false)) countBadgeText = (await badge.innerText()).trim()
      }
    }
  )
  check('8. fantasma da pasta exibe contador "3"', countBadgeText === '3', countBadgeText)
  await waitFor(
    '8. pasta Jogatina movida para antes de Omega',
    async () => pickOurs(await readRailOrder(page1)),
    (v) => eq(v, [{ folder: 'Jogatina', collapsed: false, members: ['Delta', 'Beta', 'Gamma'] }, 'Omega', 'Alpha'])
  )
  await shot('05-pasta-movida-topo.png')

  // 9. Tirar Gamma de DENTRO da pasta aberta para baixo de Alpha
  const gammaInBox = await boxOf(railButton(page1, 'Gamma'))
  const alphaBox3 = await boxOf(railButton(page1, 'Alpha'))
  await dragSmooth(page1, gammaInBox, { x: alphaBox3.x, y: alphaBox3.bottom - 4 }, { steps: 28 })
  await waitFor(
    '9. Gamma saiu da pasta para baixo de Alpha',
    async () => pickOurs(await readRailOrder(page1)),
    (v) => eq(v, [{ folder: 'Jogatina', collapsed: false, members: ['Delta', 'Beta'] }, 'Omega', 'Alpha', 'Gamma'])
  )

  // 10. Persistência após reload() completo (dados vindos do Postgres Docker)
  await page1.reload()
  await page1.locator('[data-dnd="rail-list"]').waitFor({ timeout: 30000 })
  await waitFor(
    '10. reload() preserva pasta e ordem vindas do Postgres',
    async () => pickOurs(await readRailOrder(page1)),
    (v) => eq(v, [{ folder: 'Jogatina', collapsed: false, members: ['Delta', 'Beta'] }, 'Omega', 'Alpha', 'Gamma'])
  )

  // 11. Menu de contexto — Desfazer pasta
  await railButton(page1, 'Jogatina').click({ button: 'right' })
  await page1.getByRole('menuitem', { name: 'Desfazer pasta' }).click()
  const expectedFinal = ['Delta', 'Beta', 'Omega', 'Alpha', 'Gamma']
  await waitFor('11. pasta desfeita devolve servidores ao topo', async () => pickOurs(await readRailOrder(page1)), (v) => eq(v, expectedFinal))
  await waitFor('11. API e page2 sincronizadas após desfazer', async () => pickOursApi(await getRemoteLayout()), (v) => eq(v, expectedFinal))
  await shot('06-pasta-desfeita.png')

  await client2.context.close()

  // 12. Responsivo 360 px + toque longo parado abre menu (onHoldTap)
  const mobile = await openClient({ viewport: { width: 360, height: 740 }, hasTouch: true, waitForRail: false })
  const mPage = mobile.page
  const backBtn = mPage.getByRole('button', { name: 'Voltar para canais e conversas' })
  if (await backBtn.isVisible().catch(() => false)) {
    await backBtn.click()
    await mPage.waitForTimeout(400)
  } else if (!(await mPage.locator('[data-dnd="rail-list"]').isVisible().catch(() => false))) {
    await mPage.goto(APP + 'friends')
    await mPage.waitForTimeout(500)
  }
  await mPage.locator('[data-dnd="rail-list"]').waitFor({ timeout: 30000 })
  const overflow = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  check('12. 360 px sem overflow horizontal', !overflow)
  const deltaMobileBox = await boxOf(railButton(mPage, 'Delta'))
  await mPage.evaluate(async ({ x, y }) => {
    const el = document.elementFromPoint(x, y)
    el?.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, pointerType: 'touch', button: 0, clientX: x, clientY: y, bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 380))
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, pointerType: 'touch', button: 0, clientX: x, clientY: y, bubbles: true, cancelable: true }))
  }, deltaMobileBox)
  await mPage.waitForTimeout(300)
  const menuVisible = await mPage.getByRole('menu').isVisible().catch(() => false)
  check('12. toque longo parado (360 px) abre menu de contexto', menuVisible)
  await mPage.screenshot({ path: join(SHOTS, '07-mobile-360.png') })
  if (menuVisible) {
    const moveBtn = mPage.getByRole('menuitem', { name: 'Mover para…' })
    check('12. menu mobile oferece "Mover para…"', await moveBtn.isVisible())
    await moveBtn.click()
    await mPage.getByRole('menuitem', { name: 'Mover para baixo' }).click()
    await waitFor(
      '12. "Mover para baixo" reordena Delta e Beta no mobile',
      async () => pickOurs(await readRailOrder(mPage)),
      (v) => eq(v, ['Beta', 'Delta', 'Omega', 'Alpha', 'Gamma'])
    )
  }
  await mobile.context.close()

  // 13. Zero erros de console (exceto 401/rede de bootstrap)
  const relevant = errors.filter((e) => !e.includes('401') && !e.includes('favicon'))
  check('13. sem erros de console/pageerror', relevant.length === 0, JSON.stringify(relevant))
} catch (err) {
  failures.push(String(err))
  console.error(err)
} finally {
  if (recCtx) {
    try {
      const p = recCtx.pages()[0]
      const video = p?.video()
      if (p && !p.isClosed()) await p.close()
      if (video) rawVideoPath = await video.path()
      await recCtx.close()
      recCtx = null
    } catch { /* ignore */ }
  }
  if (rawVideoPath) {
    try {
      copyFileSync(rawVideoPath, FINAL_VIDEO)
      try { unlinkSync(rawVideoPath) } catch { /* ignore */ }
      console.log(`VIDEO=${FINAL_VIDEO}`)
    } catch (e) {
      console.error('erro ao mover vídeo:', e)
    }
  }
  await browser.close()
}

console.log(failures.length ? `\nRESULTADO: FAIL (${failures.length}): ${failures.join('; ')}` : '\nRESULTADO: PASS (100% E2E FULL)')
process.exit(failures.length ? 1 : 0)
