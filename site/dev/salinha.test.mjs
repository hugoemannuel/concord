// O SDK do bot contra uma Salinha de mentira: fetch e WebSocket trocados. O bot de
// verdade contra o backend é testado em scripts/dev-exemplos.test.mjs.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Bot, PERMISSIONS, SalinhaError, button, link, row, select } from './salinha.js'

const volta = (ms = 5) => new Promise((r) => setTimeout(r, ms))
const json = (body, status = 200, headers = {}) => new Response(body === null ? null : JSON.stringify(body), { status, headers })

/** Um servidor de mentira: guarda os pedidos e entrega quadros pelo socket. */
function salinha(t, responder = () => null) {
  const pedidos = []
  const sockets = []
  const linhas = []
  class Socket extends EventTarget {
    constructor(url) {
      super()
      this.url = url
      this.mandou = []
      sockets.push(this)
    }
    send(data) { this.mandou.push(JSON.parse(data)) }
    close() { this.fechou = true }
    quadro(frame) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(frame) })) }
    cair(code) { this.dispatchEvent(Object.assign(new Event('close'), { code })) }
  }
  const antes = { fetch: globalThis.fetch, WebSocket: globalThis.WebSocket }
  globalThis.WebSocket = Socket
  globalThis.fetch = async (url, init) => {
    const pedido = { url: String(url), method: init.method, headers: init.headers, signal: init.signal, body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body }
    pedidos.push(pedido)
    const resposta = await responder(pedido, pedidos.length)
    if (resposta) return resposta
    if (pedido.url.endsWith('/gateway')) return json({ url: 'wss://x/api/bots/gateway', ticket: 't 1', expires_in: 30 })
    return json({ id: 'm1', channel_id: 'c1', content: 'ok' })
  }
  const bot = new Bot({ token: 'sb_segredo', url: 'https://x/', log: (...a) => linhas.push(a.join(' ')) })
  Object.assign(bot.waits, { first: 5, max: 20, restart: 5, full: 5, silence: 60, settled: 1000 })
  t.after(() => {
    bot.stop()
    Object.assign(globalThis, antes)
  })
  const entrar = async () => {
    const pronto = bot.start()
    while (!sockets.length) await volta(1)
    sockets.at(-1).quadro({ type: 'ready', data: { bot: { id: 'b1', name: 'Fumacinha' }, servers: [{ id: 's1' }] } })
    await pronto
    return sockets.at(-1)
  }
  let seq = 0
  const evento = (type, data) => sockets.at(-1).quadro({ type, data, seq: ++seq })
  return { bot, pedidos, sockets, linhas, entrar, evento }
}

const comando = (name, options = {}, extra = {}) => ({ id: 'i1', token: 'tk', type: 'command', channel_id: 'c1', user: { id: 'u1', display_name: 'Ana' }, member: null, command: { name, options }, message: null, ...extra })

test('conecta com o ticket, registra os comandos e responde ao ping', async (t) => {
  const s = salinha(t)
  s.bot.command('dado', 'Rola um dado', [{ name: 'lados', description: 'Quantos', type: 'integer' }], () => {})
  const socket = await s.entrar()
  assert.equal(socket.url, 'wss://x/api/bots/gateway?ticket=t%201')
  const comandos = s.pedidos.find((p) => p.method === 'PUT')
  assert.equal(comandos.url, 'https://x/api/bots/@me/commands')
  assert.equal(comandos.headers.Authorization, 'Bot sb_segredo')
  assert.deepEqual(comandos.body, [{ name: 'dado', description: 'Rola um dado', options: [{ name: 'lados', description: 'Quantos', type: 'integer' }] }])
  assert.equal(s.bot.me.name, 'Fumacinha')
  socket.quadro({ type: 'ping' })
  assert.deepEqual(socket.mandou, [{ type: 'pong' }])
})

test('sem comando no código, não mexe nos comandos que já existem', async (t) => {
  const s = salinha(t)
  await s.entrar()
  assert.equal(s.pedidos.some((p) => p.method === 'PUT'), false)
})

