// Parte dos comandos, botões, listas, modais e do caminho HTTP assinado do roteiro
// scripts/bot-fumaca.mjs.
import { createPublicKey, verify } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:https'

const row = (...components) => ({ type: 1, components })
const button = (label, custom_id) => ({ type: 2, label, custom_id })

/** O app de alguém: guarda os eventos interaction:* e espera pelo que interessa. */
export async function connectApp(s, person) {
  const { ticket } = await s.api('/ws/ticket', { token: person.token, method: 'POST' })
  const socket = new WebSocket(`${s.base.replace(/^http/, 'ws').replace(/\/api$/, '')}/ws?ticket=${encodeURIComponent(ticket)}`)
  const events = []
  let wake = () => {}
  socket.addEventListener('message', ({ data }) => {
    events.push(JSON.parse(data))
    wake()
  })
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve)
    socket.addEventListener('error', reject)
  })
  const subscribe = (room) => socket.send(JSON.stringify({ type: 'subscribe', payload: { room } }))
  subscribe(`user:${person.id}`)
  const waitFor = async (type, id, ms = 5000) => {
    const deadline = Date.now() + ms
    while (Date.now() < deadline) {
      const found = events.find((e) => e.type === `interaction:${type}` && e.payload.interaction_id === id)
      if (found) return found.payload
      await new Promise((resolve) => {
        wake = resolve
        setTimeout(resolve, 100)
      })
    }
    throw new Error(`interaction:${type} não chegou ao app; chegaram: ${events.map((e) => e.type).join(', ')}`)
  }
  return { events, waitFor, close: () => socket.close() }
}

/** Usa um comando, botão ou modal como a pessoa e devolve o que o bot recebeu. */
async function use(s, body) {
  const { interaction_id: id } = await s.api(`/channels/${s.channel.id}/interactions`, { token: s.member.token, method: 'POST', body })
  return { id, event: () => s.gateway.waitFor('interaction.create', (d) => d.id === id) }
}

const answer = (s, ev, type, data) => s.api(`/interactions/${ev.id}/${ev.token}/callback`, { method: 'POST', body: { type, data } })

const COMMANDS = [
  {
    name: 'dado',
    description: 'Rola um dado',
    options: [
      { name: 'lados', description: 'Quantos lados', type: 'integer', required: true, min: 2, max: 100 },
      { name: 'para', description: 'Para quem', type: 'user' }
    ]
  },
  { name: 'menu', description: 'Botões e listas' }
]

export async function comandos(s, check) {
  const refused = await s.request('/bots/@me/commands', { token: s.token, method: 'PUT', body: [{ name: 'Dado', description: '' }] })
  check('comando inválido volta com o caminho de cada campo', refused.status === 400 && refused.body.errors.length === 2 && refused.body.errors[0].path === 'commands[0].name', refused.body)
  await s.api('/bots/@me/commands', { token: s.token, method: 'PUT', body: COMMANDS })
  const { bots } = await s.api(`/channels/${s.channel.id}/commands`, { token: s.member.token })
  check('a pessoa vê os comandos do bot no canal', bots.length === 1 && bots[0].id === s.bot.id && bots[0].commands.length === 2, bots)

  const dado = (options) => ({ type: 'command', bot_id: s.bot.id, command: 'dado', options })
  const post = (token, body) => s.request(`/channels/${s.channel.id}/interactions`, { token, method: 'POST', body })
  const missing = await post(s.member.token, dado({}))
  check('opção obrigatória em branco', missing.status === 400 && missing.body.code === 'invalid_option' && missing.body.option === 'lados', missing.body)
  const fromBot = await post(s.token, dado({ lados: 6 }))
  check('bot não usa comando de bot', fromBot.status === 403 && fromBot.body.code === 'route_not_allowed', fromBot.body)

  const app = await connectApp(s, s.member)
  const roll = await use(s, dado({ lados: 6, para: s.owner.id }))
  const ev = await roll.event()
  check('o bot recebe o comando com as opções', ev.command.options.lados === 6 && ev.command.options.para === s.owner.id && ev.user.id === s.member.id && ev.member !== null, ev)
  const { message } = await answer(s, ev, 'reply', { content: 'Deu 4', components: [row(button('De novo', 'de-novo'))] })
  await app.waitFor('update', roll.id)
  check('a resposta pública mostra quem usou o quê', message.interaction.command === 'dado' && message.interaction.user.id === s.member.id, message)
  const twice = await s.request(`/interactions/${ev.id}/${ev.token}/callback`, { method: 'POST', body: { type: 'reply', data: { content: 'de novo' } } })
  check('responder duas vezes é recusado', twice.status === 409 && twice.body.code === 'already_answered', twice.body)

  const press = await use(s, { type: 'component', message_id: message.id, custom_id: 'de-novo' })
  await answer(s, await press.event(), 'update', { content: 'Deu 2' })
  const list = await s.api(`/channels/${s.channel.id}/messages`, { token: s.member.token })
  check('o botão edita a mensagem', list.find((m) => m.id === message.id)?.content === 'Deu 2')
  const fake = await post(s.member.token, { type: 'component', message_id: message.id, custom_id: 'inventado' })
  check('botão que não está na mensagem', fake.status === 404 && fake.body.code === 'component_not_found', fake.body)

  await listaEModal(s, check, app)

  const late = await use(s, dado({ lados: 6 }))
  check('sem resposta em 3 s, o app é avisado', (await app.waitFor('failed', late.id)).reason === 'timeout')
  app.close()
}

