# Bots com código

Um bot é uma conta com o selo BOT, controlada por um programa seu. Ele recebe eventos por uma conexão aberta e age pela API. O SDK [salinha.js](https://salinha.bhrx.com.br/dev/salinha.js) cuida da conexão, da ordem dos envios e dos limites.

## Criar e adicionar ao servidor

1. Em **Configurações → Bots e API**, toque em **Criar bot** e dê um nome.
2. Copie o **token** (começa com `sb_`). Ele aparece uma vez só. Perdeu? Gere outro na aba **Avançado**; o antigo para na hora.
3. Em **Começar**, escolha o servidor. Você precisa da permissão **Gerenciar servidor**, e o bot nunca recebe uma permissão que você não tem.

Para outras pessoas adicionarem, ligue **Bot público** na aba **Acesso** e mande o link que aparece ali.

> **O bot é seu, e o token é a senha dele.** Guarde no arquivo `.env`, nunca no código, no GitHub ou numa conversa.

## O que o bot recebe

Por padrão ele recebe os comandos, os cliques nos botões dele, as mensagens que o mencionam ou respondem a ele e o que escrevem no privado dele. Para receber **todas as mensagens** dos canais que enxerga (moderação, por exemplo), são dois passos:

1. O dono do bot liga **Ler todas as mensagens** na aba **Acesso**.
2. Quem adiciona o bot aceita **Deixar ler as mensagens** naquele servidor. Quem já tinha o bot aceita em **Configurações do servidor → Bots**.

Sem os dois, ler o canal pela API responde 403 `reads_messages_off`. O bot nunca recebe o que não veria no app, nem as próprias mensagens.

## Eventos

```js
bot.on('member.join', (e) => bot.send('ID-DO-CANAL', `Boas-vindas, @${e.user.username}!`))

bot.on('message.create', (e) => {
  if (e.user.is_bot) return
  if (e.message.content.includes('bom dia')) return e.reply('Bom dia!')
})
```

| Evento | Quando | O que vem em `e` |
|---|---|---|
| `ready` | Conectou | `bot`, `servers` |
| `message.create`, `message.update` | Mensagem nova ou editada | `message`, `user`, `channel_id` ou `conversation_id`, `server_id`, `reply()` |
| `message.delete` | Mensagem apagada (em canal, só se o bot lê as mensagens) | `message_id` |
| `reaction.add`, `reaction.remove` | Reação posta ou tirada | `message_id`, `user_id`, `emoji` |
| `member.join`, `member.update` | Entrou, ou mudou de apelido ou cargo | `member`, `user`, `server_id` |
| `member.leave` | Saiu do servidor | `user_id`, `server_id` |
| `channel.create`, `channel.update`, `channel.delete` | Canal | `channel` ou `channel_id` |
| `role.create`, `role.update`, `role.delete` | Cargo | `role` ou `role_id` |
| `server.join`, `server.update`, `server.leave` | O bot entrou, o servidor mudou, o bot saiu | `server` ou `server_id` |
| `interaction.create` | Comando, botão, lista ou modal | veja [Comandos e botões](https://salinha.bhrx.com.br/dev/comandos/) |

No SDK, `e.user` é quem fez aquilo. Em `reaction.*` e `member.leave` ele traz só o `id`.

> **Evite laços:** ignore mensagens de bots (`if (e.user.is_bot) return`), senão dois bots podem conversar para sempre.

## Mandar mensagens

```js
await bot.send(canalId, 'Oi!')

const m = await bot.send(canalId, {
  content: 'Resultado do jogo',
  embeds: [{ title: 'Time A 2 x 1 Time B', description: 'Gol aos 45.', color: '#2da44e' }]
})
await bot.edit(m, 'Corrigindo: foi 2 a 2')
await bot.react(m, '⚽')
await bot.delete(m)

await bot.dm(pessoaId, 'Oi, no privado!')

const foto = await bot.upload(canalId, 'placar.png', dadosDaImagem)
await bot.send(canalId, { content: 'O placar', attachment_ids: [foto.id] })
```

O primeiro argumento de `send` é o id de um canal, um evento ou uma mensagem: `bot.send(e, 'oi')` manda no mesmo lugar do evento. `edit`, `react` e `delete` recebem a mensagem inteira, não só o id.

- **Mencionar:** escreva `@nome_de_usuario` no `content` (é o `username`, não o nome que aparece). Dentro de um cartão a menção não avisa ninguém. `@all` e cargos só avisam com `allowed_mentions: { parse: ['users', 'roles', 'everyone'] }` e com a permissão **Mencionar @all, @here e cargos**.
- **Formatação:** `**negrito**`, `*itálico*`, `~~riscado~~`, `||spoiler||`, `` `código` ``, blocos com três crases, listas, `> citação` e títulos com `#`. Bots e webhooks também usam `[texto](https://endereço)`.
- **Data no fuso certo:** num cartão, `<t:1766512800:F>` vira `23/12/2025 15:00`, no horário de Brasília. No `content` de um bot, escreva a data você mesmo.

### Cartões (embeds)

O formato é o do Discord. Até 10 por mensagem e 6.000 letras somadas.

```json
{
  "title": "Até 256 letras",
  "description": "Até 4.096 letras",
  "url": "https://exemplo.com",
  "color": "#5865f2",
  "timestamp": "2026-12-24T18:30:00Z",
  "author": { "name": "Quem", "url": "https://exemplo.com", "icon_url": "https://exemplo.com/a.png" },
  "thumbnail": { "url": "https://exemplo.com/pequena.png" },
  "image": { "url": "https://exemplo.com/grande.png" },
  "fields": [{ "name": "Campo", "value": "Valor", "inline": true }],
  "footer": { "text": "Rodapé" }
}
```

Precisa ter ao menos um destes: `title`, `description`, `fields`, `author`, `footer`, `image` ou `thumbnail`. As imagens são copiadas pela Salinha: quem lê não acessa o site de fora.

## O SDK inteiro

| Chamada | Faz |
|---|---|
| `new Bot({ token, url })` | Prepara o bot. `url` é o endereço da Salinha; sem ele, vale o oficial |
| `bot.command(nome, descrição, opções?, função)` | Cria um comando com barra |
| `bot.button(id, função)`, `bot.select(id, função)`, `bot.modal(id, função)` | Cuida de um botão, de uma lista ou de um modal. O id pode terminar em `*` |
| `bot.on(evento, função)` | Ouve um evento |
| `bot.start()`, `bot.stop()` | Liga (e reconecta sozinho) e desliga |
| `bot.send(lugar, mensagem)`, `bot.dm(pessoaId, mensagem)` | Manda. Devolve a mensagem |
| `bot.edit(msg, mudança)`, `bot.delete(msg)`, `bot.react(msg, emoji)`, `bot.unreact(msg, emoji)` | Mexe numa mensagem |
| `bot.upload(lugar, nome, dados)` | Envia um arquivo de até 100 MB (acima de 25 MB, no máximo 20 por dia) |
| `bot.addRole(servidorId, pessoaId, cargoId)`, `bot.removeRole(...)` | Dá ou tira um cargo |
| `bot.member(servidorId, pessoaId)` | A pessoa no servidor: `username`, `display_name`, `nickname`, `role_ids`, `is_bot`. `null` se ela não está lá |
| `bot.api(método, caminho, corpo?)` | Qualquer rota da [referência](https://salinha.bhrx.com.br/dev/api/): `bot.api('GET', '/servers/ID/channels')` |
| `bot.me`, `bot.servers` | A ficha do bot e os servidores, depois de conectar |

Também saem do arquivo: `button`, `link`, `row` e `select` (montam os botões), `PERMISSIONS`, `hasPermission` e `SalinhaError`. Com TypeScript, ou para o editor completar sozinho, baixe também o [salinha.d.ts](https://salinha.bhrx.com.br/dev/salinha.d.ts).

**Erros:** a API recusou? A chamada lança um `SalinhaError` com `message` (quase sempre em português), `code`, `status` e `errors` (campo a campo). No 429 o SDK espera e tenta de novo sozinho; se a espera passar de 30 segundos, ele lança o erro com `retryAfter`. Um erro dentro de um comando ou evento não derruba o bot: vai para o terminal, e quem usou o comando lê "Algo deu errado. Tente de novo.". Use `await` ou `return` nas chamadas, para uma esperar a outra.

**Dados:** o SDK não guarda nada. Se o bot precisa lembrar de algo depois de reiniciar, grave num arquivo, como fazem os [exemplos](https://salinha.bhrx.com.br/dev/exemplos/).

## Permissões

O bot só faz o que o cargo dele deixa. Você marca as permissões na aba **Acesso**, em **O que ele pede**, antes de adicionar o bot; depois, em **Configurações do servidor → Bots**. Ver canais, Enviar mensagens, Enviar arquivos, Adicionar reações, Ver histórico e Usar emojis de outros servidores já vêm marcadas.

O cargo nasce junto com o bot, **no fim da lista**: para dar um cargo a alguém ou moderar pessoas, arraste o cargo do bot para cima em **Configurações do servidor → Cargos**. Canal privado, só com acesso dado ao cargo do bot.

| No app | Na API | Número |
|---|---|---|
| Administrador | `ADMINISTRATOR` | 128 |
| Ver canais | `VIEW_CHANNEL` | 1 |
| Gerenciar canais | `MANAGE_CHANNELS` | 2 |
| Gerenciar cargos | `MANAGE_ROLES` | 4 |
| Gerenciar servidor | `MANAGE_SERVER` | 8 |
| Ver registro de auditoria | `VIEW_AUDIT_LOG` | 16384 |
| Criar convite | `CREATE_INVITE` | 16 |
| Gerenciar expressões | `MANAGE_EXPRESSIONS` | 8388608 |
| Adicionar sons | `ADD_SOUNDS` | 268435456 |
| Adicionar figurinhas | `ADD_STICKERS` | 536870912 |
| Adicionar emojis | `ADD_EMOJIS` | 32768 |
| Expulsar membros | `KICK_MEMBERS` | 32 |
| Banir membros | `BAN_MEMBERS` | 64 |
| Alterar apelido | `CHANGE_NICKNAME` | 67108864 |
| Gerenciar apelidos | `MANAGE_NICKNAMES` | 134217728 |
| Iniciar castigo | `START_CASTIGO` | 8589934592 |
| Enviar mensagens | `SEND_MESSAGES` | 256 |
| Enviar arquivos | `ATTACH_FILES` | 512 |
| Adicionar reações | `ADD_REACTIONS` | 1024 |
| Usar emojis e figurinhas de outros servidores | `USE_EXTERNAL_EMOJIS` | 2147483648 |
| Mencionar @all, @here e cargos | `MENTION_EVERYONE` | 2048 |
| Enviar mensagens TTS | `SEND_TTS_MESSAGES` | 1073741824 |
| Gerenciar mensagens | `MANAGE_MESSAGES` | 4096 |
| Ver histórico | `READ_MESSAGE_HISTORY` | 8192 |
| Conectar | `CONNECT` | 65536 |
| Falar | `SPEAK` | 131072 |
| Transmitir | `STREAM` | 262144 |
| Usar mesa de áudio | `USE_SOUNDBOARD` | 4194304 |
| Silenciar membros | `MUTE_MEMBERS` | 524288 |
| Ensurdecer membros | `DEAFEN_MEMBERS` | 1048576 |
| Mover membros | `MOVE_MEMBERS` | 2097152 |
| Desconectar membros | `DISCONNECT_MEMBERS` | 16777216 |
| Convidar visitantes | `INVITE_GUESTS` | 33554432 |
| Trancar sala de voz | `LOCK_VOICE_CHANNEL` | 4294967296 |

Para juntar permissões pela API, some os números: ver canais e enviar mensagens é 1 + 256 = 257.

## Deixar ligado

O bot fica no ar enquanto o programa roda. Para não depender do seu computador ligado, use uma máquina que fica sempre ligada (um computador velho, um Raspberry Pi, um servidor alugado) e um gerenciador que reinicia o programa se ele cair. No Linux, com systemd:

```ini /etc/systemd/system/meu-bot.service
[Unit]
After=network-online.target

[Service]
User=eu
WorkingDirectory=/home/eu/meu-bot
ExecStart=/usr/bin/node --env-file=.env bot.mjs
Restart=always

[Install]
WantedBy=multi-user.target
```

Depois: `sudo systemctl enable --now meu-bot`. Se o bot cabe em regras, prefira o [bot sem código](https://salinha.bhrx.com.br/dev/sem-codigo/): quem o mantém ligado é a Salinha.

## Em outra linguagem, sem o SDK

O protocolo é pequeno, e o [exemplo em Python](https://salinha.bhrx.com.br/dev/exemplos/#o-mesmo-em-python) o implementa inteiro.

1. `GET /api/bots/@me/gateway`, com o cabeçalho `Authorization: Bot SEU_TOKEN`, devolve `{ url, ticket, expires_in }`. O ticket vale uma vez, por 30 segundos.
2. Abra um WebSocket em `url + "?ticket=" + ticket`. O primeiro quadro é `{"type":"ready","data":{bot,servers}}`.
3. Os eventos chegam como `{"type":"message.create","data":{…},"seq":1}`. `seq` conta a partir de 1 a cada conexão; um buraco nele quer dizer evento perdido, que não volta.
4. A cada 30 segundos chega `{"type":"ping"}`. Responda `{"type":"pong"}`. Após 75 segundos sem resposta, a conexão fecha.
5. Caiu? Peça outro ticket e conecte de novo, esperando cada vez mais entre as tentativas. São até 10 conexões por minuto e 2 ao mesmo tempo.

| Código de fechamento | Quer dizer | O que fazer |
|---|---|---|
| 4001 | O token não vale mais | Parar. Precisa de um token novo |
| 4002 | O bot já tem 2 conexões | Fechar a outra ou esperar |
| 4003 | Não respondeu aos pings | Reconectar |
| 4004 | Mandou quadros demais | Mandar só ping e pong |
| 1012 | A Salinha está reiniciando | Reconectar logo |
| 1013 | Problema passageiro | Tentar de novo |
