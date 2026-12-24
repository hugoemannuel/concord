// Os exemplos da documentação (site/dev/exemplos) contra um backend de verdade: cada um roda como a
// pessoa rodaria, numa pasta com o salinha.js ao lado, e alguém usa o que ele oferece.
//
//   TEST_DATABASE_URL=postgres://... node --test scripts/dev-exemplos.test.mjs
//
// Sem TEST_DATABASE_URL o teste pula, como os de banco do backend.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { generateKeyPairSync, sign } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { connect } from 'node:net'
import path from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { connectApp } from './lib/bot-fumaca-comandos.mjs'
import { freePort, startBackend } from './lib/devBackend.mjs'
import { createE2E } from './lib/e2e.mjs'
import { ROOT } from './lib/run.mjs'
import { PERMISSIONS as P } from '../site/dev/salinha.js'

const DEV = path.join(ROOT, 'site/dev')
const database = process.env.TEST_DATABASE_URL
const python = process.env.PYTHON_WEBSOCKETS // um python com o pacote websockets

const until = async (what, get, ms = 8000) => {
  const deadline = Date.now() + ms
  for (;;) {
    const found = await get()
    if (found) return found
    if (Date.now() > deadline) throw new Error(`${what} não aconteceu em ${ms} ms`)
    await new Promise((r) => setTimeout(r, 100))
  }
}

