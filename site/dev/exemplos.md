# Exemplos prontos

Cinco programas inteiros para copiar, e um bot em Python. Cada um é um arquivo só, que funciona do jeito que está: foi testado num servidor de verdade.

Para os bots, siga os [três passos](https://salinha.bhrx.com.br/dev/#com-codigo) e troque o conteúdo do `bot.mjs` pelo do exemplo. Tudo é configurado por comando dentro da Salinha, sem procurar id nenhum.

## Boas-vindas

Recebe quem entra e entrega um cargo por botão. Baixe: [boas-vindas.mjs](https://salinha.bhrx.com.br/dev/exemplos/boas-vindas.mjs).

```js boas-vindas.mjs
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
```

## Enquete com botões

Um voto por pessoa, com o placar mudando na mensagem. Baixe: [enquete.mjs](https://salinha.bhrx.com.br/dev/exemplos/enquete.mjs).

```js enquete.mjs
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
```

## Moderação simples

Apaga palavras proibidas e convites de fora, e avisa a pessoa. Precisa [ler as mensagens](https://salinha.bhrx.com.br/dev/bots/#o-que-o-bot-recebe). Baixe: [moderacao.mjs](https://salinha.bhrx.com.br/dev/exemplos/moderacao.mjs).

```js moderacao.mjs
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
```

## Lembrete

"Me lembre daqui a 10 minutos", mesmo que o bot reinicie no meio. Baixe: [lembrete.mjs](https://salinha.bhrx.com.br/dev/exemplos/lembrete.mjs).

```js lembrete.mjs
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
```

## Aviso do GitHub por webhook

Para os avisos prontos, basta [colar o endereço no GitHub](https://salinha.bhrx.com.br/dev/webhooks/#github). Este script é para quando você quer escolher o texto. Baixe: [aviso-github.mjs](https://salinha.bhrx.com.br/dev/exemplos/aviso-github.mjs) e [aviso-github.yml](https://salinha.bhrx.com.br/dev/exemplos/aviso-github.yml).

```js aviso-github.mjs
// Aviso do GitHub por webhook, com a sua cara. Não é um bot: é um script que manda uma mensagem e acaba.
//
// Para os avisos prontos (push, pull request, issue, versão, falha de workflow) nem precisa disto: crie um
// webhook no canal, cole o endereço com /github no fim em Settings → Webhooks do repositório e escolha
// application/json.
//
// Use este script num GitHub Action, quando quiser escolher o que avisar (veja aviso-github.yml).
//   SALINHA_WEBHOOK: o endereço do webhook, guardado em Settings → Secrets → Actions.
const { SALINHA_WEBHOOK, GITHUB_REPOSITORY, GITHUB_REF_NAME, GITHUB_ACTOR, GITHUB_RUN_ID, GITHUB_SERVER_URL = 'https://github.com', RESULTADO = 'success' } = process.env

if (!SALINHA_WEBHOOK) throw new Error('Falta SALINHA_WEBHOOK: o endereço do webhook do canal.')

const passed = RESULTADO === 'success'
const message = {
  username: 'GitHub',
  embeds: [
    {
      title: passed ? 'Publicado!' : 'A publicação falhou',
      description: `**${GITHUB_REPOSITORY}**, por ${GITHUB_ACTOR}`,
      color: passed ? '#2da44e' : '#cf222e',
      fields: [{ name: 'Versão', value: GITHUB_REF_NAME, inline: true }],
      timestamp: new Date().toISOString()
    }
  ],
  components: [{ type: 1, components: [{ type: 2, style: 5, label: 'Ver no GitHub', url: `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}` }] }],
  // Nome de branch e de pessoa vêm de fora: não deixe que avisem ninguém.
  allowed_mentions: { parse: [] }
}

const answer = await fetch(SALINHA_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(message) })
if (!answer.ok) throw new Error(`A Salinha recusou (${answer.status}): ${await answer.text()}`)
console.log('Aviso mandado.')
```

```yaml aviso-github.yml
# Salve como .github/workflows/aviso.yml e ponha aviso-github.mjs na raiz do repositório.
# O endereço do webhook fica em Settings → Secrets and variables → Actions, com o nome SALINHA_WEBHOOK.
name: Aviso na Salinha
on:
  push:
    tags: ['v*']
jobs:
  avisar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      # Ponha aqui os passos que publicam a versão.
      - run: node aviso-github.mjs
        if: always()
        env:
          SALINHA_WEBHOOK: ${{ secrets.SALINHA_WEBHOOK }}
          RESULTADO: ${{ job.status }}
```

## O mesmo em Python

Um comando com botão e a resposta a quem menciona o bot, com reconexão e respeito aos limites. Baixe: [bot.py](https://salinha.bhrx.com.br/dev/exemplos/bot.py).

```python bot.py
"""Um bot da Salinha em Python: um comando com botão e a resposta a quem o menciona.

Precisa de Python 3.10 ou mais novo e de um pacote:  pip install websockets
Rode com:  SALINHA_TOKEN=sb_... python bot.py
(no Windows, no PowerShell:  $env:SALINHA_TOKEN="sb_..."; python bot.py)
"""
import asyncio
import json
import os
import random
import time
import urllib.error
import urllib.parse
import urllib.request

from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed

TOKEN = os.environ["SALINHA_TOKEN"]
API = os.environ.get("SALINHA_URL", "https://app-salinha.bhrx.com.br").rstrip("/") + "/api"

COMMANDS = [
    {
        "name": "dado",
        "description": "Rola um dado",
        "options": [{"name": "lados", "description": "Quantos lados", "type": "integer", "min": 2, "max": 100}],
    }
]


def request(method, path, body=None):
    """Um pedido à API. No 429, espera o que a Salinha pede e tenta de novo."""
    # O endereço de uma interação já leva a autorização dela: o token do bot não vai.
    headers = {"Content-Type": "application/json", "User-Agent": "salinha-bot"}
    if not path.startswith("/interactions/"):
        headers["Authorization"] = f"Bot {TOKEN}"
    data = None if body is None else json.dumps(body).encode()
    for _ in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, data, headers, method=method)) as answer:
                raw = answer.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as error:
            try:
                problem = json.loads(error.read())
            except ValueError:  # servidor reiniciando: a resposta não é JSON
                problem = {}
            if error.code == 401:
                raise SystemExit("O token do bot não vale. Gere outro em Configurações > Bots e API.") from None
            if error.code != 429 or problem.get("retry_after", 1) > 30:
                raise RuntimeError(f"A Salinha recusou ({error.code}): {problem.get('error')}") from None
            time.sleep(problem.get("retry_after", 1))
    raise RuntimeError("Pedidos demais.")


async def api(method, path, body=None):
    """O pedido roda ao lado, para o bot não parar de ouvir enquanto espera."""
    return await asyncio.to_thread(request, method, path, body)


async def answer(interaction, kind, data):
    """Responde a um comando ou botão: o prazo é de 3 segundos."""
    return await api("POST", f"/interactions/{interaction['id']}/{interaction['token']}/callback", {"type": kind, "data": data})


def roll(sides):
    again = {"type": 2, "style": 1, "label": "De novo", "custom_id": f"de-novo:{sides}"}
    return {"content": f"Deu {random.randint(1, sides)}!", "components": [{"type": 1, "components": [again]}]}


async def on_interaction(event):
    if event["type"] == "command" and event["command"]["name"] == "dado":
        await answer(event, "reply", roll(event["command"]["options"].get("lados", 6)))
    elif event["type"] == "component" and event["component"]["custom_id"].startswith("de-novo:"):
        # update troca a mensagem do botão, em vez de mandar outra.
        await answer(event, "update", roll(int(event["component"]["custom_id"].split(":")[1])))


async def on_message(event):
    message = event["message"]
    if message["author"].get("is_bot"):
        return
    room = f"/channels/{event['channel_id']}" if "channel_id" in event else f"/conversations/{event['conversation_id']}"
    await api("POST", f"{room}/messages", {"content": f"Oi, {message['author']['display_name']}!", "reply_to_id": message["id"]})


HANDLERS = {"interaction.create": on_interaction, "message.create": on_message}


async def handle(handler, data):
    try:
        await handler(data)
    except Exception as error:  # um evento com problema não derruba o bot
        print("Erro:", error)


async def listen():
    """Uma conexão: recebe os eventos até ela cair."""
    gateway = await api("GET", "/bots/@me/gateway")
    tasks = set()
    async with connect(f"{gateway['url']}?ticket={urllib.parse.quote(gateway['ticket'])}") as socket:
        async for raw in socket:
            event = json.loads(raw)
            if event["type"] == "ping":
                await socket.send('{"type":"pong"}')
            elif event["type"] == "ready":
                print(event["data"]["bot"]["name"], "está no ar")
            elif event["type"] in HANDLERS:
                task = asyncio.create_task(handle(HANDLERS[event["type"]], event["data"]))
                tasks.add(task)
                task.add_done_callback(tasks.discard)


async def main():
    registered = False
    wait = 1
    while True:
        since = time.monotonic()
        try:
            if not registered:
                await api("PUT", "/bots/@me/commands", COMMANDS)
                registered = True
            await listen()
        except ConnectionClosed as closed:
            if closed.rcvd and closed.rcvd.code == 4001:
                raise SystemExit("O token do bot não vale mais. Gere outro em Configurações > Bots e API.")
        except Exception as error:  # rede fora ou Salinha reiniciando: tenta de novo
            print("Sem conexão:", error)
        if time.monotonic() - since > 30:
            wait = 1
        await asyncio.sleep(wait + random.random())
        wait = min(wait * 2, 60)


asyncio.run(main())
```