test('comando: recebe as opções e responde pelo callback, sem o token do bot', async (t) => {
  const s = salinha(t, (p) => (p.url.endsWith('/callback') ? json({ message: { id: 'm9' } }) : null))
  s.bot.command('ola', 'Diz oi', async (i) => {
    const m = await i.reply(`Oi, ${i.user.display_name}, ${i.options.vezes}!`)
    assert.equal(m.id, 'm9')
  })
  await s.entrar()
  s.evento('interaction.create', comando('ola', { vezes: 2 }))
  await volta()
  const resposta = s.pedidos.at(-1)
  assert.equal(resposta.url, 'https://x/api/interactions/i1/tk/callback')
  assert.equal(resposta.headers.Authorization, undefined)
  assert.deepEqual(resposta.body, { type: 'reply', data: { content: 'Oi, Ana, 2!' } })
})

test('reply depois de defer edita a adiada; depois de respondido, manda outra', async (t) => {
  const s = salinha(t)
  s.bot.command('lento', 'Demora', async (i) => {
    await i.defer({ ephemeral: true })
    await i.reply('pronto')
    await i.reply({ content: 'e mais isto', ephemeral: true })
  })
  await s.entrar()
  s.evento('interaction.create', comando('lento'))
  await volta(20)
  const [adiar, editar, outra] = s.pedidos.slice(-3)
  assert.deepEqual(adiar.body, { type: 'defer', data: { ephemeral: true } })
  assert.equal(`${editar.method} ${editar.url}`, 'PATCH https://x/api/interactions/i1/tk/messages/@original')
  assert.equal(`${outra.method} ${outra.url}`, 'POST https://x/api/interactions/i1/tk/messages')
  assert.deepEqual(outra.body, { content: 'e mais isto', ephemeral: true })
})

test('botão, lista e modal acham quem cuida, com o resto do custom_id em param', async (t) => {
  const s = salinha(t)
  const vistos = []
  s.bot.button('voto:*', (i) => vistos.push(['voto', i.param]) && i.update('ok'))
  s.bot.button('voto:especial', (i) => vistos.push(['especial', i.param]) && i.deferUpdate())
  s.bot.select('cor', (i) => vistos.push(['cor', i.values]) && i.modal({ custom_id: 'conte', title: 'Conte', fields: [{ id: 'a', label: 'A' }] }))
  s.bot.modal('conte', (i) => vistos.push(['conte', i.values.a]) && i.reply('valeu'))
  await s.entrar()
  const base = { ...comando('x'), command: undefined, message: { id: 'm1' } }
  const usar = async (extra) => { s.evento('interaction.create', { ...base, ...extra }); await volta() }
  await usar({ type: 'component', component: { custom_id: 'voto:3', kind: 'button', values: [] } })
  assert.deepEqual(s.pedidos.at(-1).body, { type: 'update', data: { content: 'ok' } })
  await usar({ type: 'component', component: { custom_id: 'voto:especial', kind: 'button', values: [] } })
  assert.equal(s.pedidos.at(-1).body.type, 'defer_update')
  await usar({ type: 'component', component: { custom_id: 'cor', kind: 'select', values: ['azul'] } })
  assert.equal(s.pedidos.at(-1).body.data.custom_id, 'conte')
  await usar({ type: 'modal', modal: { custom_id: 'conte', values: { a: 'oi' } } })
  assert.deepEqual(vistos, [['voto', '3'], ['especial', ''], ['cor', ['azul']], ['conte', 'oi']])
})

test('erro num comando não derruba o bot e avisa só quem usou', async (t) => {
  const s = salinha(t)
  s.bot.command('quebra', 'Quebra', () => { throw new Error('ops') })
  await s.entrar()
  s.evento('interaction.create', comando('quebra'))
  await volta()
  assert.equal(s.pedidos.at(-1).body.data.ephemeral, true)
  assert.match(s.linhas.join('\n'), /quebra.*ops/s)
})

