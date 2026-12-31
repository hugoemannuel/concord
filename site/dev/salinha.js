/*
 * SDK de bots da Salinha: um arquivo, Node 22.7 ou mais novo, sem instalar nada.
 *
 *   import { Bot } from './salinha.js'
 *   const bot = new Bot({ token: process.env.SALINHA_TOKEN, url: process.env.SALINHA_URL })
 *   bot.command('ola', 'Diz oi', (i) => i.reply(`Oi, ${i.user.display_name}!`))
 *   bot.start()
 *
 * Rode com: node --env-file=.env bot.mjs
 * Documentação: https://salinha.bhrx.com.br/dev/ (para IA: /dev/llms-full.txt)
 */

const DEFAULT_URL = 'https://app-salinha.bhrx.com.br'
const TOKEN_REFUSED = 'O token do bot não vale mais. Gere outro na Salinha, em Configurações → Bots e API, e troque no arquivo .env.'
const TRIES = 5
// Espera maior que esta (modo lento do canal, por exemplo) vira erro na hora.
const LONGEST_WAIT_S = 30
const CLOSED_TOKEN = 4001
const CLOSED_FULL = 4002
const CLOSED_RESTART = 1012

/** Os bits de permissão. Para juntar, some: PERMISSIONS.VIEW_CHANNEL + PERMISSIONS.SEND_MESSAGES. */
export const PERMISSIONS = Object.freeze({
  VIEW_CHANNEL: 2 ** 0,
  MANAGE_CHANNELS: 2 ** 1,
  MANAGE_ROLES: 2 ** 2,
  MANAGE_SERVER: 2 ** 3,
  CREATE_INVITE: 2 ** 4,
  KICK_MEMBERS: 2 ** 5,
  BAN_MEMBERS: 2 ** 6,
  ADMINISTRATOR: 2 ** 7,
  SEND_MESSAGES: 2 ** 8,
  ATTACH_FILES: 2 ** 9,
  ADD_REACTIONS: 2 ** 10,
  MENTION_EVERYONE: 2 ** 11,
  MANAGE_MESSAGES: 2 ** 12,
  READ_MESSAGE_HISTORY: 2 ** 13,
  VIEW_AUDIT_LOG: 2 ** 14,
  ADD_EMOJIS: 2 ** 15,
  CONNECT: 2 ** 16,
  SPEAK: 2 ** 17,
  STREAM: 2 ** 18,
  MUTE_MEMBERS: 2 ** 19,
  DEAFEN_MEMBERS: 2 ** 20,
  MOVE_MEMBERS: 2 ** 21,
  USE_SOUNDBOARD: 2 ** 22,
  MANAGE_EXPRESSIONS: 2 ** 23,
  DISCONNECT_MEMBERS: 2 ** 24,
  INVITE_GUESTS: 2 ** 25,
  CHANGE_NICKNAME: 2 ** 26,
  MANAGE_NICKNAMES: 2 ** 27,
  ADD_SOUNDS: 2 ** 28,
  ADD_STICKERS: 2 ** 29,
  SEND_TTS_MESSAGES: 2 ** 30,
  USE_EXTERNAL_EMOJIS: 2 ** 31,
  LOCK_VOICE_CHANNEL: 2 ** 32,
  START_CASTIGO: 2 ** 33
})

/** hasPermission(i.member.permissions, 'BAN_MEMBERS'). Administrador pode tudo. */
export function hasPermission(permissions, name) {
  const on = (bit) => Math.floor(permissions / bit) % 2 === 1
  return on(PERMISSIONS.ADMINISTRATOR) || on(PERMISSIONS[name])
}

/** Recusa da API: status, code (estável), errors (campo a campo) e retryAfter (segundos). */
export class SalinhaError extends Error {
  constructor(what, status, body) {
    super(`${what}: ${body?.error ?? `a Salinha respondeu ${status}`}`)
    this.name = 'SalinhaError'
    this.status = status
    this.code = body?.code
    this.errors = body?.errors ?? []
    this.retryAfter = body?.retry_after
  }
}

