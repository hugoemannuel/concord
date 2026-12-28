#!/usr/bin/env node
// Mede o app num servidor com muita gente (docs/PERFORMANCE.md § Servidor grande).
//
//   node scripts/perf-big-server.mjs --db <postgres vazio> --psql "<comando psql nesse banco>" --photos <pasta>
//        [--repo <checkout a medir>] [--label antes] [--members 800] [--with-photo 530] [--online 75]
//        [--reps 3] [--cpu 4] [--churn 30] [--joins 5] [--storm 65] [--out resultado.json]
//   node scripts/perf-big-server.mjs --compare antes.json depois.json
//
// Sobe o backend e o app web compilado do checkout (yarn build:web antes), enche um servidor
// oficial e passa pelas cenas: abrir, gente entrando e saindo, rolar, digitar e todos
// reconectando juntos (--storm). O banco é descartável: use um novo por medição.
import { execSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { formatComparison, formatRun, latency, medianRun, nameEffectFor, parseOptions, photoFor, seedSQL } from './lib/bigServer.mjs'
import { checkOnline, measureChurn, measureIdle, measureJoins, measureOpen, measureScroll, measureTyping, openApp } from './lib/bigServerPage.mjs'
import { freePort, startBackend } from './lib/devBackend.mjs'
import { createE2E } from './lib/e2e.mjs'

const SERVER = 'Servidor Grande'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.error(`[${new Date().toISOString().slice(11, 19)}]`, ...a)

/** Roda fn sobre a lista com no máximo n ao mesmo tempo. */
async function pool(list, n, fn) {
  const work = [...list.entries()]
  const out = []
  await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = work.shift()); ) out[x[0]] = await fn(x[1], x[0]) }))
  return out
}

const photoFiles = (opts) => readdirSync(opts.photos).filter((f) => /\.(jpg|png|webp)$/.test(f)).sort()

function fakePeople(opts, uploads) {
  const files = photoFiles(opts)
  const dir = path.join(uploads, 'profile')
  mkdirSync(dir, { recursive: true })
  return Array.from({ length: opts.members - opts.online - 2 }, (_, i) => {
    const photo = i < opts['with-photo'] ? randomUUID() : null
    if (photo) copyFileSync(path.join(opts.photos, photoFor(i, opts['with-photo'], files)), path.join(dir, photo))
    return { id: randomUUID(), username: `gente${i}`, name: `Pessoa ${i}`, avatar: photo && `/api/profile-media/${photo}`, xp: (i * 137) % 9000, effect: nameEffectFor(i) }
  })
}

/** Quem está online aparece primeiro na lista: dois em cada três com foto e os nomes animados, como no resto. */
function onlineLookSQL(opts, uploads, online) {
  const files = photoFiles(opts)
  const withPhoto = online.filter((_, i) => i % 3 !== 2)
  const effects = online.map((u, i) => `UPDATE users SET name_effect = '${nameEffectFor(i)}', name_colors = '{"#ff5d5d","#62c6ff"}' WHERE id = '${u.id}';`)
  const photos = withPhoto.map((u, i) => {
    const photo = randomUUID()
    copyFileSync(path.join(opts.photos, photoFor(i, withPhoto.length, files)), path.join(uploads, 'profile', photo))
    return `UPDATE users SET avatar_url = '/api/profile-media/${photo}' WHERE id = '${u.id}';`
  })
  return [...effects, ...photos].join('\n')
}

async function seed(opts, backend, e2e) {
  const sql = (text) => execSync(`${opts.psql} -X -q -v ON_ERROR_STOP=1`, { input: text, stdio: ['pipe', 'ignore', 'inherit'] })
  const owner = await e2e.registerUser('dona')
  const { id: serverId } = await e2e.api('/servers', { token: owner.token, method: 'POST', body: { name: SERVER } })
  sql(`UPDATE servers SET official = TRUE WHERE id = '${serverId}';`)
  sql(seedSQL({ serverId, people: fakePeople(opts, path.join(backend.dir, 'uploads')) }))
  const viewer = await e2e.registerUser('quemve')
  const online = await pool(Array.from({ length: opts.online }, (_, i) => `on${i}`), 6, (name) => e2e.registerUser(name))
  sql(onlineLookSQL(opts, path.join(backend.dir, 'uploads'), online))
  sql('INSERT INTO official_server_intros (user_id) SELECT id FROM users ON CONFLICT DO NOTHING;')
  const channels = await e2e.api(`/servers/${serverId}/channels`, { token: owner.token })
  const text = channels.find((c) => (c.type ?? 'text') === 'text')
  await pool(online.slice(0, 40), 1, (u, i) => e2e.api(`/channels/${text.id}/messages`, { token: u.token, method: 'POST', body: { content: `mensagem ${i} de quem está no servidor` } }))
  return { serverId, viewer, online }
}

async function connect(backend, user) {
  const res = await fetch(`${backend.origin}/api/ws/ticket`, { method: 'POST', headers: { Authorization: `Bearer ${user.token}` } })
  const { ticket } = await res.json()
  const ws = new WebSocket(`${backend.origin.replace('http', 'ws')}/ws?ticket=${encodeURIComponent(ticket)}`)
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = () => fail(new Error('ws recusado')) })
  return ws
}

