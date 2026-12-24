// Roteiro de fumaça dos bots, de ponta a ponta contra um backend de verdade:
// cria a conta, o servidor e o bot, instala, conecta no gateway, manda mensagem
// como pessoa, recebe no bot e responde pela API. Confere também as recusas que
// não podem quebrar (sem leitura, canal privado, token trocado).
//
// Uso (backend sem SMTP, com o log num arquivo):
//   HOST=127.0.0.1 PORT=8080 go run ./cmd > backend.log 2>&1
//   API=http://127.0.0.1:8080/api BACKEND_LOG=backend.log node scripts/bot-fumaca.mjs
//
// O caminho HTTP assinado precisa de um certificado local e de o backend confiar
// nele e no endereço (só em teste; sem isto a parte é pulada):
//   openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 1 \
//     -subj /CN=bot -addext subjectAltName=IP:127.0.0.1 -keyout bot.key -out bot.crt
//   backend:  SSL_CERT_FILE=bot.crt INTERACTIONS_TEST_ADDR=127.0.0.1:9911
//   roteiro:  BOT_CERT=bot.crt BOT_KEY=bot.key INTERACTIONS_TEST_ADDR=127.0.0.1:9911
//
// As outras partes (comandos, webhooks, motor sem código) podem importar
// startSmoke() e partir do bot já instalado e conectado.
import { pathToFileURL } from 'node:url'
import { comandos, httpAssinado } from './lib/bot-fumaca-comandos.mjs'
import { createE2E } from './lib/e2e.mjs'

const VIEW = 1, SEND = 1 << 8, HISTORY = 1 << 13
const WAIT_MS = 5000

/** Cliente mínimo do gateway: guarda os eventos e espera pelo que interessa. */
export async function connectBot(api, token) {
  const { url, ticket } = await api('/bots/@me/gateway', { token })
  const socket = new WebSocket(`${url}?ticket=${encodeURIComponent(ticket)}`)
  const events = []
  const waiting = new Set()
  const bot = { socket, events, closed: null }
  socket.addEventListener('message', ({ data }) => {
    const frame = JSON.parse(data)
    if (frame.type === 'ping') return socket.send('{"type":"pong"}')
    events.push(frame)
    for (const check of waiting) check()
  })
  bot.closed = new Promise((resolve) => socket.addEventListener('close', (e) => resolve(e.code)))
  bot.waitFor = (type, match = () => true) =>
    new Promise((resolve, reject) => {
      const check = () => {
        const found = events.find((e) => e.type === type && match(e.data))
        if (!found) return
        clearTimeout(timer)
        waiting.delete(check)
        resolve(found.data)
      }
      const timer = setTimeout(() => {
        waiting.delete(check)
        reject(new Error(`${type} não chegou em ${WAIT_MS} ms; chegaram: ${events.map((e) => e.type).join(', ') || 'nenhum'}`))
      }, WAIT_MS)
      waiting.add(check)
      check()
    })
  await bot.waitFor('ready')
  return bot
}

/** Conta dona, um membro, servidor com canal de texto e o bot instalado e conectado. */
export async function startSmoke({ api: base = process.env.API ?? 'http://127.0.0.1:8080/api', permissions = VIEW | SEND | HISTORY, readsMessages = false } = {}) {
  const run = Date.now().toString(36)
  const { api, request, makeUser } = createE2E({ api: base, run })
  const owner = await makeUser('Dona')
  const member = await makeUser('Membro')
  const server = await api('/servers', { token: owner.token, method: 'POST', body: { name: `Fumaça ${run}` } })
  const { code } = await api(`/servers/${server.id}/invite-code`, { token: owner.token })
  await api('/invites/join', { token: member.token, method: 'POST', body: { code } })
  const channels = await api(`/servers/${server.id}/channels`, { token: owner.token })
  const channel = channels.find((c) => c.type === 'text' && !c.is_system)
  const { bot, token } = await api('/bots', { token: owner.token, method: 'POST', body: { name: 'Fumacinha', description: 'Bot do teste' } })
  await api(`/bots/${bot.id}`, { token: owner.token, method: 'PATCH', body: { reads_messages: true } })
  const install = (body) => api(`/servers/${server.id}/bots/${bot.id}`, { token: owner.token, method: 'PUT', body })
  await install({ permissions, reads_messages: readsMessages })
  const gateway = await connectBot(api, token)
  const say = (who, content, extra = {}) => api(`/channels/${channel.id}/messages`, { token: who.token ?? who, method: 'POST', body: { content, ...extra } })
  return { base, api, request, owner, member, server, channel, bot, token, gateway, install, permissions, say }
}

function createChecks() {
  let failed = 0
  const check = (what, ok, detail) => {
    console.log(`${ok ? 'PASS' : 'FALHOU'} ${what}${ok || detail === undefined ? '' : `: ${JSON.stringify(detail)}`}`)
    if (!ok) failed++
  }
  return { check, failed: () => failed }
}