test('erro depois de defer também chega a quem usou', async (t) => {
  const s = salinha(t)
  s.bot.command('lento', 'Demora', async (i) => {
    await i.defer()
    throw new Error('ops')
  })
  await s.entrar()
  s.evento('interaction.create', comando('lento'))
  await volta(20)
  assert.match(`${s.pedidos.at(-1).method} ${s.pedidos.at(-1).url}`, /^PATCH .*@original$/)
  assert.match(s.pedidos.at(-1).body.content, /Algo deu errado/)
})

test('sem await: a recusa vai para o terminal, com o bot de pé, e a resposta em voo conta como resposta', () => {
  // Num processo à parte: o node:test trata toda rejeição solta como falha do teste.
  const script = `
    import { Bot } from ${JSON.stringify(new URL('./salinha.js', import.meta.url).href)}
    let socket
    globalThis.WebSocket = class extends EventTarget { constructor() { super(); socket = this } send() {} close() {} }
    globalThis.fetch = async (url, { method }) => method === 'POST'
      ? new Response('{"error":"não pode","code":"missing_permission"}', { status: 403 })
      : new Response('{"url":"wss://x","ticket":"t"}')
    const quadro = (type, data) => socket.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type, data }) }))
    const bot = new Bot({ token: 'sb_x', url: 'https://x' })
    bot.command('solto', 'Sem return', (i) => { i.reply('x') })
    bot.on('message.create', (e) => { e.reply('x') })
    bot.on('reaction.add', (e) => { bot.react(e, '👍') })
    const pronto = bot.start()
    while (!socket) await new Promise((r) => setTimeout(r, 1))
    quadro('ready', { bot: { name: 'B' }, servers: [] })
    await pronto
    quadro('interaction.create', { id: 'i1', token: 'tk', type: 'command', user: {}, command: { name: 'solto', options: {} } })
    quadro('message.create', { channel_id: 'c1', message: { id: 'm7', channel_id: 'c1', author: { id: 'u2' } } })
    quadro('reaction.add', { channel_id: 'c1', message_id: 'm7', user_id: 'u2', emoji: '👍' })
    await new Promise((r) => setTimeout(r, 50))
    console.log('de pé')
    process.exit(0)`
  const { status, stdout, stderr } = spawnSync('node', ['--input-type=module', '-e', script], { encoding: 'utf8' })
  assert.equal(status, 0, stderr)
  assert.equal(stdout.match(/: não pode/g)?.length, 3, stdout)
  assert.match(stdout, /de pé/)
  assert.doesNotMatch(stdout, /sem responder/)
})

test('comando que termina sem responder é avisado no terminal', async (t) => {
  const s = salinha(t)
  s.bot.command('mudo', 'Nada', () => {})
  await s.entrar()
  s.evento('interaction.create', comando('mudo'))
  await volta()
  assert.match(s.linhas.join('\n'), /mudo.*sem responder/)
})

test('eventos: user vem pronto, e reply responde no lugar certo', async (t) => {
  const s = salinha(t)
  const nomes = []
  s.bot.on('member.join', (e) => nomes.push(e.user.display_name, e.user.id))
  s.bot.on('member.leave', (e) => nomes.push(e.user.id))
  s.bot.on('message.create', (e) => e.reply('oi'))
  await s.entrar()
  s.evento('member.join', { server_id: 's1', member: { user_id: 'u2', username: 'bia', display_name: 'Bia', nickname: null } })
  s.evento('member.leave', { server_id: 's1', user_id: 'u3' })
  await volta()
  assert.deepEqual(nomes, ['Bia', 'u2', 'u3'])
  s.evento('message.create', { channel_id: 'c1', message: { id: 'm7', channel_id: 'c1', author: { id: 'u2' }, content: 'oi' } })
  await volta()
  assert.equal(s.pedidos.at(-1).url, 'https://x/api/channels/c1/messages')
  assert.deepEqual(s.pedidos.at(-1).body, { content: 'oi', reply_to_id: 'm7' })
  s.evento('message.create', { conversation_id: 'd1', message: { id: 'm8', conversation_id: 'd1', author: { id: 'u2' }, content: 'oi' } })
  await volta()
  assert.equal(s.pedidos.at(-1).url, 'https://x/api/conversations/d1/messages')
})

