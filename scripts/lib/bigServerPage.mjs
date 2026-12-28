// O navegador do medidor de servidor grande: abre o app compilado, entra e mede cada cena.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { latency } from './bigServer.mjs'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const MB = 1024 * 1024

/** Tarefas longas e quadros, medidos dentro da página. */
function installProbe() {
  // O React marca cada componente com console.timeStamp: sem inspetor custa 0,1 µs, mas com o
  // do Playwright ligado vira um terço do tempo medido. Quem usa o app não tem inspetor.
  console.timeStamp = undefined
  const probe = { long: [], frames: [], events: [], sampling: false }
  window.__probe = probe
  new PerformanceObserver((l) => probe.long.push(...l.getEntries().map((e) => e.duration))).observe({ type: 'longtask', buffered: true })
  new PerformanceObserver((l) => probe.events.push(...l.getEntries().filter((e) => e.name === 'keydown').map((e) => e.duration))).observe({ type: 'event', durationThreshold: 16 })
  probe.sample = () => {
    probe.frames = []
    probe.sampling = true
    let last = performance.now()
    const step = (now) => {
      probe.frames.push(now - last)
      last = now
      if (probe.sampling) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
}

/** Memória somada dos processos do navegador (o que as fotos abertas ocupam não está no heap do JS). */
function processMemoryMB(pids) {
  if (process.platform === 'win32') {
    const cmd = `(Get-Process -Id ${pids.join(',')} -ErrorAction SilentlyContinue | Measure-Object PrivateMemorySize64 -Sum).Sum`
    return Number(execFileSync('powershell', ['-NoProfile', '-Command', cmd], { encoding: 'utf8' })) / MB
  }
  const rss = execFileSync('ps', ['-o', 'rss=', '-p', pids.join(',')], { encoding: 'utf8' })
  return rss.trim().split(/\s+/).reduce((sum, kb) => sum + Number(kb), 0) / 1024
}

/** Fecha os avisos da primeira entrada (novidades etc.), que cobrem o app. */
async function closeDialogs(page) {
  const cover = page.locator('.app-no-drag.fixed.inset-0, .app-no-drag.fixed.inset-x-0.bottom-0')
  for (let i = 0; i < 5 && (await cover.count()) > 0; i++) {
    await page.keyboard.press('Escape')
    await sleep(400)
  }
  if ((await cover.count()) > 0) throw new Error(`uma janela cobre o app: ${(await cover.first().innerText()).slice(0, 200)}`)
}

/** profile: pasta onde gravar o perfil de CPU de cada cena (.cpuprofile, abre no DevTools). */
export async function openApp({ chromium, app, user, cpu, profile }) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } })
  const page = await context.newPage()
  await page.addInitScript(installProbe)
  const cdp = await context.newCDPSession(page)
  // Tempo de processador, não de relógio: outro programa pesado aberto não entra na conta.
  await cdp.send('Performance.enable', { timeDomain: 'threadTicks' })
  await cdp.send('Network.enable')
  const net = { images: 0, bytes: 0, inflight: 0, last: Date.now(), presence: 0, api: [] }
  const images = new Set()
  cdp.on('Network.requestWillBeSent', (e) => {
    const { pathname, search } = new URL(e.request.url)
    // Leituras da abertura, para repetir com todos juntos (a presença de muita gente é um POST).
    const reads = e.request.method === 'GET' || pathname.startsWith('/api/presence')
    if (pathname.startsWith('/api/') && reads && !pathname.includes('/profile-media/')) net.api.push({ path: pathname + search, body: e.request.postData })
    if (!pathname.includes('/profile-media/')) return
    images.add(e.requestId)
    net.images++
    net.inflight++
    net.last = Date.now()
  })
  const done = (e) => {
    if (!images.delete(e.requestId)) return
    net.bytes += e.encodedDataLength ?? 0
    net.inflight--
    net.last = Date.now()
  }
  cdp.on('Network.loadingFinished', done)
  cdp.on('Network.loadingFailed', done)
  cdp.on('Network.webSocketFrameReceived', (e) => {
    net.presence += (e.response.payloadData.match(/"presence:update"/g) ?? []).length
  })

  await page.goto(`${app}login`)
  await page.fill('input[autocomplete=username]', user.email)
  await page.fill('input[type=password]', user.password)
  await page.click('button[type=submit]')
  await page.getByText('Adicionar amigo').first().waitFor({ timeout: 30_000 })
  await sleep(1500)
  await closeDialogs(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })

  const counters = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics')
    return Object.fromEntries(metrics.map((m) => [m.name, m.value]))
  }
  /** Tempo da página ocupada (ms) enquanto fn roda, e as tarefas que travaram a tela. */
  async function busy(scene, fn) {
    if (profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start') }
    await page.evaluate(() => { window.__probe.long = []; window.__probe.events = [] })
    const before = await counters()
    const extra = await fn()
    const after = await counters()
    if (profile) writeFileSync(path.join(profile, `${scene}.cpuprofile`), JSON.stringify((await cdp.send('Profiler.stop')).profile))
    const { long, events } = await page.evaluate(() => ({ long: window.__probe.long, events: window.__probe.events }))
    const spent = (name) => Math.round((after[name] - before[name]) * 1000)
    if (profile) console.error(`${scene}: script ${spent('ScriptDuration')}, estilo ${spent('RecalcStyleDuration')}, layout ${spent('LayoutDuration')}, tudo ${spent('TaskDuration')} ms`)
    return { ms: (after.TaskDuration - before.TaskDuration) * 1000, long, events, extra }
  }
  async function imagesSettled(quietMs = 800, limitMs = 60_000) {
    const start = Date.now()
    while (Date.now() - start < limitMs && (net.inflight > 0 || Date.now() - net.last < quietMs)) await sleep(50)
    return net.last
  }
  async function memoryMB() {
    const root = await browser.newBrowserCDPSession()
    const { processInfo } = await root.send('SystemInfo.getProcessInfo')
    await root.detach()
    return processMemoryMB(processInfo.map((p) => p.id))
  }
  return { page, cdp, net, counters, busy, imagesSettled, memoryMB, close: () => browser.close() }
}

