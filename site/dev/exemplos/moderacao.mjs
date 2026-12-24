// Moderação simples: apaga mensagens com palavras proibidas e convites de fora, e avisa a pessoa.
//
//   /palavras acao:bloquear palavra:spoiler
//   /palavras acao:ver
//
// O bot precisa LER AS MENSAGENS: ligue isso na ficha dele (Configurações → Bots e API) e aceite
// ao adicionar o bot ao servidor. Permissões: Ver canais, Enviar mensagens e Gerenciar mensagens.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { Bot, hasPermission } from './salinha.js'

const bot = new Bot({ token: process.env.SALINHA_TOKEN, url: process.env.SALINHA_URL })

const FILE = 'palavras.json'
const blocked = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}

/** Grava num arquivo ao lado e troca: se o computador desligar no meio, o anterior continua inteiro. */
function save() {
  writeFileSync(`${FILE}.novo`, JSON.stringify(blocked, null, 2))
  renameSync(`${FILE}.novo`, FILE)
}

/** Sem maiúsculas nem acentos: "Spóiler" e "spoiler" são a mesma palavra. */
const plain = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

const INVITE = /(?:discord\.gg|discord\.com\/invite)\/\S+/i

const OPTIONS = [
  {
    name: 'acao', description: 'O que fazer', type: 'string', required: true,
    choices: [{ name: 'Bloquear', value: 'bloquear' }, { name: 'Liberar', value: 'liberar' }, { name: 'Ver a lista', value: 'ver' }]
  },
  { name: 'palavra', description: 'A palavra', type: 'string', max: 50 }
]

bot.command('palavras', 'Cuida das palavras proibidas', OPTIONS, async (i) => {
  const secret = (content) => i.reply({ content, ephemeral: true })
  if (!i.can('MANAGE_MESSAGES')) return secret('Só quem gerencia as mensagens usa este comando.')
  const words = new Set(blocked[i.server_id])
  const word = plain(i.options.palavra ?? '').trim()
  if (i.options.acao === 'ver') return secret(words.size ? `Proibidas: ${[...words].join(', ')}` : 'Nenhuma palavra proibida.')
  if (!word) return secret('Diga qual palavra.')
  if (i.options.acao === 'bloquear') words.add(word)
  else words.delete(word)
  blocked[i.server_id] = [...words]
  save()
  await secret(i.options.acao === 'bloquear' ? `"${word}" agora é apagada.` : `"${word}" está liberada.`)
})

bot.on('message.create', check)
bot.on('message.update', check)

async function check(e) {
  if (!e.server_id || e.user.is_bot || !breaksRules(e)) return
  // Quem gerencia as mensagens pode falar do assunto. Só consulta quando há o que apagar.
  if (await moderates(e.server_id, e.user.id)) return
  await bot.delete(e)
  const warning = await bot.send(e, `@${e.user.username}, essa mensagem não pode aqui.`)
  setTimeout(() => bot.delete(warning).catch(() => {}), 10_000)
}

function breaksRules({ server_id: serverId, message }) {
  const words = plain(message.content).split(/[^\p{L}\p{N}]+/u)
  return INVITE.test(message.content) || (blocked[serverId] ?? []).some((w) => words.includes(w))
}

async function moderates(serverId, userId) {
  const { server, members, roles } = await bot.api('GET', `/servers/${serverId}`)
  if (server.owner_id === userId) return true
  const mine = members.find((m) => m.user_id === userId)?.role_ids ?? []
  return roles.some((r) => mine.includes(r.id) && hasPermission(r.permissions, 'MANAGE_MESSAGES'))
}

bot.start()