test('dm abre a conversa e manda nela; react e delete aceitam a mensagem inteira', async (t) => {
  const s = salinha(t, (p) => (p.url.includes('/with/') ? json({ id: 'd1' }) : null))
  await s.bot.dm('u1', 'oi')
  assert.deepEqual(s.pedidos.map((p) => p.url), ['https://x/api/conversations/with/u1', 'https://x/api/conversations/d1/messages'])
  await s.bot.react({ id: 'm1', channel_id: 'c1' }, '👍')
  assert.deepEqual(s.pedidos.at(-1).body, { emoji: '👍' })
  await s.bot.unreact({ message_id: 'm1', channel_id: 'c1' }, '👍')
  assert.equal(s.pedidos.at(-1).url, 'https://x/api/channels/c1/messages/m1/reactions?emoji=%F0%9F%91%8D')
  await s.bot.delete({ id: 'm1', conversation_id: 'd1' })
  assert.equal(`${s.pedidos.at(-1).method} ${s.pedidos.at(-1).url}`, 'DELETE https://x/api/conversations/d1/messages/m1')
})

test('member acha a pessoa no servidor', async (t) => {
  const s = salinha(t, () => json({ server: {}, roles: [], members: [{ user_id: 'u1', username: 'ana' }] }))
  assert.equal((await s.bot.member('s1', 'u1')).username, 'ana')
  assert.equal(await s.bot.member('s1', 'u9'), null)
  assert.equal(s.pedidos[0].url, 'https://x/api/servers/s1')
})

test('429: espera o que o servidor pede e tenta de novo, na ordem', async (t) => {
  let cheio = 2
  const s = salinha(t, (p) => (p.method === 'POST' && cheio-- > 0 ? json({ error: 'espere', code: 'rate_limited', retry_after: 0.01 }, 429) : null))
  await Promise.all([s.bot.send('c1', 'um'), s.bot.send('c1', 'dois')])
  assert.deepEqual(s.pedidos.map((p) => p.body.content), ['um', 'um', 'um', 'dois'])
})

test('espera longa (modo lento) não prende o bot: vira erro com retryAfter', async (t) => {
  const s = salinha(t, () => json({ error: 'devagar', code: 'slowmode', retry_after: 3600 }, 429))
  await assert.rejects(s.bot.send('c1', 'oi'), (e) => e instanceof SalinhaError && e.code === 'slowmode' && e.retryAfter === 3600)
  assert.equal(s.pedidos.length, 1)
})

test('o erro da API diz o campo e nunca leva token', async (t) => {
  const recusa = { error: 'embeds[0].title: é obrigatório', code: 'invalid_message', errors: [{ path: 'embeds[0].title', message: 'é obrigatório' }] }
  const s = salinha(t, (p) => (p.method === 'POST' ? json(recusa, 400) : null))
  const erro = await s.bot.send('c1', { embeds: [{}] }).catch((e) => e)
  assert.deepEqual([erro.status, erro.code, erro.errors[0].path], [400, 'invalid_message', 'embeds[0].title'])
  assert.match(erro.message, /é obrigatório/)
  s.bot.command('ola', 'Oi', (i) => i.reply({ embeds: [{}] }))
  await s.entrar()
  s.evento('interaction.create', comando('ola', {}, { token: 'segredo-da-interacao' }))
  await volta()
  assert.match(s.linhas.join('\n'), /interactions\/i1\/….*é obrigatório/)
  assert.doesNotMatch(s.linhas.join('\n'), /segredo/)
})

test('token errado: start falha com um recado claro', async (t) => {
  const s = salinha(t, () => json({ error: 'token inválido', code: 'token_invalid' }, 401))
  await assert.rejects(s.bot.start(), /token.*não vale/i)
  assert.throws(() => new Bot({ token: '' }), /token/i)
  assert.throws(() => new Bot({ token: 'cole-o-token-aqui' }), /sb_/)
})

