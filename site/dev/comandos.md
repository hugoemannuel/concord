# Comandos e botões

Quem digita `/` num canal vê os comandos dos bots dali, com a foto de cada um e o que preencher. O bot recebe o pedido e tem **3 segundos** para responder.

## Comandos com barra

```js
import { Bot, button, row } from './salinha.js'

const bot = new Bot({ token: process.env.SALINHA_TOKEN, url: process.env.SALINHA_URL })

const opcoes = [
  { name: 'lados', description: 'Quantos lados', type: 'integer', required: true, min: 2, max: 100 },
  { name: 'para', description: 'Quem vai jogar', type: 'user' }
]

bot.command('dado', 'Rola um dado', opcoes, (i) => {
  const n = 1 + Math.floor(Math.random() * i.options.lados)
  return i.reply(`Deu ${n}!`)
})

bot.start()
```

O SDK registra os comandos ao ligar, e a lista nova troca a antiga. No app, um comando novo pode levar até 1 minuto para aparecer.

- **Nome** do comando e da opção: de 1 a 32 letras minúsculas, números, `-` ou `_`, sem espaço. **Descrição** é obrigatória, com até 100 letras.
- Até 50 comandos por bot e 25 opções em cada um. As obrigatórias (`required: true`) o app não deixa em branco.

| `type` | O app mostra | `i.options` recebe |
|---|---|---|
| `string` | Texto (`min` e `max` são o tamanho) | texto |
| `integer`, `number` | Número (`min` e `max` são o valor) | número |
| `boolean` | Sim ou não | `true` ou `false` |
| `user`, `channel`, `role` | Escolha na lista | o **id** |

`string`, `integer` e `number` aceitam `choices`, com até 25 escolhas prontas: `choices: [{ name: 'Azul', value: 'azul' }]`. Opção que a pessoa não preencheu não vem em `i.options`.

Para chegar do id de uma pessoa ao nome dela, use `bot.member`:

```js
bot.command('abraco', 'Abraça alguém', [{ name: 'quem', description: 'Quem recebe', type: 'user', required: true }], async (i) => {
  const pessoa = await bot.member(i.server_id, i.options.quem)
  return i.reply(`${i.user.display_name} abraçou @${pessoa.username}!`)
})
```

## Responder

| Chamada | Faz |
|---|---|
| `i.reply(mensagem)` | Responde no canal |
| `i.reply({ content, ephemeral: true })` | Responde só para quem usou. Não fica gravada |
| `i.defer({ ephemeral })` | "Já vou": some o prazo de 3 segundos. Depois, `i.reply(...)` em até 15 minutos |
| `i.update(mensagem)` | Em botão e lista: troca a mensagem onde eles estão |
| `i.deferUpdate()` | Em botão e lista: aceita o clique sem mudar nada |
| `i.modal({ custom_id, title, fields })` | Abre uma janela com campos |
| `i.edit(mensagem)`, `i.deleteReply()` | Edita ou apaga a resposta |