const STYLES = { blue: 1, gray: 2, green: 3, red: 4 }

/** button('Aceitar', 'aceitar', { style: 'green', emoji: '✅', disabled: false }) */
export function button(label, customId, { style = 'blue', emoji, disabled } = {}) {
  return clean({ type: 2, style: STYLES[style] ?? style, label, emoji, custom_id: customId, disabled })
}

/** Botão que abre um endereço. */
export function link(label, url, { emoji } = {}) {
  return clean({ type: 2, style: 5, label, emoji, url })
}

/** Uma linha com até 5 botões. components: [row(button(...), button(...))] */
export function row(...buttons) {
  return { type: 1, components: buttons }
}

/** A linha com uma lista de escolha. As opções são textos ou { label, value, description, emoji, default }. */
export function select(customId, options, { placeholder, min, max } = {}) {
  const list = options.map((o) => (typeof o === 'string' ? { label: o, value: o } : o))
  return row(clean({ type: 3, custom_id: customId, placeholder, min_values: min, max_values: max, options: list }))
}

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const asMessage = (m) => (typeof m === 'string' ? { content: m } : m)

/** O que alguém fez com o bot: um comando, um botão, uma lista ou um modal. */
class Interaction {
  #bot
  #state = 'new'
  // A primeira resposta ainda a caminho: quem não usa await não pode atropelar.
  #sending = null

  constructor(bot, data) {
    this.#bot = bot
    Object.assign(this, data)
    /** Comando: as opções preenchidas. */
    this.options = data.command?.options ?? {}
    /** Lista: o que foi escolhido (lista de textos). Modal: { campo: texto }. */
    this.values = data.component?.values ?? data.modal?.values ?? []
    this.customId = data.component?.custom_id ?? data.modal?.custom_id
    /** O que veio no lugar do * de 'voto:*'. */
    this.param = ''
  }

  /** Já respondeu (ou avisou que vai demorar)? */
  get answered() {
    return this.#state !== 'new' || this.#sending !== null
  }

  /** A pessoa ainda está esperando? */
  get waiting() {
    return this.#state !== 'answered' && this.#sending === null
  }

  /** A pessoa tem esta permissão neste canal? Numa DM, não. */
  can(name) {
    return this.member ? hasPermission(this.member.permissions, name) : false
  }

  /** Responde. Depois de defer(), preenche a resposta adiada; depois de respondido, manda outra mensagem. */
  async reply(message) {
    await this.#sending
    if (this.#state === 'deferred') return this.edit(message)
    if (this.#state === 'answered') return this.#call('POST', 'messages', asMessage(message))
    return this.#callback('reply', asMessage(message))
  }

  /** Vai demorar mais de 3 segundos: avisa já e responda com reply() em até 15 minutos. */
  async defer({ ephemeral } = {}) {
    await this.#callback('defer', clean({ ephemeral }), 'deferred')
  }

  /** Botão ou lista: troca a mensagem onde ele está. */
  async update(message) {
    await this.#sending
    if (this.answered) return this.edit(message)
    return this.#callback('update', asMessage(message))
  }

  /** Botão ou lista: aceita o clique sem mudar nada. */
  async deferUpdate() {
    await this.#callback('defer_update')
  }

  /** Abre uma janela com campos: { custom_id, title, fields: [{ id, label, style, required }] }. */
  async modal(form) {
    await this.#callback('modal', form)
  }

  /** Edita a resposta. */
  async edit(message) {
    const sent = await this.#call('PATCH', 'messages/@original', asMessage(message))
    this.#state = 'answered'
    return sent
  }

  /** Apaga a resposta. */
  async deleteReply() {
    await this.#call('DELETE', 'messages/@original')
  }

  async #callback(type, data, next = 'answered') {
    const call = this.#call('POST', 'callback', clean({ type, data }))
    this.#sending = call.then(() => { this.#state = next }, () => {}).then(() => { this.#sending = null })
    const answer = await call
    await this.#sending
    return answer?.message ?? null
  }

  #call(method, path, body) {
    return this.#bot.api(method, `/interactions/${this.id}/${this.token}/${path}`, body)
  }
}