/** Abrir o servidor pela primeira vez: até a lista aparecer, as fotos chegarem e a página sossegar. */
/** A lista tem de mostrar quem está conectado: com a presença quebrada o app fica leve de mentira. */
export async function checkOnline({ page }, expected) {
  const groups = await page.getByText(/^.+ — \d+$/).allInnerTexts()
  const online = groups.filter((g) => !g.startsWith('Offline')).reduce((sum, g) => sum + Number(g.split(' — ').pop()), 0)
  if (online < expected) throw new Error(`só ${online} de ${expected} pessoas conectadas aparecem online: ${groups.join(', ')}`)
}

export async function measureOpen(app, serverName) {
  const { page, net } = app
  Object.assign(net, { images: 0, bytes: 0, last: Date.now() })
  const memBefore = await app.memoryMB()
  const started = Date.now()
  const { ms, long, extra } = await app.busy('abrir', async () => {
    await page.getByRole('button', { name: serverName }).or(page.getByLabel(serverName)).first().click()
    await page.getByText(/^(Offline|Membros) — \d+/).first().waitFor({ timeout: 60_000 })
    const list = Date.now() - started
    // As fotos só começam depois da lista (loading="lazy"): espera a partir daqui.
    net.last = Date.now()
    const photos = (await app.imagesSettled()) - started
    return { list, photos: Math.max(photos, list) }
  })
  await app.cdp.send('HeapProfiler.collectGarbage')
  const c = await app.counters()
  return {
    'abrir: lista na tela (ms)': extra.list,
    'abrir: todas as fotos (ms)': extra.photos,
    'abrir: fotos pedidas': net.images,
    'abrir: fotos baixadas (MB)': net.bytes / MB,
    'abrir: página ocupada (ms)': ms,
    'abrir: maior travada (ms)': Math.max(0, ...long),
    'memória a mais no navegador (MB)': (await app.memoryMB()) - memBefore,
    'elementos na página': c.Nodes,
    'memória do JS (MB)': c.JSHeapUsedSize / MB
  }
}

/** Ninguém mexe em nada: o que o app gasta sozinho (animações, relógios). */
export async function measureIdle(app, seconds = 4) {
  const { ms } = await app.busy('parado', () => sleep(seconds * 1000))
  return { 'parado: página ocupada por segundo (ms)': ms / seconds }
}

/** Gente ficando online e offline: custo por aviso que chega. */
export async function measureChurn(app, toggle) {
  const before = app.net.presence
  const { ms, long } = await app.busy('presenca', async () => {
    await toggle()
    await sleep(1000)
  })
  const events = app.net.presence - before
  return {
    'presença: avisos recebidos': events,
    'presença: página ocupada por aviso (ms)': events ? ms / events : null,
    'presença: maior travada (ms)': Math.max(0, ...long)
  }
}

/** Gente nova entrando no servidor. */
export async function measureJoins(app, join, count) {
  const calls = app.net.api.length
  const { ms, long } = await app.busy('entrada', async () => {
    await join()
    await sleep(1500)
  })
  return {
    'entrada: página ocupada por pessoa (ms)': ms / count,
    'entrada: maior travada (ms)': Math.max(0, ...long),
    'entrada: pedidos por pessoa': (app.net.api.length - calls) / count
  }
}

/** Rola a lista de membros: `steps` passos de `px` a cada 50 ms, e um terço de volta. */
async function scrollList(app, scene, steps, px) {
  const { page } = app
  await page.mouse.move(1500, 500)
  await page.evaluate(() => window.__probe.sample())
  const { ms } = await app.busy(scene, async () => {
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, i < (steps * 2) / 3 ? px : -px)
      await sleep(50)
    }
  })
  const frames = await page.evaluate(() => { window.__probe.sampling = false; return window.__probe.frames.slice(1) })
  const { p50, p95, max } = latency(frames)
  return { [`${scene}: quadro p50 (ms)`]: p50, [`${scene}: quadro p95 (ms)`]: p95, [`${scene}: pior quadro (ms)`]: max, [`${scene}: página ocupada (ms)`]: ms }
}

/** No ritmo de quem procura alguém (2.400 px/s) e jogando a lista de uma vez (12.000 px/s). */
export async function measureScroll(app) {
  return { ...(await scrollList(app, 'rolar', 60, 120)), ...(await scrollList(app, 'rolar rápido', 60, 600)) }
}

export async function measureTyping(app, text = 'mensagem de teste para medir a digitação') {
  const { page } = app
  await page.locator('textarea, [contenteditable=true]').last().click()
  const { ms, events } = await app.busy('digitar', async () => {
    await page.keyboard.type(text, { delay: 40 })
    await sleep(300)
  })
  // O navegador só registra a tecla que levou 16 ms ou mais; as outras contam como 16. Sem
  // elas, quanto mais teclas rápidas, pior ficava o p95.
  const keys = [...events, ...Array(Math.max(0, text.length - events.length)).fill(16)]
  const { p50, p95 } = latency(keys)
  return {
    'digitar: página ocupada por tecla (ms)': ms / text.length,
    'digitar: teclas com 16 ms ou mais (%)': (events.length / text.length) * 100,
    'digitar: resposta p50 (ms)': p50,
    'digitar: resposta p95 (ms)': p95
  }
}