async function listaEModal(s, check, app) {
  const menu = await use(s, { type: 'command', bot_id: s.bot.id, command: 'menu' })
  const cores = { type: 3, custom_id: 'cor', max_values: 2, options: [{ label: 'Azul', value: 'azul' }, { label: 'Verde', value: 'verde' }] }
  await answer(s, await menu.event(), 'reply', { content: 'Só você vê', ephemeral: true, components: [row(cores), row(button('Contar', 'contar'))] })
  const { message } = await app.waitFor('reply', menu.id)
  const list = await s.api(`/channels/${s.channel.id}/messages`, { token: s.owner.token })
  check('a efêmera chega a quem usou e não fica no canal', message.ephemeral && !list.some((m) => m.content === 'Só você vê'), message)

  const component = (extra) => ({ type: 'component', message_id: message.id, interaction_id: menu.id, ...extra })
  const pick = await use(s, component({ custom_id: 'cor', values: ['verde', 'azul'] }))
  const picked = await pick.event()
  await answer(s, picked, 'update', { content: `Cores: ${picked.component.values.join(' e ')}` })
  const updated = await app.waitFor('update', pick.id)
  check('a lista manda as escolhas e troca a efêmera', updated.message.id === message.id && updated.message.content === 'Cores: verde e azul', updated)

  const open = await use(s, component({ custom_id: 'contar' }))
  await answer(s, await open.event(), 'modal', { custom_id: 'historia', title: 'Conte', fields: [{ id: 'texto', label: 'O que houve', style: 'long', required: true }] })
  const form = await app.waitFor('modal', open.id)
  check('o botão abre o modal', form.fields[0].id === 'texto' && form.bot.id === s.bot.id, form)
  const send = await use(s, { type: 'modal', interaction_id: open.id, custom_id: 'historia', values: { texto: 'Era uma vez' } })
  const sent = await send.event()
  await answer(s, sent, 'defer', { ephemeral: true })
  await app.waitFor('deferred', send.id)
  await s.api(`/interactions/${sent.id}/${sent.token}/messages/@original`, { method: 'PATCH', body: { content: `Anotei: ${sent.modal.values.texto}` } })
  check('o modal volta preenchido e a resposta adiada chega', (await app.waitFor('reply', send.id)).message.content === 'Anotei: Era uma vez')
}

/** Confere a assinatura com o que todo SDK do Discord faz: Ed25519(horário + corpo). */
function signedBy(publicKeyHex, headers, raw) {
  const der = Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(publicKeyHex, 'hex')])
  const key = createPublicKey({ key: der, format: 'der', type: 'spki' })
  const signed = Buffer.concat([Buffer.from(headers['x-signature-timestamp']), raw])
  return verify(null, signed, key, Buffer.from(headers['x-signature-ed25519'], 'hex'))
}

/** Bot por HTTP: o endereço é conferido ao salvar e a resposta HTTP é o callback. */
export async function httpAssinado(s, check) {
  const { INTERACTIONS_TEST_ADDR: addr, BOT_CERT: cert, BOT_KEY: key } = process.env
  if (!addr || !cert || !key) {
    console.log('PULOU o caminho HTTP: defina INTERACTIONS_TEST_ADDR, BOT_CERT e BOT_KEY (veja o topo do bot-fumaca.mjs)')
    return
  }
  const [host, port] = addr.split(':')
  const { public_key: publicKey } = await s.api(`/bots/${s.bot.id}`, { token: s.owner.token })
  let careful = false
  const server = createServer({ cert: readFileSync(cert), key: readFileSync(key) }, async (req, res) => {
    const raw = Buffer.concat(await req.toArray())
    if (careful && !signedBy(publicKey, req.headers, raw)) return res.writeHead(401).end()
    const ev = JSON.parse(raw)
    const body = ev.type === 'ping' ? { type: 'pong' } : { type: 'reply', data: { content: `Por HTTP: ${ev.command.options.lados} lados` } }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
  })
  await new Promise((resolve) => server.listen(Number(port), host, resolve))
  try {
    const save = (interactions_url) => s.request(`/bots/${s.bot.id}`, { token: s.owner.token, method: 'PATCH', body: { interactions_url } })
    const careless = await save(`https://${addr}/bot`)
    check('endereço que aceita assinatura errada é recusado', careless.status === 400 && careless.body.code === 'interactions_url_failed', careless.body)
    careful = true
    const saved = await save(`https://${addr}/bot`)
    check('endereço que confere a assinatura é aceito', saved.ok && saved.body.interactions_url === `https://${addr}/bot`, saved.body)
    const app = await connectApp(s, s.member)
    const { id } = await use(s, { type: 'command', bot_id: s.bot.id, command: 'dado', options: { lados: 20 } })
    await app.waitFor('update', id)
    const list = await s.api(`/channels/${s.channel.id}/messages`, { token: s.member.token })
    check('a resposta HTTP vira a mensagem', list.some((m) => m.content === 'Por HTTP: 20 lados' && m.author_id === s.bot.id))
    app.close()
    await save('')
  } finally {
    server.close()
    server.closeAllConnections()
  }
}