export class Bot {
  #token
  #base
  #log
  #commands = new Map()
  #components = { button: new Map(), select: new Map(), modal: new Map() }
  #listeners = new Map()
  #queues = new Map()
  #socket = null
  #timers = new Set()
  #running = false
  #failures = 0
  #lastSeq = 0
  // Um erro que o código do bot não tratou (faltou um await) não derruba o bot.
  #loose = (e) => this.#log('Erro que ninguém tratou (falta um await ou um return?):', e?.stack ?? e)
  /** Esperas, em milissegundos: reconectar, pedir de novo e desistir de um pedido. */
  waits = { first: 1000, max: 60_000, restart: 1000, full: 30_000, silence: 75_000, settled: 30_000, retry: 1000, request: 30_000 }
  /** A ficha do bot e os servidores dele, depois de conectar. */
  me = null
  servers = []

  constructor({ token, url = DEFAULT_URL, log = console.log } = {}) {
    if (!token) throw new Error('Falta o token do bot. Ponha SALINHA_TOKEN no arquivo .env e rode com: node --env-file=.env bot.mjs')
    if (!token.startsWith('sb_')) throw new Error('Isto não é o token de um bot: ele começa com sb_. Copie de novo em Configurações → Bots e API.')
    this.#token = token
    this.#base = url.replace(/\/+$/, '').replace(/\/api$/, '')
    this.#log = (...parts) => log('[salinha]', ...parts)
  }

  /** command('dado', 'Rola um dado', [{ name, description, type, required }], (i) => i.reply('4')). As opções são opcionais. */
  command(name, description, options, handler = options) {
    this.#commands.set(name, { name, description, options: Array.isArray(options) ? options : [], handler })
    return this
  }

  /** Clique no botão com este custom_id. 'voto:*' vale para todos que começam com voto: (o resto vem em i.param). */
  button(customId, handler) {
    this.#components.button.set(customId, handler)
    return this
  }

  /** Escolha numa lista; vem em i.values. */
  select(customId, handler) {
    this.#components.select.set(customId, handler)
    return this
  }

  /** Modal enviado; os campos vêm em i.values. */
  modal(customId, handler) {
    this.#components.modal.set(customId, handler)
    return this
  }

  /** Ouve um evento: 'message.create', 'member.join', 'reaction.add'... */
  on(event, handler) {
    this.#listeners.set(event, [...(this.#listeners.get(event) ?? []), handler])
    return this
  }

