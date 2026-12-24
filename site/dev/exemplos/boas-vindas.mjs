// Boas-vindas: recebe quem entra no servidor e dá um cargo pelo botão.
//
// Quem gerencia o servidor escolhe tudo por comando, sem mexer no código:
//   /boas-vindas canal:#geral cargo:@Amigos
//
// Permissões do bot: Ver canais, Enviar mensagens e, para o cargo, Gerenciar cargos.
// O cargo do bot precisa ficar acima do cargo que ele entrega.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { Bot, button, row } from './salinha.js'

const bot = new Bot({ token: process.env.SALINHA_TOKEN, url: process.env.SALINHA_URL })

// O que cada servidor escolheu fica neste arquivo, para não se perder ao reiniciar.
const FILE = 'boas-vindas.json'
const choices = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}

/** Grava num arquivo ao lado e troca: se o computador desligar no meio, o anterior continua inteiro. */
function save() {
  writeFileSync(`${FILE}.novo`, JSON.stringify(choices, null, 2))
  renameSync(`${FILE}.novo`, FILE)
}

const OPTIONS = [
  { name: 'canal', description: 'Onde receber quem entra', type: 'channel', required: true },
  { name: 'cargo', description: 'Cargo que o botão entrega', type: 'role' }
]

bot.command('boas-vindas', 'Escolhe onde e como receber quem entra', OPTIONS, async (i) => {
  const secret = (content) => i.reply({ content, ephemeral: true })
  if (!i.can('MANAGE_SERVER')) return secret('Só quem gerencia o servidor muda as boas-vindas.')
  const problem = i.options.cargo && (await roleProblem(i))
  if (problem) return secret(problem)
  choices[i.server_id] = { channel: i.options.canal, role: i.options.cargo }
  save()
  await secret('Pronto! Quem entrar agora vai ser recebido.')
})

/** Por que o botão não pode entregar este cargo; vazio se pode. */
async function roleProblem(i) {
  const { server, roles } = await bot.api('GET', `/servers/${i.server_id}`)
  const wanted = roles.find((r) => r.id === i.options.cargo)
  const highest = (mine) => Math.max(0, ...roles.filter(mine).map((r) => r.position))
  // Sem isto, alguém usaria o bot para ganhar um cargo que não pode dar.
  const allowed = i.can('MANAGE_ROLES') && (server.owner_id === i.user.id || highest((r) => i.member.role_ids.includes(r.id)) > wanted.position)
  if (!allowed) return 'Você só pode escolher um cargo abaixo do seu, e precisa da permissão Gerenciar cargos.'
  // Um bot só dá cargos que estão abaixo do dele, e o dele nasce no fim da lista.
  if (highest((r) => r.bot_id === bot.me.id) > wanted.position) return ''
  return 'Ainda não posso dar esse cargo. Em Configurações do servidor → Cargos, arraste o meu cargo para cima dele e use o comando de novo.'
}

bot.on('member.join', async (e) => {
  const choice = choices[e.server_id]
  if (!choice || e.member.is_bot) return
  await bot.send(choice.channel, {
    content: `Boas-vindas, @${e.user.username}!`,
    embeds: [{ title: 'Que bom ter você aqui', description: 'Conte de onde você é e o que gosta de fazer.', color: '#9b6aff' }],
    components: choice.role ? [row(button('Quero participar', `cargo:${choice.role}`, { style: 'green', emoji: '👋' }))] : []
  })
})

bot.button('cargo:*', async (i) => {
  await bot.addRole(i.server_id, i.user.id, i.param)
  await i.reply({ content: 'Pronto, agora você faz parte da turma.', ephemeral: true })
})

bot.start()
