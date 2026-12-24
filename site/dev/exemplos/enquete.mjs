// Enquete com botões: cada pessoa tem um voto, que pode trocar, e o placar muda na hora.
//
//   /enquete pergunta:Que jogo hoje? opcoes:Minecraft, Valorant, Filme
//
// Permissões do bot: Ver canais e Enviar mensagens.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { Bot, button, row } from './salinha.js'

const bot = new Bot({ token: process.env.SALINHA_TOKEN, url: process.env.SALINHA_URL })

// Os votos ficam num arquivo: a enquete continua valendo se o bot reiniciar.
const FILE = 'enquetes.json'
const polls = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}

/** Grava num arquivo ao lado e troca: se o computador desligar no meio, o anterior continua inteiro. */
function save() {
  writeFileSync(`${FILE}.novo`, JSON.stringify(polls, null, 2))
  renameSync(`${FILE}.novo`, FILE)
}

const OPTIONS = [
  { name: 'pergunta', description: 'O que perguntar', type: 'string', required: true, max: 200 },
  { name: 'opcoes', description: 'De 2 a 4, separadas por vírgula', type: 'string', required: true, max: 200 }
]

bot.command('enquete', 'Pergunta algo ao canal', OPTIONS, async (i) => {
  const options = i.options.opcoes.split(',').map((o) => o.trim()).filter(Boolean)
  if (options.length < 2 || options.length > 4) return i.reply({ content: 'Mande de 2 a 4 opções, separadas por vírgula.', ephemeral: true })
  const poll = { question: i.options.pergunta, options: options.map((o) => o.slice(0, 80)), votes: {}, owner: i.user.id }
  const message = await i.reply(show(poll))
  polls[message.id] = poll
  save()
})

bot.button('voto:*', async (i) => {
  const poll = polls[i.message.id]
  if (!poll) return i.reply({ content: 'Esta enquete já acabou.', ephemeral: true })
  poll.votes[i.user.id] = Number(i.param)
  save()
  await i.update(show(poll))
})

bot.button('encerrar', async (i) => {
  const poll = polls[i.message.id]
  if (!poll) return i.deferUpdate()
  if (i.user.id !== poll.owner && !i.can('MANAGE_MESSAGES')) return i.reply({ content: 'Só quem abriu a enquete pode encerrar.', ephemeral: true })
  delete polls[i.message.id]
  save()
  await i.update({ ...show(poll, 'Enquete encerrada'), components: [] })
})

/** A mensagem da enquete, com o placar de agora. */
function show(poll, footer = 'Um voto por pessoa; dá para trocar.') {
  const votes = Object.values(poll.votes)
  const lines = poll.options.map((option, n) => {
    const count = votes.filter((v) => v === n).length
    const percent = votes.length ? Math.round((count / votes.length) * 100) : 0
    const bar = '█'.repeat(Math.round(percent / 10)).padEnd(10, '░')
    return `**${option}**\n${bar} ${percent}% (${count})`
  })
  return {
    embeds: [{ title: poll.question, description: lines.join('\n\n'), color: '#5865f2', footer: { text: footer } }],
    components: [row(...poll.options.map((option, n) => button(option, `voto:${n}`)), button('Encerrar', 'encerrar', { style: 'gray' }))]
  }
}

bot.start()