test('queda: reconecta sozinho; 4001 para de vez', async (t) => {
  const s = salinha(t)
  const socket = await s.entrar()
  socket.cair(1012)
  await volta(40)
  assert.equal(s.sockets.length, 2)
  s.sockets[1].quadro({ type: 'ready', data: { bot: { id: 'b1', name: 'F' }, servers: [] } })
  const codigo = process.exitCode
  s.sockets[1].cair(4001)
  await volta(40)
  assert.equal(s.sockets.length, 2)
  assert.match(s.linhas.join('\n'), /token.*não vale/i)
  process.exitCode = codigo
})

test('conexão muda: sem ping do servidor, troca de socket', async (t) => {
  const s = salinha(t)
  await s.entrar()
  await volta(120)
  assert.ok(s.sockets.length >= 2)
  assert.equal(s.sockets[0].fechou, true)
})

test('conexão recusada que só avisa com error (Node 22 antigo): tenta de novo', async (t) => {
  const s = salinha(t)
  s.bot.start().catch(() => {})
  while (!s.sockets.length) await volta(1)
  s.sockets[0].dispatchEvent(new Event('error'))
  await volta(45)
  assert.ok(s.sockets.length >= 2)
})

test('Salinha fora do ar ao ligar: avisa e insiste em vez de desistir', async (t) => {
  let fora = 2
  const s = salinha(t, (p) => {
    if (p.url.endsWith('/gateway') && fora-- > 0) throw new TypeError('fetch failed')
  })
  s.bot.waits.retry = 1
  await s.entrar()
  assert.equal(s.bot.me.name, 'Fumacinha')
})

test('pedido sem resposta não prende os seguintes', async (t) => {
  let preso = true
  const s = salinha(t, async (p) => {
    if (!preso) return null
    preso = false
    // O timer do AbortSignal.timeout não segura o processo: no fetch de verdade, quem segura é o socket aberto.
    await new Promise((soltar, recusar) => {
      const socket = setTimeout(soltar, 5000)
      p.signal.addEventListener('abort', () => {
        clearTimeout(socket)
        recusar(p.signal.reason)
      })
    })
  })
  s.bot.waits.request = 20
  const [um, dois] = await Promise.allSettled([s.bot.send('c1', 'um'), s.bot.send('c1', 'dois')])
  assert.deepEqual([um.status, dois.status], ['rejected', 'fulfilled'])
})

test('stop não reconecta', async (t) => {
  const s = salinha(t)
  const socket = await s.entrar()
  s.bot.stop()
  socket.cair(1000)
  await volta(40)
  assert.equal(s.sockets.length, 1)
})

test('atalhos de botão e lista no formato da API', () => {
  assert.deepEqual(row(button('Sim', 'sim', { style: 'green' }), link('Site', 'https://x')), {
    type: 1,
    components: [{ type: 2, style: 3, label: 'Sim', custom_id: 'sim' }, { type: 2, style: 5, label: 'Site', url: 'https://x' }]
  })
  assert.deepEqual(select('cor', ['Azul', { label: 'Verde', value: 'v' }], { placeholder: 'Escolha' }), {
    type: 1,
    components: [{ type: 3, custom_id: 'cor', placeholder: 'Escolha', options: [{ label: 'Azul', value: 'Azul' }, { label: 'Verde', value: 'v' }] }]
  })
})

test('permissões iguais às do servidor', () => {
  const go = readFileSync(new URL('../../backend/internal/permission/perms.go', import.meta.url), 'utf8')
  const bits = Object.fromEntries([...go.matchAll(/^\t(\w+)\s+int64 = 1 << (\d+)/gm)].map((m) => [m[1], 2 ** Number(m[2])]))
  const nomes = Object.fromEntries([...go.matchAll(/^\t"([A-Z_]+)":\s+(\w+),/gm)].map((m) => [m[1], bits[m[2]]]))
  assert.deepEqual({ ...PERMISSIONS }, nomes)
})