async function serveApp(repo, backend) {
  const port = await freePort()
  const front = path.join(repo, 'frontend')
  const vite = path.join(front, 'node_modules/vite/bin/vite.js')
  const child = spawn(process.execPath, [vite, 'preview', '--config', 'vite.web.config.ts', '--host', '127.0.0.1', '--port', String(port)], { cwd: front, env: { ...process.env, WEB_BACKEND_URL: backend.origin }, stdio: 'ignore' })
  const app = `http://127.0.0.1:${port}/`
  for (let i = 0; i < 150; i++) {
    if (await fetch(app).then((r) => r.ok, () => false)) return { app, stop: () => child.kill() }
    await sleep(100)
  }
  child.kill()
  throw new Error('o app web não subiu: rode yarn build:web nesse checkout')
}

/** Todos reconectando juntos: cada pessoa refaz os pedidos que o app fez ao abrir. */
async function storm(backend, people, reads) {
  const times = []
  const refused = {}
  const started = Date.now()
  await Promise.all(people.map((u) => pool(reads, 6, async ({ path: p, body }) => {
    const t = performance.now()
    const headers = { Authorization: `Bearer ${u.token}`, ...(body && { 'Content-Type': 'application/json' }) }
    const res = await fetch(backend.origin + p, { method: body ? 'POST' : 'GET', body, headers })
    await res.arrayBuffer()
    const route = `${res.status} ${p.split('?')[0].replace(/[0-9a-f-]{36}/g, ':id')}`
    if (res.status >= 500 || res.status === 429) refused[route] = (refused[route] ?? 0) + 1
    times.push(performance.now() - t)
  })))
  const failed = Object.values(refused).reduce((sum, n) => sum + n, 0)
  if (failed > 0) log(`recusados: ${JSON.stringify(refused)}`)
  const { p50, p95, max } = latency(times)
  return { 'todos juntos: pedidos por pessoa': reads.length, 'todos juntos: tempo total (ms)': Date.now() - started, 'todos juntos: p50 (ms)': p50, 'todos juntos: p95 (ms)': p95, 'todos juntos: pior (ms)': max, 'todos juntos: recusados': failed }
}

async function oneRun({ opts, chromium, web, backend, e2e, world, sockets, rep }) {
  const app = await openApp({ chromium, app: web.app, user: world.viewer, cpu: opts.cpu, profile: rep === 0 ? opts.profile : '' })
  try {
    const open = await measureOpen(app, SERVER)
    await checkOnline(app, opts.online)
    if (rep === 0) await app.page.screenshot({ path: opts.out.replace(/\.json$/, '.png') })
    const paths = [...app.net.api]
    const idle = await measureIdle(app)
    const churn = await measureChurn(app, async () => {
      for (let i = 0; i < opts.churn / 2; i++) {
        sockets[i].close()
        await sleep(60)
        sockets[i] = await connect(backend, world.online[i])
        await sleep(60)
      }
    })
    const joins = await measureJoins(app, async () => {
      for (let i = 0; i < opts.joins; i++) await e2e.registerUser(`novo${rep}x${i}`)
    }, opts.joins)
    const scroll = await measureScroll(app)
    const typing = await measureTyping(app)
    return { run: { ...open, ...idle, ...churn, ...joins, ...scroll, ...typing }, paths }
  } finally {
    await app.close()
  }
}

async function main(opts) {
  const repo = path.resolve(opts.repo)
  const { chromium } = createRequire(path.join(repo, 'frontend/package.json'))('playwright')
  const backend = await startBackend(opts.db, { GOMAXPROCS: '2' }, repo)
  let web
  try {
    const e2e = createE2E({ api: `${backend.origin}/api`, readLog: backend.readLog })
    const world = await seed(opts, backend, e2e)
    const sockets = await pool(world.online, 8, (u) => connect(backend, u))
    web = await serveApp(repo, backend)
    log(`servidor com ${opts.members} pessoas, ${opts.online} conectadas`)
    const runs = []
    let paths = []
    for (let rep = 0; rep < opts.reps; rep++) {
      const one = await oneRun({ opts, chromium, web, backend, e2e, world, sockets, rep })
      runs.push(one.run)
      paths = one.paths
      log(`repetição ${rep + 1} de ${opts.reps}`)
    }
    const metrics = { ...medianRun(runs), ...(await storm(backend, world.online.slice(0, opts.storm), paths)) }
    const result = { label: opts.label, options: { ...opts, db: undefined, psql: undefined }, metrics, runs, paths }
    writeFileSync(opts.out, JSON.stringify(result, null, 2))
    console.log(formatRun(result))
    for (const ws of sockets) ws.close()
  } finally {
    web?.stop()
    await backend.stop()
  }
}

if (process.argv[2] === '--compare') {
  const [before, after] = process.argv.slice(3, 5).map((f) => JSON.parse(readFileSync(f, 'utf8')))
  console.log(formatComparison(before, after))
} else {
  await main(parseOptions(process.argv.slice(2)))
}
