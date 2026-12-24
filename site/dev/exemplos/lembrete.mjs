// Lembrete: o bot chama a pessoa no canal na hora marcada, mesmo que tenha reiniciado no meio.
//
//   /lembrete quando:10m texto:tirar o bolo do forno
//
// Permissões do bot: Ver canais e Enviar mensagens.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { Bot, SalinhaError } from './salinha.js'

const bot = new Bot({ token: process.env.SALINHA_TOKEN, url: process.env.SALINHA_URL })

const FILE = 'lembretes.json'
let reminders = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : []

/** Grava num arquivo ao lado e troca: se o computador desligar no meio, o anterior continua inteiro. */
function save() {
  writeFileSync(`${FILE}.novo`, JSON.stringify(reminders, null, 2))
  renameSync(`${FILE}.novo`, FILE)
}

const UNITS = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }
const LONGEST = 30 * UNITS.d

/** "10m", "2h", "1h30m" ou "1d" em milissegundos; 0 se não der para entender. */
function delay(text) {
  const clean = text.toLowerCase().replace(/\s+/g, '')
  if (!/^(\d+[smhd])+$/.test(clean)) return 0
  return [...clean.matchAll(/(\d+)([smhd])/g)].reduce((sum, [, n, unit]) => sum + n * UNITS[unit], 0)
}

const OPTIONS = [
  { name: 'quando', description: 'Daqui a quanto: 10m, 2h, 1h30m, 1d', type: 'string', required: true, max: 20 },
  { name: 'texto', description: 'Do que lembrar', type: 'string', required: true, max: 500 }
]

bot.command('lembrete', 'Lembra você de algo mais tarde', OPTIONS, async (i) => {
  const wait = delay(i.options.quando)
  if (!wait || wait > LONGEST) return i.reply({ content: 'Diga o tempo assim: 10m, 2h, 1h30m ou 1d (até 30d).', ephemeral: true })
  // Na conversa privada com o bot não há canal: vale a conversa.
  const place = i.channel_id ? { channel_id: i.channel_id } : { conversation_id: i.conversation_id }
  reminders.push({ ...place, username: i.user.username, text: i.options.texto, at: Date.now() + wait })
  save()
  await i.reply({ content: `Combinado! Eu chamo você daqui a ${i.options.quando}.`, ephemeral: true })
})

// Um relógio só para todos, em vez de um timer por lembrete: não se perde ao reiniciar.
let sending = false
setInterval(async () => {
  if (sending) return
  sending = true
  for (const r of reminders.filter((r) => r.at <= Date.now())) {
    try {
      await bot.send(r, `⏰ @${r.username}, você pediu para lembrar: ${r.text}`)
    } catch (e) {
      console.error('Lembrete não saiu:', e.message)
      // Recusado (canal apagado, por exemplo): desiste. Sem internet ou com a Salinha fora: tenta de novo.
      const refused = e instanceof SalinhaError && e.status < 500 && e.status !== 429
      if (!refused) break
    }
    reminders = reminders.filter((other) => other !== r)
    save()
  }
  sending = false
}, 1000)

bot.start()