async function conversa(s, check) {
  const ready = s.gateway.events[0]
  check('ready traz o bot e o servidor', ready.type === 'ready' && ready.data.bot.id === s.bot.id && ready.data.servers.some((x) => x.id === s.server.id), ready)
  const presence = await s.api(`/presence?ids=${s.bot.id}`, { token: s.member.token })
  check('conectado, aparece online', presence[s.bot.id] === 'online', presence)

  await s.say(s.member, 'conversa que não é com o bot')
  const asked = await s.say(s.member, `@${s.bot.username} oi`)
  const got = await s.gateway.waitFor('message.create', (d) => d.message.id === asked.id)
  check('sem leitura, só recebe a mensagem que o menciona', s.gateway.events.filter((e) => e.type === 'message.create').length === 1, s.gateway.events.map((e) => e.type))
  const answer = await s.say(s.token, `oi, ${got.message.author.display_name}!`, { reply_to_id: got.message.id })
  const list = await s.api(`/channels/${s.channel.id}/messages`, { token: s.member.token })
  check('a pessoa vê a resposta do bot', list.some((m) => m.id === answer.id && m.author_id === s.bot.id && m.reply_to?.id === asked.id))
}

async function leitura(s, check) {
  const refused = await s.request(`/channels/${s.channel.id}/messages`, { token: s.token })
  check('sem leitura, a API não lista as mensagens', refused.status === 403 && refused.body.code === 'reads_messages_off', refused.body)
  await s.install({ permissions: s.permissions, reads_messages: true })
  const free = await s.say(s.member, 'agora ele lê')
  await s.gateway.waitFor('message.create', (d) => d.message.id === free.id)
  check('com o aceite, recebe a conversa', true)
  const allowed = await s.request(`/channels/${s.channel.id}/messages`, { token: s.token })
  check('e a API lista as mensagens', allowed.ok, allowed.body)
}

async function eventos(s, check) {
  const react = (method) => s.api(`/channels/${s.channel.id}/messages/${s.reacted}/reactions`, { token: s.member.token, method, body: { emoji: '👍' } })
  s.reacted = (await s.say(s.token, 'reaja aqui')).id
  await react('POST')
  await s.gateway.waitFor('reaction.add', (d) => d.message_id === s.reacted && d.user_id === s.member.id)
  check('recebe a reação', true)

  const secret = await s.api(`/servers/${s.server.id}/channels`, { token: s.owner.token, method: 'POST', body: { name: 'segredo', type: 'text', private: true } })
  const roles = await s.api(`/servers/${s.server.id}/roles`, { token: s.owner.token })
  const everyone = roles.find((r) => r.is_default)
  await s.api(`/servers/${s.server.id}/channels/${secret.id}/overwrites/role/${everyone.id}`, { token: s.owner.token, method: 'PUT', body: { allow: 0, deny: VIEW } })
  await s.api(`/channels/${secret.id}/messages`, { token: s.owner.token, method: 'POST', body: { content: `@${s.bot.username} você não devia ver isto` } })
  const marker = await s.say(s.member, 'depois do segredo')
  await s.gateway.waitFor('message.create', (d) => d.message.id === marker.id)
  check('canal privado não chega ao bot', !s.gateway.events.some((e) => JSON.stringify(e).includes('não devia ver')))
  const seqs = s.gateway.events.slice(1).map((e) => e.seq)
  check('o seq não tem furo', seqs.every((n, i) => n === i + 1), seqs)
}

async function recusas(s, check) {
  const closedRoutes = [['PUT', '/users/me/password'], ['GET', '/friends'], ['GET', '/creditos'], ['POST', '/servers'], ['DELETE', `/servers/${s.server.id}`]]
  const answers = await Promise.all(closedRoutes.map(([method, path]) => s.request(path, { token: s.token, method, body: method === 'GET' ? undefined : {} })))
  check('rotas fechadas recusam o token do bot', answers.every((r) => r.status === 403 && r.body.code === 'route_not_allowed'), answers.map((r) => r.status))
  const { token } = await s.api(`/bots/${s.bot.id}/token`, { token: s.owner.token, method: 'POST' })
  check('trocar o token derruba a conexão (4001)', (await s.gateway.closed) === 4001)
  const old = await s.request('/bots/@me', { token: s.token })
  check('e o token antigo não vale mais', old.status === 401 && old.body.code === 'token_invalid', old.body)

  const again = await connectBot(s.api, token)
  await s.api(`/servers/${s.server.id}/bots/${s.bot.id}`, { token: s.owner.token, method: 'DELETE' })
  await again.waitFor('server.leave', (d) => d.server_id === s.server.id)
  check('tirado do servidor, recebe server.leave', true)
  await s.api(`/bots/${s.bot.id}`, { token: s.owner.token, method: 'DELETE' })
  check('apagar o bot derruba a conexão (4001)', (await again.closed) === 4001)
}

async function main() {
  const { check, failed } = createChecks()
  const smoke = await startSmoke()
  for (const step of [conversa, leitura, eventos, comandos, httpAssinado, recusas]) await step(smoke, check)
  await smoke.api(`/servers/${smoke.server.id}`, { token: smoke.owner.token, method: 'DELETE' })
  console.log(failed() ? `\n${failed()} verificação(ões) falharam` : '\nTudo certo com os bots')
  process.exit(failed() ? 1 : 0)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