test('exemplos da documentação', { skip: !database && 'defina TEST_DATABASE_URL', timeout: 180_000 }, async (t) => {
  const backend = await startBackend(database)
  t.after(backend.stop)
  const { api, makeUser } = createE2E({ api: `${backend.origin}/api`, readLog: backend.readLog })
  const ana = await makeUser('Ana')
  const bia = await makeUser('Bia')
  const server = await api('/servers', { token: ana.token, method: 'POST', body: { name: 'Turma' } })
  const channel = (await api(`/servers/${server.id}/channels`, { token: ana.token })).find((c) => c.type === 'text' && !c.is_system)
  const { code } = await api(`/servers/${server.id}/invite-code`, { token: ana.token })
  const join = (person) => api('/invites/join', { token: person.token, method: 'POST', body: { code } })
  await join(bia)

  const messages = () => api(`/channels/${channel.id}/messages`, { token: ana.token })
  const say = (who, content) => api(`/channels/${channel.id}/messages`, { token: who.token, method: 'POST', body: { content } })
  const find = (what, match) => until(what, async () => (await messages()).find(match))

  const apps = new Map()
  /** Usa um comando ou botão no app e devolve o que a pessoa vê ({ message } só para ela, ou a pública). */
  async function use(who, body) {
    if (!apps.has(who)) apps.set(who, await connectApp({ api, base: `${backend.origin}/api` }, who))
    const { interaction_id: id } = await api(`/channels/${channel.id}/interactions`, { token: who.token, method: 'POST', body })
    const event = await until(`resposta a ${JSON.stringify(body)}`, () =>
      apps.get(who).events.find((e) => /^interaction:(reply|update|failed)$/.test(e.type) && e.payload.interaction_id === id))
    assert.notEqual(event.type, 'interaction:failed', JSON.stringify(event.payload))
    return event.payload.message ?? null
  }
  t.after(() => apps.forEach((app) => app.close()))

  /** Cria o bot, instala e roda o arquivo como a pessoa faria. */
  async function run(t, file, permissions, { reads = false, command = ['node', '--env-file=.env', file] } = {}) {
    const name = path.parse(file).name
    const dir = path.join(backend.dir, name)
    mkdirSync(dir)
    copyFileSync(path.join(DEV, 'salinha.js'), path.join(dir, 'salinha.js'))
    copyFileSync(path.join(DEV, 'exemplos', file), path.join(dir, file))
    const { bot, token } = await api('/bots', { token: ana.token, method: 'POST', body: { name: `Bot ${name}` } })
    if (reads) await api(`/bots/${bot.id}`, { token: ana.token, method: 'PATCH', body: { reads_messages: true } })
    await api(`/servers/${server.id}/bots/${bot.id}`, { token: ana.token, method: 'PUT', body: { permissions, reads_messages: reads } })
    writeFileSync(path.join(dir, '.env'), `SALINHA_TOKEN=${token}\nSALINHA_URL=${backend.origin}\n`)
    let output = ''
    const start = async () => {
      const child = spawn(command[0], command.slice(1), { cwd: dir, env: { PATH: process.env.PATH, HOME: process.env.HOME, SALINHA_TOKEN: token, SALINHA_URL: backend.origin } })
      const from = output.length
      for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { output += chunk })
      const gone = new Promise((resolve) => child.once('exit', resolve))
      await until(`${file} no ar`, () => {
        if (child.exitCode !== null) throw new Error(`${file} saiu:\n${output}`)
        return output.slice(from).includes('está no ar')
      })
      return async () => {
        child.kill()
        await gone
      }
    }
    let stop = await start()
    t.after(async () => {
      await stop()
      if (!t.passed) console.log(`O que ${file} escreveu:\n${output}`)
      await api(`/bots/${bot.id}`, { token: ana.token, method: 'DELETE' })
      assert.doesNotMatch(output, /Erro em|Error/, output)
      assert.ok(!output.includes(token), 'o token apareceu no terminal')
    })
    const restart = async () => {
      await stop()
      stop = await start()
    }
    return { bot, dir, restart, command: (who, name, options = {}) => use(who, { type: 'command', bot_id: bot.id, command: name, options }) }
  }
  /** Arrasta o cargo do bot para o topo da lista, como a pessoa faz no app. */
  async function liftBot(botId) {
    const roles = (await api(`/servers/${server.id}/roles`, { token: ana.token })).filter((r) => !r.is_default && !r.is_system)
    const order = [...roles.filter((r) => r.bot_id === botId), ...roles.filter((r) => r.bot_id !== botId)]
    await api(`/servers/${server.id}/roles/order`, { token: ana.token, method: 'PUT', body: { role_ids: order.map((r) => r.id) } })
  }
  const press = (who, message, customId) => use(who, { type: 'component', message_id: message.id, custom_id: customId })

  await t.test('boas-vindas', async (t) => {
    const role = await api(`/servers/${server.id}/roles`, { token: ana.token, method: 'POST', body: { name: 'Amigos', permissions: 0 } })
    const { bot, command, restart } = await run(t, 'boas-vindas.mjs', P.VIEW_CHANNEL + P.SEND_MESSAGES + P.MANAGE_ROLES)
    const refused = await command(bia, 'boas-vindas', { canal: channel.id })
    assert.match(refused.content, /Só quem gerencia/)
    // O cargo do bot nasce no fim da lista: o exemplo explica o que fazer.
    assert.match((await command(ana, 'boas-vindas', { canal: channel.id, cargo: role.id })).content, /arraste o meu cargo/)
    await liftBot(bot.id)
    assert.match((await command(ana, 'boas-vindas', { canal: channel.id, cargo: role.id })).content, /Pronto/)
    // Quem gerencia o servidor mas não os cargos não usa o bot para subir de cargo.
    const helper = await api(`/servers/${server.id}/roles`, { token: ana.token, method: 'POST', body: { name: 'Ajudante', permissions: P.MANAGE_SERVER } })
    await api(`/servers/${server.id}/members/${bia.id}/roles/${helper.id}`, { token: ana.token, method: 'PUT' })
    assert.match((await command(bia, 'boas-vindas', { canal: channel.id, cargo: role.id })).content, /cargo abaixo do seu/)
    await api(`/servers/${server.id}/members/${bia.id}/roles/${helper.id}`, { token: ana.token, method: 'DELETE' })
    await restart()
    const caio = await makeUser('Caio')
    await join(caio)
    const hello = await find('boas-vindas', (m) => m.author_id === bot.id)
    assert.equal(hello.content, `Boas-vindas, @${caio.username}!`)
    const answer = await press(caio, hello, `cargo:${role.id}`)
    assert.match(answer.content, /faz parte/)
    const { members } = await api(`/servers/${server.id}`, { token: ana.token })
    assert.ok(members.find((m) => m.user_id === caio.id).role_ids.includes(role.id))
  })

  await t.test('enquete', async (t) => {
    const { bot, command, restart } = await run(t, 'enquete.mjs', P.VIEW_CHANNEL + P.SEND_MESSAGES)
    assert.match((await command(bia, 'enquete', { pergunta: 'Hoje?', opcoes: 'Sim' })).content, /de 2 a 4/)
    await command(bia, 'enquete', { pergunta: 'Que jogo?', opcoes: 'Minecraft, Valorant' })
    const poll = () => find('enquete', (m) => m.author_id === bot.id)
    await press(ana, await poll(), 'voto:0')
    await press(bia, await poll(), 'voto:0')
    await restart()
    await press(bia, await poll(), 'voto:1')
    const text = (await poll()).embeds[0].description
    assert.match(text, /\*\*Minecraft\*\*\n█████░░░░░ 50% \(1\)/)
    assert.match(text, /\*\*Valorant\*\*\n█████░░░░░ 50% \(1\)/)
    await press(bia, await poll(), 'encerrar')
    const closed = await poll()
    assert.equal(closed.components, undefined)
    assert.equal(closed.embeds[0].footer.text, 'Enquete encerrada')
  })

  await t.test('moderação', async (t) => {
    const { bot, command } = await run(t, 'moderacao.mjs', P.VIEW_CHANNEL + P.SEND_MESSAGES + P.MANAGE_MESSAGES + P.READ_MESSAGE_HISTORY, { reads: true })
    await command(ana, 'palavras', { acao: 'bloquear', palavra: 'Spóiler' })
    assert.match((await command(ana, 'palavras', { acao: 'ver' })).content, /spoiler/)
    const fine = await say(bia, 'sem spoilers aqui')
    const bad = await say(bia, 'lá vai SPOILER: ele morre')
    const warning = await find('o aviso', (m) => m.author_id === bot.id)
    assert.match(warning.content, new RegExp(`@${bia.username}`))
    const left = (await messages()).map((m) => m.id)
    assert.ok(left.includes(fine.id) && !left.includes(bad.id))
    const boss = await say(ana, 'a palavra é spoiler')
    const invite = await say(bia, 'entra aí discord.gg/abc')
    await until('o convite sumir', async () => !(await messages()).some((m) => m.id === invite.id))
    assert.ok((await messages()).some((m) => m.id === boss.id), 'quem modera não é moderado')
  })

  await t.test('lembrete', async (t) => {
    const { bot, command, restart } = await run(t, 'lembrete.mjs', P.VIEW_CHANNEL + P.SEND_MESSAGES)
    assert.match((await command(bia, 'lembrete', { quando: 'amanhã', texto: 'x' })).content, /Diga o tempo assim/)
    await command(bia, 'lembrete', { quando: '2s', texto: 'tirar o bolo' })
    await restart()
    const reminder = await find('o lembrete', (m) => m.author_id === bot.id)
    assert.equal(reminder.content, `⏰ @${bia.username}, você pediu para lembrar: tirar o bolo`)
  })

  await t.test('aviso do GitHub', async () => {
    const hook = await api(`/channels/${channel.id}/webhooks`, { token: ana.token, method: 'POST', body: { name: 'Avisos' } })
    const address = backend.origin + hook.path
    const code = await new Promise((resolve) => spawn('node', [path.join(DEV, 'exemplos/aviso-github.mjs')], {
      stdio: 'inherit',
      env: { PATH: process.env.PATH, SALINHA_WEBHOOK: address, GITHUB_REPOSITORY: 'ana/site', GITHUB_REF_NAME: 'v1.2.0', GITHUB_ACTOR: 'ana', GITHUB_RUN_ID: '7', RESULTADO: 'failure' }
    }).once('exit', resolve))
    assert.equal(code, 0)
    const notice = await find('o aviso', (m) => m.webhook_id === hook.id)
    assert.equal(notice.embeds[0].title, 'A publicação falhou')
    assert.equal(notice.components[0].components[0].url, 'https://github.com/ana/site/actions/runs/7')
    // O caminho sem script: o GitHub direto no endereço com /github.
    const push = await fetch(`${address}/github?wait=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-GitHub-Event': 'push' },
      body: JSON.stringify({ ref: 'refs/heads/main', compare: 'https://github.com/ana/site/compare/a...b', repository: { full_name: 'ana/site', html_url: 'https://github.com/ana/site' }, sender: { login: 'ana' }, commits: [{ id: 'abc1234', message: 'arruma o menu', url: 'https://github.com/ana/site/commit/abc1234', author: { name: 'Ana' } }] })
    })
    assert.match((await push.json()).embeds[0].title, /1 commit novo em main/)
  })

  await t.test('o mesmo bot em Python', { skip: !python && 'defina PYTHON_WEBSOCKETS (um python com o pacote websockets)' }, async (t) => {
    const { bot, command } = await run(t, 'bot.py', P.VIEW_CHANNEL + P.SEND_MESSAGES, { command: [python, '-u', 'bot.py'] })
    await command(bia, 'dado', { lados: 6 })
    const roll = await find('o dado', (m) => m.author_id === bot.id)
    assert.match(roll.content, /^Deu [1-6]!$/)
    await press(bia, roll, 'de-novo:6')
    assert.match((await find('o dado', (m) => m.author_id === bot.id)).content, /^Deu [1-6]!$/)
    await say(bia, `@${bot.username} oi`)
    await find('a resposta à menção', (m) => m.author_id === bot.id && m.content === `Oi, ${bia.display_name}!`)
  })

  await t.test('as regras da página do bot sem código', async (t) => {
    const page = readFileSync(path.join(ROOT, 'docs/dev/sem-codigo.md'), 'utf8')
    const role = await api(`/servers/${server.id}/roles`, { token: ana.token, method: 'POST', body: { name: 'Jogador', permissions: 0 } })
    const pasted = JSON.parse(/```json regras\.json\r?\n([\s\S]*?)```/.exec(page)[1])
    const { bot } = await api('/bots', { token: ana.token, method: 'POST', body: { name: 'Bot de regras' } })
    t.after(() => api(`/bots/${bot.id}`, { token: ana.token, method: 'DELETE' }))
    await api(`/servers/${server.id}/bots/${bot.id}`, { token: ana.token, method: 'PUT', body: { permissions: P.VIEW_CHANNEL + P.SEND_MESSAGES + P.MANAGE_ROLES } })
    await liftBot(bot.id)
    // Com os ids de mentira da página a colagem é aceita; depois a pessoa escolhe o canal e o cargo.
    const report = await api(`/bots/${bot.id}/rules/validate`, { token: ana.token, method: 'POST', body: { rules: pasted } })
    assert.deepEqual([report.valid, report.errors], [true, []])
    await api(`/bots/${bot.id}/rules`, { token: ana.token, method: 'PUT', body: { rules: pasted } })
    const rules = JSON.parse(JSON.stringify(pasted).replaceAll('00000000-0000-4000-8000-000000000001', channel.id).replaceAll('00000000-0000-4000-8000-000000000002', role.id))
    await api(`/bots/${bot.id}/rules`, { token: ana.token, method: 'PUT', body: { rules } })
    const duda = await makeUser('Duda')
    await join(duda)
    const hello = await find('boas-vindas das regras', (m) => m.author_id === bot.id)
    assert.match(hello.content, new RegExp(`^Oi, @${duda.username}! Que bom ter você em Turma`))
    const wears = async () => (await api(`/servers/${server.id}`, { token: ana.token })).members.find((m) => m.user_id === duda.id).role_ids.includes(role.id)
    assert.match((await press(duda, hello, 'quero-jogar')).content, /^Feito!/)
    assert.equal(await wears(), true)
    await press(duda, hello, 'quero-jogar')
    assert.equal(await wears(), false)
    await use(duda, { type: 'command', bot_id: bot.id, command: 'regras', options: {} })
    await find('a resposta do comando', (m) => m.author_id === bot.id && m.embeds?.[0].title === 'Regras da casa')
  })

  await t.test('token trocado com o bot ligado: ele sai com um recado claro', async () => {
    const { bot, token } = await api('/bots', { token: ana.token, method: 'POST', body: { name: 'Trocado' } })
    const script = `import { Bot } from ${JSON.stringify(pathToFileURL(path.join(DEV, 'salinha.js')).href)}; new Bot({ token: process.env.T, url: process.env.U }).start()`
    const live = spawn('node', ['--input-type=module', '-e', script], { env: { PATH: process.env.PATH, T: token, U: backend.origin } })
    let output = ''
    for (const stream of [live.stdout, live.stderr]) stream.on('data', (chunk) => { output += chunk })
    const gone = new Promise((resolve) => live.once('exit', resolve))
    await until('o bot no ar', () => output.includes('está no ar'))
    await api(`/bots/${bot.id}/token`, { token: ana.token, method: 'POST' })
    assert.equal(await gone, 1)
    assert.match(output, /O token do bot não vale mais/)
    assert.ok(!output.includes(token))
  })
})

test('bot por HTTP: responde ao ping assinado e recusa a assinatura errada', async (t) => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const port = await freePort()
  const child = spawn('node', [path.join(DEV, 'exemplos/por-http.mjs')], {
    env: { PATH: process.env.PATH, PORT: String(port), SALINHA_PUBLIC_KEY: publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex') }
  })
  t.after(() => child.kill())
  await new Promise((resolve) => child.stdout.once('data', resolve))
  const call = (event, key = privateKey) => {
    const body = JSON.stringify(event)
    const at = String(Math.floor(Date.now() / 1000))
    const headers = { 'X-Signature-Timestamp': at, 'X-Signature-Ed25519': sign(null, Buffer.from(at + body), key).toString('hex') }
    return fetch(`http://127.0.0.1:${port}`, { method: 'POST', headers, body })
  }
  assert.deepEqual(await (await call({ type: 'ping' })).json(), { type: 'pong' })
  assert.equal((await call({ type: 'ping' }, generateKeyPairSync('ed25519').privateKey)).status, 401)
  assert.equal((await fetch(`http://127.0.0.1:${port}`, { method: 'POST', body: '{"type":"ping"}' })).status, 401)
  // Um pedido cortado no meio não derruba o servidor.
  const cut = connect(port, '127.0.0.1', () => cut.end('POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 99\r\n\r\nmeio', () => cut.destroy()))
  await new Promise((resolve) => cut.once('close', resolve))
  assert.equal((await (await call({ type: 'command', user: { display_name: 'Ana' } })).json()).data.content, 'Oi, Ana!')
})

test('todo exemplo está testado', () => {
  const source = readFileSync(import.meta.filename, 'utf8')
  for (const file of readdirSync(path.join(DEV, 'exemplos')).filter((f) => /\.(mjs|py)$/.test(f))) assert.ok(source.includes(file), `${file} sem teste`)
})