Depois da primeira resposta, `i.reply` manda outra mensagem (até 20 por comando). A mensagem aceita `content`, `embeds`, `components` e `allowed_mentions`, como em [Mandar mensagens](https://salinha.bhrx.com.br/dev/bots/#mandar-mensagens).

```js
bot.command('clima', 'Mostra o tempo', async (i) => {
  // Vai consultar outro site: avisa primeiro, para não passar dos 3 segundos.
  await i.defer()
  const resposta = await fetch('https://exemplo.com/clima')
  await i.reply(await resposta.text())
})
```

**Em `i` também vem:** `i.user` (`id`, `username`, `display_name`), `i.server_id`, `i.channel_id`, `i.member` (cargos e permissões; `null` no privado), `i.can('MANAGE_MESSAGES')` (a pessoa pode? O dono e quem é Administrador podem tudo; no privado é sempre `false`) e `i.message` (a mensagem do botão).

> **Confira quem usou.** O app mostra o comando a todos que podem escrever no canal. Se ele é só da moderação, comece com `if (!i.can('MANAGE_MESSAGES')) return i.reply({ content: 'Só a moderação usa.', ephemeral: true })`.

## Botões e listas

```js
import { Bot, button, link, row, select } from './salinha.js'

const bot = new Bot({ token: process.env.SALINHA_TOKEN, url: process.env.SALINHA_URL })

bot.command('menu', 'Mostra o menu', (i) => i.reply({
  content: 'O que você quer?',
  components: [
    row(button('Pizza', 'pedir:pizza', { style: 'green', emoji: '🍕' }), button('Nada', 'nada', { style: 'gray' }), link('Cardápio', 'https://exemplo.com')),
    select('cor', ['Azul', 'Verde', { label: 'Vermelho', value: 'red', emoji: '🔴' }], { placeholder: 'Escolha até duas cores', max: 2 })
  ]
}))

// 'pedir:*' cuida de todo botão que começa com pedir: e o resto vem em i.param.
bot.button('pedir:*', (i) => i.update({ content: `Saindo uma ${i.param}!`, components: [] }))
bot.button('nada', (i) => i.deferUpdate())
bot.select('cor', (i) => i.reply({ content: `Você escolheu ${i.values.join(' e ')}`, ephemeral: true }))

bot.start()
```

- Até 5 linhas por mensagem. Cada linha tem **até 5 botões ou uma lista** de até 25 opções.
- Cada botão e lista precisa de um `custom_id` diferente na mensagem, com até 100 letras. É a forma de guardar o que o clique quer dizer: `voto:3`, `cargo:ID`.
- Estilos: `blue`, `gray`, `green` e `red`. Botão de link abre o endereço e não avisa o bot.
- **Todo clique precisa de resposta**, nem que seja `i.deferUpdate()`. Sem ela, a pessoa vê "O bot não respondeu".
- Os botões valem para sempre, até depois de o bot reiniciar. A exceção é a resposta `ephemeral`: ela some 15 minutos depois do último uso ou quando a Salinha reinicia. Guarde num arquivo o que eles precisam lembrar.

Sem os atalhos do SDK, o formato é o do Discord:

```json
[
  { "type": 1, "components": [
    { "type": 2, "style": 1, "label": "Pizza", "custom_id": "pedir:pizza" },
    { "type": 2, "style": 5, "label": "Cardápio", "url": "https://exemplo.com" }
  ] },
  { "type": 1, "components": [
    { "type": 3, "custom_id": "cor", "placeholder": "Escolha", "min_values": 1, "max_values": 2,
      "options": [{ "label": "Azul", "value": "azul" }, { "label": "Verde", "value": "verde" }] }
  ] }
]
```

`style`: 1 azul, 2 cinza, 3 verde, 4 vermelho, 5 link.

## Modal

Uma janela com até 5 campos de texto. Abre a partir de um comando ou de um botão, e precisa ser a **primeira** resposta (não vale depois de `defer`).

```js
bot.command('sugestao', 'Manda uma ideia', (i) => i.modal({
  custom_id: 'sugestao',
  title: 'Sua ideia',
  fields: [
    { id: 'titulo', label: 'Resumo', style: 'short', required: true, max_length: 80 },
    { id: 'texto', label: 'Conte mais', style: 'long', placeholder: 'O que mudaria?' }
  ]
}))

bot.modal('sugestao', (i) => i.reply(`**${i.values.titulo}**\n${i.values.texto}`))
```

`title` e `label` têm até 45 letras. Todos os campos vêm em `i.values`, vazios se a pessoa não escreveu.

## Sem o SDK

O pedido chega no evento `interaction.create`:

```json
{
  "id": "…", "token": "…", "type": "command", "bot_id": "…", "server_id": "…", "channel_id": "…",
  "user": { "id": "…", "username": "ana", "display_name": "Ana" },
  "member": { "nickname": null, "role_ids": [], "permissions": 257 },
  "command": { "name": "dado", "options": { "lados": 6 } },
  "message": null
}
```

Botão e lista vêm com `"type": "component"` e `"component": { "custom_id", "kind": "button" | "select", "values": [] }`. Modal, com `"type": "modal"` e `"modal": { "custom_id", "values": { "campo": "texto" } }`. No privado vem `conversation_id` no lugar de `server_id` e `channel_id`.

Responda em até 3 segundos, **sem** o token do bot: quem autoriza é o `token` do evento.

```http
POST /api/interactions/{id}/{token}/callback

{ "type": "reply", "data": { "content": "Deu 4!", "ephemeral": false } }
```

`type` é `reply`, `defer`, `update`, `defer_update` ou `modal`. Depois, por 15 minutos: `PATCH` e `DELETE` em `/api/interactions/{id}/{token}/messages/@original` e `POST` em `/api/interactions/{id}/{token}/messages`. Registre os comandos com `PUT /api/bots/@me/commands`, mandando a lista inteira.

| Código do erro | O que houve |
|---|---|
| `interaction_not_found` | Passou dos 3 segundos (ou dos 15 minutos), ou o id está errado |
| `already_answered` | Já respondeu: mande outra em `/messages` ou edite `@original` |
| `invalid_type` | `update` fora de botão e lista, ou modal dentro de modal |
| `invalid_message` | Algum campo está errado. `errors` diz qual e por quê, e dá para corrigir dentro do prazo |
| `missing_permission` | O bot não pode escrever naquele canal |
| `too_many_messages` | Mais de 20 mensagens na mesma interação |

## Receber por HTTP

Tem um site ou uma máquina na internet e não quer uma conexão aberta? Em **Avançado → Receber comandos por HTTP**, salve um endereço `https`. A Salinha passa a mandar os comandos, botões e modais para ele, no mesmo formato, e a resposta HTTP já é a resposta do bot. Os outros eventos continuam só pela conexão.

Cada pedido vem assinado com Ed25519: `X-Signature-Ed25519` (em hexadecimal) assina o texto de `X-Signature-Timestamp` seguido do corpo, sem mudar nenhum byte. Confira com a **chave pública** da mesma tela e responda 401 se não bater. Ao salvar, a Salinha manda dois testes: `{"type":"ping"}` com a assinatura certa, que espera `{"type":"pong"}`, e outro com a errada, que precisa ser recusado.

```js por-http.mjs
// Um bot sem conexão aberta: a Salinha chama o seu endereço a cada comando ou botão. É um servidor Node, para
// quem já tem uma máquina na internet. Em hospedagem de funções (Workers, Lambda...), leve signed() e answer().
//
// 1. Ponha este servidor num endereço https e diga a chave pública do bot (Configurações → Bots e API →
//    o seu bot → Avançado) em SALINHA_PUBLIC_KEY.
// 2. Na mesma tela, salve o endereço das interações. A Salinha manda dois testes na hora: o certo espera
//    {"type":"pong"}, e o de assinatura errada precisa receber 401.
// 3. Registre os comandos uma vez: PUT /api/bots/@me/commands, com o token do bot.
import { createServer } from 'node:http'

const { SALINHA_PUBLIC_KEY, PORT = '8787' } = process.env
const key = await crypto.subtle.importKey('raw', Buffer.from(SALINHA_PUBLIC_KEY, 'hex'), 'Ed25519', false, ['verify'])

/** Só a Salinha sabe assinar: sem esta conferência, qualquer um mandaria pedidos falsos ao seu bot. */
function signed(headers, body) {
  const signature = Buffer.from(String(headers['x-signature-ed25519'] ?? ''), 'hex')
  // Um pedido de mais de 5 minutos atrás pode ser um antigo, repetido por outra pessoa.
  if (Math.abs(Date.now() / 1000 - Number(headers['x-signature-timestamp'])) > 300) return false
  const text = Buffer.concat([Buffer.from(String(headers['x-signature-timestamp'] ?? '')), body])
  return crypto.subtle.verify('Ed25519', key, signature, text)
}

/** A resposta tem de sair em até 3 segundos. */
function answer(event) {
  if (event.type === 'ping') return { type: 'pong' }
  if (event.type === 'command') return { type: 'reply', data: { content: `Oi, ${event.user.display_name}!` } }
  return { type: 'defer_update' }
}

const LIMIT = 1024 * 1024

/** O corpo cru: a assinatura vale para estes bytes, não para o JSON refeito. */
async function read(request) {
  const parts = []
  let size = 0
  for await (const part of request) {
    size += part.length
    if (size > LIMIT) throw new Error('corpo grande demais')
    parts.push(part)
  }
  return Buffer.concat(parts)
}

createServer(async (request, response) => {
  try {
    const body = await read(request)
    if (!(await signed(request.headers, body))) return response.writeHead(401).end()
    response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer(JSON.parse(body))))
  } catch {
    // Conexão cortada no meio, corpo grande demais ou que não é JSON: não é a Salinha.
    response.writeHead(400).end()
  }
}).listen(Number(PORT), () => console.log(`Ouvindo na porta ${PORT}`))
```

Se o endereço falhar 20 vezes seguidas, por pelo menos 10 minutos, ele é desligado e o motivo aparece na ficha do bot. Salvar de novo religa.