  /** Registra os comandos, conecta e fica no ar, reconectando sozinho. */
  async start() {
    this.#running = true
    const commands = [...this.#commands.values()].map(({ name, description, options }) => ({ name, description, options }))
    while (this.#running) {
      try {
        if (commands.length) await this.api('PUT', '/bots/@me/commands', commands)
        await this.#connect()
        break
      } catch (e) {
        if (!passing(e)) {
          this.#running = false
          throw e.code === 'token_invalid' ? new Error(TOKEN_REFUSED) : e
        }
        const wait = this.#wait(0)
        this.#log(`Sem conexão com a Salinha (${e.message}). Tentando de novo em ${Math.ceil(wait / 1000)} s.`)
        await sleep(wait)
      }
    }
    if (this.#running && !process.listeners('unhandledRejection').includes(this.#loose)) process.on('unhandledRejection', this.#loose)
  }

  stop() {
    this.#running = false
    process.off('unhandledRejection', this.#loose)
    for (const timer of this.#timers) clearTimeout(timer)
    this.#timers.clear()
    this.#socket?.close()
    this.#socket = null
  }

  // Mensagens. Onde se pede "lugar" vale o id de um canal, um evento ou uma mensagem.

  /** Manda uma mensagem: texto ou { content, embeds, components, reply_to_id, attachment_ids, allowed_mentions }. */
  send(place, message) {
    return this.api('POST', `${room(place)}/messages`, asMessage(message))
  }

  /** Manda no privado de alguém que divide um servidor com o bot. */
  async dm(userId, message) {
    const { id } = await this.api('GET', `/conversations/with/${userId}`)
    return this.send({ conversation_id: id }, message)
  }

  /** Edita uma mensagem do bot. O que não vier fica como está. */
  edit(message, change) {
    return this.api('PATCH', messagePath(message), asMessage(change))
  }

  async delete(message) {
    await this.api('DELETE', messagePath(message))
  }

  async react(message, emoji) {
    await this.api('POST', `${messagePath(message)}/reactions`, { emoji })
  }

  async unreact(message, emoji) {
    await this.api('DELETE', `${messagePath(message)}/reactions?emoji=${encodeURIComponent(emoji)}`)
  }

  /** Envia um arquivo; mande o id devolvido em attachment_ids. data: Buffer, Uint8Array, texto ou Blob. */
  upload(place, filename, data) {
    const form = new FormData()
    form.append('file', data instanceof Blob ? data : new Blob([data]), filename)
    return this.api('POST', `${room(place)}/attachments`, form)
  }

  async addRole(serverId, userId, roleId) {
    await this.api('PUT', `/servers/${serverId}/members/${userId}/roles/${roleId}`)
  }

  async removeRole(serverId, userId, roleId) {
    await this.api('DELETE', `/servers/${serverId}/members/${userId}/roles/${roleId}`)
  }

  /** A pessoa no servidor (username, display_name, nickname, role_ids...), ou null se ela não está lá. */
  async member(serverId, userId) {
    const { members } = await this.api('GET', `/servers/${serverId}`)
    return members.find((m) => m.user_id === userId) ?? null
  }

  /** Qualquer rota da API: bot.api('GET', '/servers/ID/channels'). Espera a vez no 429. */
  api(method, path, body) {
    const queue = queueOf(method, path)
    if (!queue) return this.#request(method, path, body)
    // Um envio por vez em cada lugar: na ordem, e sem gastar o limite à toa.
    const turn = (this.#queues.get(queue) ?? Promise.resolve()).then(() => this.#request(method, path, body))
    const done = turn.catch(() => {}).then(() => {
      if (this.#queues.get(queue) === done) this.#queues.delete(queue)
    })
    this.#queues.set(queue, done)
    // Outra promessa: a de cima já foi tratada pela fila, e um erro sumiria.
    return turn.then((answer) => answer)
  }

  async #request(method, path, body) {
    for (let attempt = 1; ; attempt++) {
      const answer = await this.#fetch(method, path, body).catch((e) => ({ failure: e, status: 0 }))
      if (answer.ok) return answer.status === 204 ? null : answer.json()
      const wait = await retryIn(method, answer, attempt, this.waits.retry)
      if (wait === null) throw answer.failure ?? new SalinhaError(`${method} ${hideToken(path)}`, answer.status, await answer.body$)
      await sleep(wait)
    }
  }

  async #fetch(method, path, body) {
    const form = body instanceof FormData
    const headers = clean({
      // O token da interação, no caminho, já é a autorização dela.
      Authorization: path.startsWith('/interactions/') ? undefined : `Bot ${this.#token}`,
      'Content-Type': body === undefined || form ? undefined : 'application/json'
    })
    // Sem prazo, um pedido que nunca volta prenderia a fila do canal. Arquivo demora mais.
    const signal = AbortSignal.timeout(this.waits.request * (form ? 10 : 1))
    const res = await fetch(`${this.#base}/api${path}`, { method, headers, signal, body: form || body === undefined ? body : JSON.stringify(body) })
    if (!res.ok) res.body$ = res.json().catch(() => null)
    return res
  }

  // Conexão.

  async #connect() {
    const { url, ticket } = await this.api('GET', '/bots/@me/gateway')
    if (!this.#running) return
    await new Promise((resolve, reject) => this.#open(`${url}?ticket=${encodeURIComponent(ticket)}`, resolve, reject))
  }

  #open(address, resolve, reject) {
    const socket = new WebSocket(address)
    let silence = null
    let ready = false
    const since = Date.now()
    this.#socket = socket
    const lost = (code) => {
      this.#clear(silence)
      if (this.#socket !== socket) return
      this.#socket = null
      if (Date.now() - since > this.waits.settled) this.#failures = 0
      if (code === CLOSED_TOKEN) return ready ? this.#refused() : reject(new Error(TOKEN_REFUSED))
      this.#again(code)
      if (!ready) resolve()
    }
    const alive = () => {
      this.#clear(silence)
      silence = this.#after(this.waits.silence, () => {
        socket.close()
        lost(0)
      })
    }
    socket.addEventListener('message', ({ data }) => {
      if (this.#socket !== socket) return
      alive()
      const frame = JSON.parse(data)
      if (frame.type === 'ping') return socket.send('{"type":"pong"}')
      if (frame.type === 'ready') {
        ready = true
        this.#lastSeq = 0
        resolve()
      }
      this.#receive(frame)
    })
    socket.addEventListener('close', ({ code }) => lost(code))
    // Em algumas versões do Node 22, a conexão recusada só avisa por aqui.
    socket.addEventListener('error', () => lost(0))
    alive()
  }

  /** O token caiu com o bot no ar: não adianta insistir. */
  #refused() {
    this.stop()
    this.#log(TOKEN_REFUSED)
    process.exitCode = 1
  }

  #again(code) {
    if (!this.#running) return
    const wait = this.#wait(code)
    this.#log(code === CLOSED_FULL ? 'Este bot já está ligado em outro lugar (são até 2 conexões).' : 'A conexão caiu.', `Tentando de novo em ${Math.ceil(wait / 1000)} s.`)
    this.#after(wait, () => this.#connect().catch((e) => {
      if (e.code === 'token_invalid' || e.message === TOKEN_REFUSED) return this.#refused()
      this.#again(0)
    }))
  }

  /** Cada queda seguida espera o dobro, com um sorteio para os bots não voltarem todos juntos. */
  #wait(code) {
    if (code === CLOSED_FULL) return this.waits.full
    const spread = 0.5 + Math.random()
    if (code === CLOSED_RESTART) return this.waits.restart * spread
    return Math.min(this.waits.first * 2 ** this.#failures++, this.waits.max) * spread
  }

  #after(ms, fn) {
    const timer = setTimeout(() => {
      this.#timers.delete(timer)
      fn()
    }, ms)
    this.#timers.add(timer)
    return timer
  }

  #clear(timer) {
    clearTimeout(timer)
    this.#timers.delete(timer)
  }

  // Eventos.

  #receive({ type, data, seq }) {
    if (seq) {
      if (seq > this.#lastSeq + 1) this.#log(`O bot perdeu ${seq - this.#lastSeq - 1} evento(s): estava lento demais para receber.`)
      this.#lastSeq = seq
    }
    if (type === 'ready') this.#ready(data)
    if (type === 'pong') return
    const event = type === 'interaction.create' ? new Interaction(this, data) : this.#event(type, data)
    if (type === 'interaction.create') this.#interact(event)
    for (const handler of this.#listeners.get(type) ?? []) this.#run(type, () => handler(event))
  }

  #ready({ bot, servers }) {
    this.me = bot
    this.servers = servers
    this.#log(`${bot.name} está no ar, em ${servers.length} servidor(es).`)
  }

  /** O data do evento, com user e reply prontos para usar. */
  #event(type, data) {
    const user = userOf(data)
    const event = user ? { ...data, user } : { ...data }
    if (type === 'message.create' || type === 'message.update') {
      event.reply = (message) => this.send(data, { ...asMessage(message), reply_to_id: data.message.id })
    }
    return event
  }

  #run(what, fn) {
    return Promise.resolve().then(fn).then(() => true, (e) => {
      this.#log(`Erro em ${what}:`, e?.stack ?? e)
      return false
    })
  }

  async #interact(i) {
    const { name, handler } = this.#handlerOf(i)
    if (!handler) {
      // Quem ouve 'interaction.create' pode estar cuidando dela.
      if (!this.#listeners.has('interaction.create')) this.#log(`Ninguém no código cuida de ${name}.`)
      return
    }
    const fine = await this.#run(name, () => handler(i))
    if (fine && i.answered) return
    if (fine) return this.#log(`${name} terminou sem responder: use i.reply(...) com await, ou devolva a promessa.`)
    if (i.waiting) await i.reply({ content: 'Algo deu errado. Tente de novo.', ephemeral: true }).catch(() => {})
  }

  #handlerOf(i) {
    if (i.type === 'command') return { name: `/${i.command.name}`, handler: this.#commands.get(i.command.name)?.handler }
    const kind = i.type === 'modal' ? 'modal' : i.component.kind
    const handlers = this.#components[kind]
    const name = `${kind} ${i.customId}`
    if (handlers.has(i.customId)) return { name, handler: handlers.get(i.customId) }
    const pattern = [...handlers.keys()].filter((k) => k.endsWith('*') && i.customId.startsWith(k.slice(0, -1))).sort((a, b) => b.length - a.length)[0]
    if (!pattern) return { name }
    i.param = i.customId.slice(pattern.length - 1)
    return { name, handler: handlers.get(pattern) }
  }
}

/** Falha que passa sozinha: rede fora ou servidor reiniciando. Recusa da API não passa. */
const passing = (e) => e.message !== TOKEN_REFUSED && (!(e instanceof SalinhaError) || e.status >= 500 || e.status === 429)

/** O caminho do canal ou da conversa. */
function room(place) {
  if (typeof place === 'string') return `/channels/${place}`
  if (place?.conversation_id) return `/conversations/${place.conversation_id}`
  if (place?.channel_id) return `/channels/${place.channel_id}`
  throw new Error('Diga onde: o id de um canal, um evento ou uma mensagem.')
}

function messagePath(message) {
  const id = message?.message_id ?? message?.message?.id ?? message?.id
  if (!id) throw new Error('Passe a mensagem (o que bot.send devolveu, ou o evento), não só o id dela.')
  return `${room(message)}/messages/${id}`
}

/** Quem fez o que o evento conta. */
function userOf(data) {
  if (data.message) return data.message.author
  if (data.member) return { ...data.member, id: data.member.user_id }
  return data.user_id ? { id: data.user_id } : null
}

const SENDS = /^(\/(?:channels|conversations)\/[^/]+)\/(?:messages|polls)$/

const queueOf = (method, path) => (method === 'POST' ? SENDS.exec(path)?.[1] : undefined)

const hideToken = (path) => path.replace(/^(\/interactions\/[^/]+)\/[^/]+/, '$1/…')

/** Milissegundos até tentar de novo, ou null se não adianta. */
async function retryIn(method, answer, attempt, step) {
  if (attempt >= TRIES) return null
  if (answer.status === 429) {
    const seconds = (await answer.body$)?.retry_after ?? Number(answer.headers.get('Retry-After') ?? 1)
    return seconds <= LONGEST_WAIT_S ? seconds * 1000 : null
  }
  // Rede fora ou servidor reiniciando: repetir um POST poderia mandar duas vezes.
  const down = answer.failure || answer.status === 502 || answer.status === 503 || answer.status === 504
  return down && method !== 'POST' ? step * 2 ** (attempt - 1) : null
}
