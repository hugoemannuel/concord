# Referência da API

Tudo que um token pode chamar, gerado do código do servidor. Para programas: [openapi.json](https://salinha.bhrx.com.br/dev/openapi.json). Em texto: [api.md](https://salinha.bhrx.com.br/dev/api.md).

## Como chamar

O endereço é `https://app-salinha.bhrx.com.br` (num servidor próprio, o dele). Mande o token no cabeçalho e o corpo em JSON:

```sh
curl -H "Authorization: Bot $SALINHA_TOKEN" -H "Content-Type: application/json" -d '{"content":"Oi!"}' https://app-salinha.bhrx.com.br/api/channels/ID-DO-CANAL/messages
```

| Token | Começa com | Age como | Nasce em |
|---|---|---|---|
| De bot | `sb_` | o bot, com as permissões do cargo dele | ao criar o bot |
| Pessoal | `sp_` | você, só com os escopos marcados | **Configurações → Bots e API → Tokens pessoais** |
| De OAuth | `so_` | você, só com os escopos marcados | ao [ligar uma IA](https://salinha.bhrx.com.br/dev/mcp/) |

Os ids são UUIDs. As datas vêm em ISO 8601, em UTC. Rota do app que não está aqui responde 403 `route_not_allowed`.

**Escopos**, para token pessoal e de OAuth:

- `perfil.ler`: Ver o seu perfil
- `perfil.editar`: Mudar o seu perfil, o seu status e a sua foto
- `servidores.ler`: Ver os seus servidores, canais, cargos, membros e eventos
- `servidores.gerenciar`: Criar e administrar servidores, com as permissões que você tem
- `mensagens.ler`: Ler e buscar as mensagens que você vê
- `mensagens.enviar`: Mandar, editar e apagar mensagens por você
- `amigos.ler`: Ver os seus amigos e pedidos de amizade
- `amigos.gerenciar`: Mandar e responder pedidos de amizade, remover e bloquear pessoas
- `bots.gerenciar`: Criar e administrar os seus bots e plugins

## Erros

Quase todo erro é um JSON com `error`, um texto para gente (alguns ainda em inglês), e `code`, para o programa. Decida pelo status e pelo `code`; umas poucas rotas respondem sem corpo.

| Resposta | O que houve |
|---|---|
| 400 `invalid_message` | Campo errado na mensagem. `errors` traz `path` e `message` de cada um |
| 400 `rich_not_allowed` | `embeds` ou `components` sem ser bot nem webhook |
| 401 `token_invalid` | Token errado, trocado ou de conta suspensa |
| 403 `missing_scope` | O token não tem o escopo que veio em `scope` |
| 403 `missing_permission` | Falta uma permissão no servidor ou no canal |
| 403 `role_hierarchy` | O cargo ou a pessoa está acima do seu cargo |
| 403 `reads_messages_off` | O bot não tem a leitura de mensagens ligada neste servidor |
| 403 `route_not_allowed` | A rota não aceita este tipo de token |
| 429 `rate_limited` | Pedidos demais. Espere `retry_after` segundos |
| 429 `slowmode` | O canal está em modo lento |

**Limites**: 20 pedidos por segundo e 600 por minuto, por bot ou por pessoa (somando os tokens dela). Mensagens: 5 a cada 5 segundos em cada canal.

## Rotas

### Mensagens

- `POST /api/channels/{channelId}/attachments` (bot ou pessoa (mensagens.enviar)): Envia um arquivo para anexar a uma mensagem do canal. Mande o id em attachment_ids na mensagem.
  - formulário (multipart): `{ file: string /* Até 100 MB. Acima de 25 MB, no máximo 20 por dia, e imagem vira arquivo para baixar. Fotos e vídeos são guardados sem o local e os dados da câmera. */ }`
  - devolve 201: `Anexo`
- `GET /api/channels/{channelId}/messages` (bot ou pessoa (mensagens.ler)): Lista as mensagens de um canal. Da mais nova para a mais antiga. O bot precisa ter a leitura de mensagens ligada neste servidor.
  - busca: `{ limit?: integer /* Padrão 50. */, before?: string /* Só as anteriores a esta mensagem (id). */, after?: string /* Só as posteriores. */, around?: string /* Em volta desta mensagem. */ }`
  - devolve 200: `Mensagem[]`
- `POST /api/channels/{channelId}/messages` (bot ou pessoa (mensagens.enviar)): Manda uma mensagem num canal. Precisa de content, embeds, um anexo, uma figurinha ou um GIF. embeds e components só valem com token de bot (senão, rich_not_allowed). Com token de pessoa, um texto que é comando do app (/play) roda o comando e responde 202. Conta no limite de 5 mensagens a cada 5 segundos por canal.
  - corpo: `{ allowed_mentions?: MencoesPermitidas, attachment_ids?: string[] /* Ids de arquivos já enviados em /attachments. */, components?: NovaLinha[] /* até 5. Botões e listas; só de bot (webhook: só botão de link). */, content?: string /* até 4000 letras. O texto, com a formatação do chat. */, embeds?: NovoEmbed[] /* até 10. Cartões; só de bot e webhook. Até 6.000 letras somadas. */, gif_url?: string, mention_role_ids?: string[] /* Cargos que o texto menciona com @. */, reply_to_id?: string /* Responde a esta mensagem. */, sticker_id?: string /* Figurinha do servidor. */ }`
  - devolve 201: `Mensagem`
- `PATCH /api/channels/{channelId}/messages/{messageId}` (bot ou pessoa (mensagens.enviar)): Edita uma mensagem sua. Campo que não veio fica como está; lista vazia tira.
  - corpo: `{ allowed_mentions?: MencoesPermitidas, components?: NovaLinha[] /* até 5. Botões e listas; só de bot (webhook: só botão de link). */, content?: string /* até 4000 letras. O texto, com a formatação do chat. */, embeds?: NovoEmbed[] /* até 10. Cartões; só de bot e webhook. Até 6.000 letras somadas. */ }`
  - devolve 200: `Mensagem`
- `DELETE /api/channels/{channelId}/messages/{messageId}` (bot ou pessoa (mensagens.enviar)): Apaga uma mensagem. A de outra pessoa pede Gerenciar mensagens.
  - devolve 200: `{ message: string }`
- `POST /api/channels/{channelId}/messages/{messageId}/forward` (bot ou pessoa (mensagens.enviar, mensagens.ler)): Encaminha uma mensagem de canal. O bot precisa ter a leitura de mensagens ligada neste servidor. Conta no limite de 5 mensagens a cada 5 segundos por canal.
  - corpo: `{ channel_id?: string /* Destino: canal. */, comment?: string /* até 4000 letras. Vai depois, como outra mensagem. */, conversation_id?: string /* Destino: conversa. */ }`
  - devolve 201: `ForwardResult`
- `POST /api/channels/{channelId}/messages/{messageId}/poll/end` (bot ou pessoa (mensagens.enviar, mensagens.ler)): Encerra uma enquete sua no canal. O bot precisa ter a leitura de mensagens ligada neste servidor.
  - devolve 200: `Enquete`
- `PUT /api/channels/{channelId}/messages/{messageId}/poll/votes` (pessoa (mensagens.enviar, mensagens.ler)): Vota numa enquete do canal.
  - corpo: `{ answer_ids: integer[] /* Os answer_id escolhidos; vazia tira o voto. */ }`
  - devolve 200: `Enquete`
- `POST /api/channels/{channelId}/messages/{messageId}/reactions` (bot ou pessoa (mensagens.enviar)): Reage a uma mensagem.
  - corpo: `{ emoji: string /* Um emoji (👍) ou, do servidor, <:id_do_emoji>. */ }`
  - devolve 200: `{ ok: boolean }`
- `DELETE /api/channels/{channelId}/messages/{messageId}/reactions` (bot ou pessoa (mensagens.enviar)): Tira a sua reação.
  - busca: `{ emoji: string /* Um emoji (👍) ou, do servidor, <:id_do_emoji>. */ }`
  - devolve 200: `{ ok: boolean }`
- `POST /api/channels/{channelId}/messages/{messageId}/suppress-embeds` (bot ou pessoa (mensagens.enviar)): Tira as prévias de link de uma mensagem sua.
  - devolve 200: `Mensagem`
- `GET /api/channels/{channelId}/pins` (bot ou pessoa (mensagens.ler)): Lista as mensagens fixadas. O bot precisa ter a leitura de mensagens ligada neste servidor.
  - devolve 200: `PinnedMessage[]`
- `PUT /api/channels/{channelId}/pins/{messageId}` (bot ou pessoa (mensagens.enviar, mensagens.ler)): Fixa uma mensagem. Pede Gerenciar mensagens. O bot precisa ter a leitura de mensagens ligada neste servidor.
  - devolve 200: `PinnedMessage`
- `DELETE /api/channels/{channelId}/pins/{messageId}` (bot ou pessoa (mensagens.enviar)): Desafixa uma mensagem. Pede Gerenciar mensagens.
  - devolve 200: `{ message: string }`
- `POST /api/channels/{channelId}/polls` (bot ou pessoa (mensagens.enviar)): Cria uma enquete num canal. Conta no limite de 5 mensagens a cada 5 segundos por canal.
  - corpo: `{ allow_multiselect?: boolean /* Deixa votar em mais de uma. */, answers: { emoji?: string /* Só emoji comum. */, image_url?: string /* até 512 letras. https; emoji ou imagem, não os dois. */, text: string /* até 55 letras */ }[] /* até 10. De 2 a 10. */, duration_hours?: 1 | 4 | 8 | 24 | 72 | 168 | 336 /* Padrão 24. */, question: string /* até 300 letras */ }`
  - devolve 201: `Mensagem`
- `GET /api/forward/targets` (pessoa (mensagens.ler)): Lista os canais para onde dá para encaminhar.
  - devolve 200: `{ servers: ForwardTargetServer[] }`
- `GET /api/media/token` (bot ou pessoa (mensagens.ler)): Pega o token curto que abre os anexos. O arquivo abre em /api/media/{id do anexo}?token={token}.
  - devolve 200: `{ expires_at: string, token: string }`
- `GET /api/servers/{id}/messages/search` (bot ou pessoa (mensagens.ler)): Busca mensagens nos canais que você vê. O bot precisa ter a leitura de mensagens ligada neste servidor.
  - busca: `{ q?: string /* Palavras; "entre aspas" busca a frase. Pelo menos um filtro é obrigatório. */, from?: string /* @ ou id de quem escreveu. */, in?: string /* Nome ou id do canal. */, has?: "link" | "image" | "video" | "audio" | "file" | "poll", mentions?: string /* @ de quem foi mencionado. */, before?: string /* AAAA-MM-DD. */, after?: string /* AAAA-MM-DD. */, during?: string /* AAAA-MM-DD. */, pinned?: boolean, sort?: "newest" | "oldest" | "relevance", limit?: integer, offset?: integer }`
  - devolve 200: `SearchPage`

### Conversas diretas

- `GET /api/conversations` (bot ou pessoa (mensagens.ler)): Lista as conversas diretas e os grupos. Da mais recente para a mais antiga.
  - devolve 200: `Summary[]`
- `POST /api/conversations/group` (pessoa (mensagens.enviar)): Cria um grupo com amigos.
  - corpo: `{ user_ids: string[] /* Amigos seus. */ }`
  - devolve 201: `Conversation`
- `GET /api/conversations/with/{userId}` (bot ou pessoa (mensagens.enviar)): Abre (ou cria) a conversa direta com uma pessoa. É assim que se manda mensagem direta: pegue o id aqui e mande em /api/conversations/{id}/messages. Um bot só fala com quem divide um servidor com ele.
  - devolve 200: `Conversation`
- `GET /api/conversations/{id}` (bot ou pessoa (mensagens.ler)): Mostra uma conversa.
  - devolve 200: `Detail`
- `PUT /api/conversations/{id}` (pessoa (mensagens.enviar)): Muda o nome de um grupo.
  - corpo: `{ name: string }`
  - devolve 200: `Detail`
- `POST /api/conversations/{id}/attachments` (bot ou pessoa (mensagens.enviar)): Envia um arquivo para anexar a uma mensagem da conversa. Mande o id em attachment_ids na mensagem.
  - formulário (multipart): `{ file: string /* Até 100 MB. Acima de 25 MB, no máximo 20 por dia, e imagem vira arquivo para baixar. Fotos e vídeos são guardados sem o local e os dados da câmera. */ }`
  - devolve 201: `Anexo`
- `POST /api/conversations/{id}/icon` (pessoa (mensagens.enviar)): Troca a imagem de um grupo.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `Detail`
- `DELETE /api/conversations/{id}/icon` (pessoa (mensagens.enviar)): Tira a imagem de um grupo.
  - devolve 200: `Detail`
- `POST /api/conversations/{id}/members` (pessoa (mensagens.enviar)): Põe amigos num grupo.
  - corpo: `{ user_ids: string[] /* Amigos seus. */ }`
  - devolve 200: `Detail`
- `DELETE /api/conversations/{id}/members/{userId}` (pessoa (mensagens.enviar)): Tira alguém de um grupo ou sai dele (me). userId "me" sai do grupo.
  - devolve 200: `{ message: string }`
- `GET /api/conversations/{id}/messages` (bot ou pessoa (mensagens.ler)): Lista as mensagens de uma conversa. Da mais nova para a mais antiga.
  - busca: `{ limit?: integer /* Padrão 50. */, before?: string /* Só as anteriores a esta mensagem (id). */, after?: string /* Só as posteriores. */, around?: string /* Em volta desta mensagem. */ }`
  - devolve 200: `Mensagem[]`
- `POST /api/conversations/{id}/messages` (bot ou pessoa (mensagens.enviar)): Manda uma mensagem numa conversa. embeds e components só valem com token de bot. Conta no limite de 5 mensagens a cada 5 segundos por canal.
  - corpo: `{ allowed_mentions?: MencoesPermitidas, attachment_ids?: string[] /* Ids de arquivos já enviados em /attachments. */, components?: NovaLinha[] /* até 5. Botões e listas; só de bot (webhook: só botão de link). */, content?: string /* até 4000 letras. O texto, com a formatação do chat. */, embeds?: NovoEmbed[] /* até 10. Cartões; só de bot e webhook. Até 6.000 letras somadas. */, gif_url?: string, mention_role_ids?: string[] /* Cargos que o texto menciona com @. */, reply_to_id?: string /* Responde a esta mensagem. */, sticker_id?: string /* Figurinha do servidor. */ }`
  - devolve 201: `Mensagem`
- `GET /api/conversations/{id}/messages/search` (bot ou pessoa (mensagens.ler)): Busca mensagens numa conversa.
  - busca: `{ q?: string /* Palavras; "entre aspas" busca a frase. Pelo menos um filtro é obrigatório. */, from?: string /* @ ou id de quem escreveu. */, in?: string /* Nome ou id do canal. */, has?: "link" | "image" | "video" | "audio" | "file" | "poll", mentions?: string /* @ de quem foi mencionado. */, before?: string /* AAAA-MM-DD. */, after?: string /* AAAA-MM-DD. */, during?: string /* AAAA-MM-DD. */, pinned?: boolean, sort?: "newest" | "oldest" | "relevance", limit?: integer, offset?: integer }`
  - devolve 200: `SearchPage`
- `PATCH /api/conversations/{id}/messages/{messageId}` (bot ou pessoa (mensagens.enviar)): Edita uma mensagem sua na conversa. Campo que não veio fica como está; lista vazia tira.
  - corpo: `{ allowed_mentions?: MencoesPermitidas, components?: NovaLinha[] /* até 5. Botões e listas; só de bot (webhook: só botão de link). */, content?: string /* até 4000 letras. O texto, com a formatação do chat. */, embeds?: NovoEmbed[] /* até 10. Cartões; só de bot e webhook. Até 6.000 letras somadas. */ }`
  - devolve 200: `Mensagem`
- `DELETE /api/conversations/{id}/messages/{messageId}` (bot ou pessoa (mensagens.enviar)): Apaga uma mensagem sua na conversa.
  - devolve 200: `{ message: string }`
- `POST /api/conversations/{id}/messages/{messageId}/forward` (bot ou pessoa (mensagens.enviar, mensagens.ler)): Encaminha uma mensagem da conversa. Conta no limite de 5 mensagens a cada 5 segundos por canal.
  - corpo: `{ channel_id?: string /* Destino: canal. */, comment?: string /* até 4000 letras. Vai depois, como outra mensagem. */, conversation_id?: string /* Destino: conversa. */ }`
  - devolve 201: `ForwardResult`
- `POST /api/conversations/{id}/messages/{messageId}/poll/end` (bot ou pessoa (mensagens.enviar, mensagens.ler)): Encerra uma enquete sua na conversa.
  - devolve 200: `Enquete`
- `PUT /api/conversations/{id}/messages/{messageId}/poll/votes` (pessoa (mensagens.enviar, mensagens.ler)): Vota numa enquete da conversa.
  - corpo: `{ answer_ids: integer[] /* Os answer_id escolhidos; vazia tira o voto. */ }`
  - devolve 200: `Enquete`
- `POST /api/conversations/{id}/messages/{messageId}/reactions` (bot ou pessoa (mensagens.enviar)): Reage a uma mensagem da conversa.
  - corpo: `{ emoji: string /* Um emoji (👍) ou, do servidor, <:id_do_emoji>. */ }`
  - devolve 200: `{ ok: boolean }`
- `DELETE /api/conversations/{id}/messages/{messageId}/reactions` (bot ou pessoa (mensagens.enviar)): Tira a sua reação na conversa.
  - busca: `{ emoji: string /* Um emoji (👍) ou, do servidor, <:id_do_emoji>. */ }`
  - devolve 200: `{ ok: boolean }`
- `POST /api/conversations/{id}/messages/{messageId}/suppress-embeds` (bot ou pessoa (mensagens.enviar)): Tira as prévias de link de uma mensagem sua na conversa.
  - devolve 200: `Mensagem`
- `POST /api/conversations/{id}/polls` (bot ou pessoa (mensagens.enviar)): Cria uma enquete na conversa. Conta no limite de 5 mensagens a cada 5 segundos por canal.
  - corpo: `{ allow_multiselect?: boolean /* Deixa votar em mais de uma. */, answers: { emoji?: string /* Só emoji comum. */, image_url?: string /* até 512 letras. https; emoji ou imagem, não os dois. */, text: string /* até 55 letras */ }[] /* até 10. De 2 a 10. */, duration_hours?: 1 | 4 | 8 | 24 | 72 | 168 | 336 /* Padrão 24. */, question: string /* até 300 letras */ }`
  - devolve 201: `Mensagem`
- `POST /api/conversations/{id}/read` (pessoa (mensagens.ler)): Marca uma conversa como lida.
  - corpo: `{ message_id?: string /* Até esta; sem ela, tudo. */ }`
  - devolve 204

### Comandos e botões

- `POST /api/interactions/{id}/{token}/callback` (sem login): Responde a uma interação (em até 3 segundos). 
  - corpo: `{ data?: { allowed_mentions?: MencoesPermitidas, components?: NovaLinha[] /* até 5. Botões e listas; só de bot (webhook: só botão de link). */, content?: string /* até 4000 letras. O texto, com a formatação do chat. */, custom_id?: string /* até 100 letras. Do modal. */, embeds?: NovoEmbed[] /* até 10. Cartões; só de bot e webhook. Até 6.000 letras somadas. */, ephemeral?: boolean /* Só quem usou vê. */, fields?: CampoDeModal[] /* até 5. Do modal. */, title?: string /* até 45 letras. Do modal. */ }, type: "reply" | "defer" | "update" | "defer_update" | "modal" /* defer: a resposta vem depois, em até 15 minutos. update e defer_update: só botão e lista. */ }`
  - devolve 200: `{ message?: Mensagem | null }`
- `POST /api/interactions/{id}/{token}/messages` (sem login): Manda outra mensagem da mesma interação. Até 20 mensagens por interação.
  - corpo: `{ allowed_mentions?: MencoesPermitidas, components?: NovaLinha[] /* até 5. Botões e listas; só de bot (webhook: só botão de link). */, content?: string /* até 4000 letras. O texto, com a formatação do chat. */, embeds?: NovoEmbed[] /* até 10. Cartões; só de bot e webhook. Até 6.000 letras somadas. */, ephemeral?: boolean /* Só quem usou vê. */ }`
  - devolve 200: `Mensagem`
- `PATCH /api/interactions/{id}/{token}/messages/@original` (sem login): Edita a resposta (ou manda a que foi adiada). 
  - corpo: `{ allowed_mentions?: MencoesPermitidas, components?: NovaLinha[] /* até 5. Botões e listas; só de bot (webhook: só botão de link). */, content?: string /* até 4000 letras. O texto, com a formatação do chat. */, embeds?: NovoEmbed[] /* até 10. Cartões; só de bot e webhook. Até 6.000 letras somadas. */ }`
  - devolve 200: `Mensagem`
- `DELETE /api/interactions/{id}/{token}/messages/@original` (sem login): Apaga a resposta. 
  - devolve 204

### Bots

- `GET /api/bots` (pessoa (bots.gerenciar)): Lista os seus bots.
  - devolve 200: `Bot[]`
- `POST /api/bots` (pessoa (bots.gerenciar)): Cria um bot (o token fica para gerar no app). Até 10 bots por conta.
  - corpo: `{ description?: string /* até 400 letras */, name: string /* até 32 letras */, username?: string /* até 32 letras. O @; sem ele, sai do nome. */ }`
  - devolve 201: `{ bot: Bot }`
- `GET /api/bots/@me` (bot): Mostra a ficha do próprio bot.
  - devolve 200: `Bot`
- `PATCH /api/bots/@me` (bot): Muda nome, descrição, bio e cor do próprio bot.
  - corpo: `{ accent_color?: string /* #rrggbb. */, bio?: string /* até 190 letras */, description?: string /* até 400 letras. O que o bot faz. */, name?: string /* até 32 letras. Nome que aparece. */ }`
  - devolve 200: `Bot`
- `POST /api/bots/@me/avatar` (bot): Troca a foto do próprio bot.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `Bot`
- `DELETE /api/bots/@me/avatar` (bot): Tira a foto do próprio bot.
  - devolve 200: `Bot`
- `POST /api/bots/@me/banner` (bot): Troca o banner do próprio bot.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `Bot`
- `DELETE /api/bots/@me/banner` (bot): Tira o banner do próprio bot.
  - devolve 200: `Bot`
- `GET /api/bots/@me/commands` (bot): Lista os comandos com barra do bot.
  - devolve 200: `Comando[]`
- `PUT /api/bots/@me/commands` (bot): Troca a lista inteira de comandos com barra do bot. Troca a lista inteira; [] tira todos.
  - corpo: `NovoComando[]`
  - devolve 200: `Comando[]`
- `GET /api/bots/@me/gateway` (bot): Pega o endereço e o ticket do gateway de eventos. Conecte em url + "?ticket=" + ticket. O ticket vale uma vez, por 30 segundos. Até 10 por minuto.
  - devolve 200: `{ expires_in: integer, ticket: string, url: string }`
- `GET /api/bots/@me/servers` (bot): Lista os servidores onde o bot está.
  - devolve 200: `ServidorDoBot[]`
- `GET /api/bots/directory` (pessoa (servidores.ler)): Lista os bots da vitrine.
  - busca: `{ q?: string /* Parte do nome ou da descrição. */ }`
  - devolve 200: `BotPublico[]`
- `GET /api/bots/{botId}` (pessoa (servidores.ler)): Mostra um bot seu ou um bot público. O dono recebe a ficha completa (Bot).
  - devolve 200: `BotPublico`
- `PATCH /api/bots/{botId}` (pessoa (bots.gerenciar)): Muda um bot seu.
  - corpo: `{ accent_color?: string /* #rrggbb. */, bio?: string /* até 190 letras */, default_permissions?: integer /* Sugeridas a quem instala. */, description?: string /* até 400 letras. O que o bot faz. */, interactions_url?: string /* Endereço https que recebe as interações; "" tira. */, name?: string /* até 32 letras. Nome que aparece. */, reads_messages?: boolean /* Pede para ler as mensagens dos canais. */, visibility?: "private" | "public" }`
  - devolve 200: `Bot`
- `DELETE /api/bots/{botId}` (pessoa (bots.gerenciar)): Apaga um bot seu.
  - devolve 204
- `POST /api/bots/{botId}/avatar` (pessoa (bots.gerenciar)): Troca a foto de um bot seu.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `Bot`
- `DELETE /api/bots/{botId}/avatar` (pessoa (bots.gerenciar)): Tira a foto de um bot seu.
  - devolve 200: `Bot`
- `POST /api/bots/{botId}/banner` (pessoa (bots.gerenciar)): Troca o banner de um bot seu.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `Bot`
- `DELETE /api/bots/{botId}/banner` (pessoa (bots.gerenciar)): Tira o banner de um bot seu.
  - devolve 200: `Bot`
- `GET /api/bots/{botId}/commands` (pessoa (bots.gerenciar)): Lista os comandos com barra de um bot seu.
  - devolve 200: `Comando[]`
- `PUT /api/bots/{botId}/commands` (pessoa (bots.gerenciar)): Troca a lista inteira de comandos de um bot seu. Troca a lista inteira; [] tira todos.
  - corpo: `NovoComando[]`
  - devolve 200: `Comando[]`
- `POST /api/bots/{botId}/listing` (pessoa (bots.gerenciar)): Pede para um bot seu entrar na vitrine. O bot precisa ser público e ter descrição. O time da Salinha confere.
  - devolve 200: `Bot`
- `DELETE /api/bots/{botId}/listing` (pessoa (bots.gerenciar)): Tira um bot seu da vitrine.
  - devolve 200: `Bot`
- `GET /api/bots/{botId}/rules` (pessoa (bots.gerenciar)): Lista as regras de um bot sem código seu. status traz a última vez que a regra rodou e o motivo da última falha.
  - devolve 200: `{ rules: object[] }`
- `PUT /api/bots/{botId}/rules` (pessoa (bots.gerenciar)): Troca a lista inteira de regras de um bot seu. Troca a lista inteira. Mande o id das regras que continuam. Erro: invalid_rules, com errors.
  - corpo: `{ rules: object[] /* até 50. O formato está em https://salinha.bhrx.com.br/dev/regras.schema.json. */ }`
  - devolve 200: `{ rules: object[] }`
- `POST /api/bots/{botId}/rules/validate` (pessoa (bots.gerenciar)): Confere regras sem salvar e diz o que corrigir. Não salva nada.
  - corpo: `{ rules: object[] /* até 50. O formato está em https://salinha.bhrx.com.br/dev/regras.schema.json. */ }`
  - devolve 200: `ConferenciaDasRegras`
- `GET /api/bots/{botId}/servers` (pessoa (servidores.gerenciar)): Lista os servidores em que você pode pôr um bot. permissions é o máximo que você pode dar ao bot em cada servidor.
  - devolve 200: `Target[]`
- `GET /api/servers/{id}/bots` (pessoa (servidores.gerenciar)): Lista os bots de um servidor.
  - devolve 200: `Instalacao[]`
- `PUT /api/servers/{id}/bots/{botId}` (pessoa (servidores.gerenciar)): Põe um bot no servidor ou muda o que ele pode. Pede Gerenciar servidor. As permissões não passam das de quem instala. Até 25 bots por servidor.
  - corpo: `{ permissions: integer /* Soma dos bits de permissão. */, reads_messages?: boolean /* O aceite de quem instala para o bot ler as mensagens. Sem ele, o bot não lê neste servidor. Com token de API, pede também mensagens.ler. */ }`
  - devolve 200: `Instalacao`
- `DELETE /api/servers/{id}/bots/{botId}` (pessoa (servidores.gerenciar)): Tira um bot do servidor.
  - devolve 204

### Webhooks

- `GET /api/channels/{channelId}/webhooks` (pessoa (servidores.gerenciar)): Lista os webhooks do canal, com o endereço de cada um.
  - devolve 200: `Webhook[]`
- `POST /api/channels/{channelId}/webhooks` (pessoa (servidores.gerenciar)): Cria um webhook no canal. Só em canal de texto comum. Até 15 por canal. O endereço é a origem da API mais path.
  - corpo: `{ name?: string /* até 64 letras. Sem ele, "Webhook". */ }`
  - devolve 201: `Webhook`
- `GET /api/servers/{id}/webhooks` (pessoa (servidores.gerenciar)): Lista os webhooks do servidor, com o endereço de cada um.
  - devolve 200: `Webhook[]`
- `PATCH /api/webhooks/{id}` (pessoa (servidores.gerenciar)): Troca o nome ou o canal do webhook.
  - corpo: `{ channel_id?: string /* Outro canal do mesmo servidor. */, name?: string /* até 64 letras */ }`
  - devolve 200: `Webhook`
- `DELETE /api/webhooks/{id}` (pessoa (servidores.gerenciar)): Apaga o webhook.
  - devolve 200: `{ ok: boolean }`
- `POST /api/webhooks/{id}/avatar` (pessoa (servidores.gerenciar)): Troca a foto do webhook.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `Webhook`
- `DELETE /api/webhooks/{id}/avatar` (pessoa (servidores.gerenciar)): Tira a foto do webhook.
  - devolve 200: `Webhook`
- `POST /api/webhooks/{id}/token` (pessoa (servidores.gerenciar)): Gera um endereço novo para o webhook. O endereço antigo para na hora.
  - devolve 200: `Webhook`
- `GET /api/webhooks/{id}/{token}` (sem login): Mostra o nome e o canal do webhook. 
  - devolve 200: `{ avatar?: string | null, channel_id: string, id: string, name: string, server_id: string, type: integer }`
- `POST /api/webhooks/{id}/{token}` (sem login): Manda uma mensagem pelo webhook. Aceita também multipart/form-data, com payload_json e até 10 arquivos (25 MB cada, 30 MB somados). Com wait=true responde 200 com a mensagem. Limite: 5 a cada 2 segundos e 30 por minuto.
  - busca: `{ wait?: boolean /* true devolve 200 e a mensagem; sem ele, 204. */, thread_id?: string /* Tópico do canal. */ }`
  - corpo: `{ allowed_mentions?: MencoesPermitidas, avatar_url?: string /* Foto só desta mensagem. */, components?: NovaLinha[] /* até 5. Botões e listas; só de bot (webhook: só botão de link). */, content?: string /* até 4000 letras. O texto, com a formatação do chat. */, embeds?: NovoEmbed[] /* até 10. Cartões; só de bot e webhook. Até 6.000 letras somadas. */, username?: string /* até 80 letras. Nome só desta mensagem. */ }`
  - devolve 204
- `POST /api/webhooks/{id}/{token}/github` (sem login): Recebe um evento do GitHub e o publica como cartão. 
  - corpo: `object`
  - devolve 204
- `PATCH /api/webhooks/{id}/{token}/messages/{messageId}` (sem login): Edita uma mensagem do webhook. 
  - busca: `{ thread_id?: string /* Tópico do canal. */ }`
  - corpo: `{ allowed_mentions?: MencoesPermitidas, components?: NovaLinha[] /* até 5. Botões e listas; só de bot (webhook: só botão de link). */, content?: string /* até 4000 letras. O texto, com a formatação do chat. */, embeds?: NovoEmbed[] /* até 10. Cartões; só de bot e webhook. Até 6.000 letras somadas. */ }`
  - devolve 200: `Mensagem`
- `DELETE /api/webhooks/{id}/{token}/messages/{messageId}` (sem login): Apaga uma mensagem do webhook. 
  - busca: `{ thread_id?: string /* Tópico do canal. */ }`
  - devolve 204

### Plugins

- `GET /api/plugins` (pessoa (servidores.ler)): Lista os plugins da vitrine.
  - busca: `{ hosted?: "1" /* 1 inclui os plugins com a página na Salinha; sem ele, vêm só os de panel_url. */ }`
  - devolve 200: `Plugin[]`
- `POST /api/plugins` (pessoa (bots.gerenciar)): Cria um plugin. Com source hosted, html é obrigatório e o plugin nasce como rascunho, que você já pode instalar. Com url, panel_url é obrigatório, permissions é ignorado e o plugin vai direto para a revisão do time da Salinha. Até 10 por conta.
  - corpo: `{ description: string /* até 120 letras */, html?: string /* A página inteira, até 512 KB. */, icon?: "quebra-cabeca" | "bola" | "enquete" | "relogio" | "dado" | "estrela" | "musica" | "jogo" | "calendario" | "grafico" /* Padrão quebra-cabeca. */, name: string /* até 40 letras */, panel_url?: string /* até 2048 letras. Endereço https; só com source url. */, permissions?: ("contexto" | "mensagens.ler" | "mensagens.enviar" | "armazenamento" | "avisos" | "internet")[] /* O que o plugin pede a quem o liga. */, source?: "hosted" | "url" /* hosted: a página fica na Salinha (html). url: fica no seu endereço (panel_url). Sem ele, url. */ }`
  - devolve 201: `Plugin`
- `GET /api/plugins/mine` (pessoa (bots.gerenciar)): Lista os seus plugins. Todos, em qualquer estado.
  - devolve 200: `Plugin[]`
- `GET /api/plugins/{pluginId}` (pessoa (servidores.ler)): Mostra um plugin. Abre os seus, os da vitrine e os que têm o link ligado.
  - devolve 200: `Plugin`
- `PATCH /api/plugins/{pluginId}` (pessoa (bots.gerenciar)): Liga ou desliga o link de um plugin seu. Só em plugin hosted.
  - corpo: `{ link_enabled: boolean /* Quem tem o link pode instalar. */ }`
  - devolve 200: `Plugin`
- `DELETE /api/plugins/{pluginId}` (pessoa (bots.gerenciar)): Apaga um plugin seu. Sai de todos os servidores, e não tem volta.
  - devolve 204
- `POST /api/plugins/{pluginId}/listing` (pessoa (bots.gerenciar)): Pede para um plugin seu entrar na vitrine. Só em plugin hosted. Vai a última versão publicada; o time da Salinha confere.
  - devolve 200: `Plugin`
- `DELETE /api/plugins/{pluginId}/listing` (pessoa (bots.gerenciar)): Desiste do pedido de vitrine. O que já está na vitrine continua nela.
  - devolve 200: `Plugin`
- `GET /api/plugins/{pluginId}/versions` (pessoa (bots.gerenciar)): Lista as versões de um plugin seu. Da mais nova para a mais antiga, sem o html. Ficam guardadas as 10 últimas, a que está no ar e a que está em revisão.
  - devolve 200: `Version[]`
- `POST /api/plugins/{pluginId}/versions` (pessoa (bots.gerenciar)): Publica uma versão de um plugin seu. Só em plugin hosted. Mande a ficha inteira: sem icon volta o padrão, e sem permissions o plugin não pede nenhuma. A versão vale na hora, menos em plugin da vitrine: nele, peça a vitrine de novo para o time conferir.
  - corpo: `{ description: string /* até 120 letras */, html: string /* A página inteira, até 512 KB. */, icon?: "quebra-cabeca" | "bola" | "enquete" | "relogio" | "dado" | "estrela" | "musica" | "jogo" | "calendario" | "grafico" /* Padrão quebra-cabeca. */, name: string /* até 40 letras */, permissions?: ("contexto" | "mensagens.ler" | "mensagens.enviar" | "armazenamento" | "avisos" | "internet")[] /* O que o plugin pede a quem o liga. */ }`
  - devolve 201: `Plugin`
- `GET /api/plugins/{pluginId}/versions/{version}` (pessoa (bots.gerenciar)): Mostra o código de uma versão de um plugin seu. version é o número da versão.
  - devolve 200: `Version`
- `GET /api/servers/{id}/plugins` (pessoa (servidores.ler)): Lista os plugins de um servidor. enabled e granted são a sua escolha: se você ligou o plugin e o que aceitou.
  - busca: `{ hosted?: "1" /* 1 inclui os plugins com a página na Salinha; sem ele, vêm só os de panel_url. */ }`
  - devolve 200: `ServerPlugin[]`
- `PUT /api/servers/{id}/plugins/{pluginId}` (pessoa (servidores.gerenciar)): Instala um plugin num servidor. Pede Gerenciar servidor. Vale para os seus plugins, os da vitrine e os que têm o link ligado. Cada membro ainda precisa ligar o plugin para si, no app.
  - devolve 204
- `DELETE /api/servers/{id}/plugins/{pluginId}` (pessoa (servidores.gerenciar)): Tira um plugin de um servidor. Pede Gerenciar servidor. Apaga também o que o plugin guardou no servidor.
  - devolve 204

### Servidores

- `GET /api/servers` (bot ou pessoa (servidores.ler)): Lista os seus servidores.
  - devolve 200: `Servidor[]`
- `POST /api/servers` (pessoa (servidores.gerenciar)): Cria um servidor. Já nasce com os canais geral, avisos e musica. O ícone vai depois, em /icon.
  - corpo: `{ name: string /* até 100 letras */ }`
  - devolve 201: `Servidor`
- `GET /api/servers/{id}` (bot ou pessoa (servidores.ler)): Mostra um servidor, com membros e cargos.
  - devolve 200: `{ members: Membro[], roles: Cargo[], server: Servidor }`
- `PUT /api/servers/{id}` (bot ou pessoa (servidores.gerenciar)): Muda o nome de um servidor. Pede Gerenciar servidor.
  - corpo: `{ name: string /* até 100 letras */ }`
  - devolve 200: `Servidor`
- `GET /api/servers/{id}/audit-log` (bot ou pessoa (servidores.gerenciar)): Mostra o registro de auditoria. Pede Ver registro de auditoria. Do mais novo para o mais antigo.
  - busca: `{ actor_id?: string /* Só o que esta pessoa fez. */, action?: "server.update" | "bot.add" | "bot.remove" | "invite.create" | "invite.reset" | "invite.name" | "invite.link.create" | "invite.link.delete" | "guest_invite.create" | "guest_invite.delete" | "guest.remove" | "channel.create" | "channel.update" | "channel.delete" | "channel.reorder" | "channel.overwrite.update" | "channel.overwrite.delete" | "channel.sync" | "category.create" | "category.update" | "category.delete" | "role.create" | "role.update" | "role.delete" | "role.reorder" | "member.role.add" | "member.role.remove" | "member.join" | "member.leave" | "member.kick" | "member.ban" | "member.unban" | "member.nickname" | "join_request.approve" | "join_request.decline" | "voice.mute" | "voice.deafen" | "voice.move" | "voice.disconnect" | "voice.castigo" | "voice.castigo.lift" | "message.delete" | "message.pin" | "message.unpin" | "message.purge" | "emoji.create" | "emoji.update" | "emoji.delete" | "sticker.create" | "sticker.update" | "sticker.delete" | "sound.create" | "sound.update" | "sound.delete" | "event.create" | "event.update" | "event.delete" | "event.access" | "boasvindas.update" | "webhook.create" | "webhook.update" | "webhook.token" | "webhook.delete" | "report.resolve" | "report.dismiss" /* Só esta ação. */, before?: integer /* O next_before da página anterior. */, limit?: integer /* Padrão 50. */ }`
  - devolve 200: `PaginaDaAuditoria`
- `GET /api/servers/{id}/boas-vindas/config` (bot ou pessoa (servidores.gerenciar)): Mostra as regras e as perguntas de entrada. Pede Gerenciar servidor. role_problems: os cargos que as respostas deixaram de dar (power: o cargo ganhou permissão demais; hierarchy: quem o escolheu não pode mais dá-lo).
  - devolve 200: `AdminView`
- `PUT /api/servers/{id}/boas-vindas/config` (bot ou pessoa (servidores.gerenciar)): Muda as regras e as perguntas de entrada. Pede Gerenciar servidor. Troca tudo: campo que não veio fica vazio ou desligado. Pôr um cargo novo numa resposta pede também Gerenciar cargos e um cargo acima dele.
  - corpo: `{ ask_again?: boolean /* Quem já aceitou as regras precisa aceitar de novo. */, channel_ids?: string[] /* até 5. Canais sugeridos. */, enabled?: boolean /* Ligar pede uma mensagem, uma regra ou uma pergunta. */, message?: string /* até 1000 letras */, questions?: { id?: string /* Mande o que veio no GET para manter as respostas já dadas; sem ele, a pergunta é nova. */, multiple?: boolean /* Deixa escolher mais de uma. */, options: { id?: string /* Como o id da pergunta. */, role_ids?: string[] /* até 5. Cargos que a resposta dá. Não vale cargo com permissão de moderação ou administração. */, text: string /* até 80 letras */ }[] /* até 10. Pelo menos uma. */, required?: boolean, text: string /* até 150 letras */ }[] /* até 5 */, rules?: string[] /* até 16. Quem entra só participa depois de aceitar. */ }`
  - devolve 200: `AdminView`
- `GET /api/servers/{id}/card` (bot ou pessoa (servidores.ler)): Mostra o cartão do servidor. Cartão privado que você não pode ver volta só com locked true.
  - busca: `{ invite?: string /* Código de convite do servidor, para ver um cartão privado sem ser membro. */ }`
  - devolve 200: `Card`
- `POST /api/servers/{id}/icon` (bot ou pessoa (servidores.gerenciar)): Troca o ícone do servidor. Pede Gerenciar servidor.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `Servidor`
- `DELETE /api/servers/{id}/icon` (bot ou pessoa (servidores.gerenciar)): Tira o ícone do servidor. Pede Gerenciar servidor.
  - devolve 200: `Servidor`
- `POST /api/servers/{id}/leave` (bot ou pessoa (servidores.gerenciar)): Sai do servidor. O dono não pode sair.
  - devolve 200: `{ message: string }`
- `PUT /api/servers/{id}/primary-channel` (bot ou pessoa (servidores.gerenciar)): Escolhe o canal principal do servidor. Pede Gerenciar servidor. É onde saem os avisos do servidor, como os aniversários.
  - corpo: `{ channel_id: string /* Canal de texto deste servidor. */ }`
  - devolve 200: `Servidor`
- `PUT /api/servers/{id}/profile` (bot ou pessoa (servidores.gerenciar)): Muda a descrição e o visual do cartão do servidor. Pede Gerenciar servidor. Campo que não veio fica como está; o que veio é trocado inteiro (listas e objetos também).
  - corpo: `{ banner?: { angle?: integer /* de 0 até 359. Ângulo do degradê, em graus. */, colors?: string[] /* até 4. Cores #rrggbb; mais de uma vira degradê. */, image?: string /* A url devolvida por /profile/image; "" tira. */, preset?: "" | "noite" | "rosa" | "vermelho" | "laranja" | "amarelo" | "roxo" | "azul" | "turquesa" | "verde" | "cinza" /* Degradê pronto; "" é o padrão. */ } /* A imagem vale mais que as cores, e as cores mais que o preset. */, description?: string /* até 300 letras */, games?: { app_id?: integer /* Número do jogo na Steam. */, icon_hash?: string /* Ícone do jogo na Steam. */, name: string /* até 64 letras */ }[] /* até 8 */, private?: boolean /* true: só quem é membro ou foi convidado vê o cartão. */, strip?: { image?: string /* A url devolvida por /profile/image; "" tira. */, preset?: "" | "noite" | "rosa" | "vermelho" | "laranja" | "amarelo" | "roxo" | "azul" | "turquesa" | "verde" | "cinza" /* Degradê pronto; "" é o padrão. */ } /* A faixa no alto da lista de canais. Não aceita imagem animada. */, tag?: { badge?: "folha" | "espada" | "coracao" | "chama" | "gota" | "caveira" | "lua" | "raio" | "cristal" | "cogumelo" | "estrela" | "coroa" | "escudo" | "fantasma" | "pata" | "planeta" | "foguete" | "dado" | "nota" | "controle" /* Obrigatório com nome. */, color?: string /* #rrggbb. Obrigatório com nome. */, name: string /* até 4 letras. Letras e números, sem acento; "" tira a tag. */ } /* A tag que os membros usam ao lado do nome. */, theme?: { custom?: { angle?: integer /* de 0 até 359. Ângulo do degradê, em graus. */, blur?: integer /* de 0 até 20. Desfoque da imagem, em px. */, border?: string /* Cor da borda, #rrggbb. */, colors?: string[] /* até 4. Cor do fundo, #rrggbb; mais de uma vira degradê. */, position?: "top-left" | "top" | "top-right" | "left" | "right" | "bottom-left" | "bottom" | "bottom-right" /* Parte da imagem que continua à vista quando ela não cabe. Sem ela, o centro. */, text?: string /* Cor do texto, #rrggbb. O app ajusta o tom se ficar difícil de ler. */ } /* Cores e ajustes feitos à mão, por cima do fundo pronto. Sem ele, ficam os que já havia; {} volta ao padrão; o que veio troca tudo. */, dim?: integer /* de 0 até 100. Quanto escurecer a imagem. Sem ele, 0. */, image?: string /* A url devolvida por /profile/image; "" tira. */, starter?: string /* até 32 letras. Id de um fundo pronto do app; "" é nenhum. */ } /* O fundo do servidor. Não aceita imagem animada. */, traits?: { emoji?: string /* até 8 letras. Só emoji comum. */, text: string /* até 24 letras */ }[] /* até 5 */ }`
  - devolve 200: `Card`
- `POST /api/servers/{id}/profile/image` (bot ou pessoa (servidores.gerenciar)): Troca a imagem do cartão do servidor. Pede Gerenciar servidor. Só guarda a imagem: para ela aparecer, mande a url em image no PUT /profile. Imagem animada precisa do static.
  - busca: `{ use?: "banner" /* Obrigatório para imagem animada, que só o banner aceita. */ }`
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 201: `{ animated: boolean, url: string }`

### Canais

- `GET /api/servers/{id}/categories` (bot ou pessoa (servidores.ler)): Lista as categorias. channels diz a categoria e a posição de cada canal; synced: o canal segue as permissões da categoria.
  - busca: `{ include?: "forum" /* Sem ele, os canais de fórum não aparecem. */ }`
  - devolve 200: `Layout`
- `POST /api/servers/{id}/categories` (bot ou pessoa (servidores.gerenciar)): Cria uma categoria. Pede Gerenciar canais. Não devolve a categoria: o id dela aparece em GET /categories.
  - corpo: `{ member_ids?: string[] /* Pessoas que veem; só com private true. */, name: string /* até 100 letras */, private?: boolean /* Só quem foi escolhido vê. */, role_ids?: string[] /* Cargos que veem; só com private true. */ }`
  - devolve 204
- `PUT /api/servers/{id}/categories/channels/{channelId}` (bot ou pessoa (servidores.gerenciar)): Põe um canal numa categoria. Pede Gerenciar canais. Canal que seguia a categoria antiga passa a seguir a nova, mas mudar de lugar nunca abre um canal privado.
  - corpo: `{ before_id?: string | null /* Canal da mesma categoria que fica logo depois. Sem ele, o canal vai para o fim. */, category_id?: string | null /* null ou sem o campo: tira o canal da categoria. */ }`
  - devolve 204
- `POST /api/servers/{id}/categories/channels/{channelId}/sync` (bot ou pessoa (servidores.gerenciar)): Copia as permissões da categoria para o canal. Pede Gerenciar canais e Gerenciar cargos. As permissões próprias do canal são perdidas. Não vale para canal de sistema (avisos e musica) nem de evento.
  - devolve 204
- `PUT /api/servers/{id}/categories/layout` (bot ou pessoa (servidores.gerenciar)): Grava a ordem inteira de canais e categorias. Pede Gerenciar canais. Use o mesmo include do GET. Se alguém mudou a lista depois que você a leu, responde 409 (layout_conflict): leia de novo.
  - busca: `{ include?: "forum" /* Sem ele, os canais de fórum não aparecem. */ }`
  - corpo: `{ categories: string[] /* Os ids de todas as categorias que você vê, na ordem nova. */, channels: ({ category_id?: string | null /* null ou sem o campo: fora de categoria. */, channel_id: string, position?: integer /* Ordem dentro da categoria. Sem ele em nenhum, vale a ordem da lista. */ })[] /* Todos os canais que você vê, uma vez cada. */, revision: string /* A que veio em GET /categories. */ }`
  - devolve 200: `{ revision: string }`
- `PUT /api/servers/{id}/categories/{categoryId}` (bot ou pessoa (servidores.gerenciar)): Muda uma categoria. Pede Gerenciar canais. name é sempre obrigatório. Sem private, quem vê a categoria não muda. Com private, pede também Gerenciar cargos, e role_ids e member_ids trocam a lista inteira de quem vê. Os canais que seguem a categoria mudam junto.
  - corpo: `{ member_ids?: string[] /* Pessoas que veem; só com private true. */, name: string /* até 100 letras */, private?: boolean /* Só quem foi escolhido vê. */, role_ids?: string[] /* Cargos que veem; só com private true. */ }`
  - devolve 204
- `DELETE /api/servers/{id}/categories/{categoryId}` (bot ou pessoa (servidores.gerenciar)): Apaga uma categoria. Pede Gerenciar canais. Os canais dela não são apagados: ficam fora de categoria.
  - devolve 204
- `PUT /api/servers/{id}/categories/{categoryId}/order` (bot ou pessoa (servidores.gerenciar)): Muda a posição de uma categoria. Pede Gerenciar canais. Anda uma posição por vez.
  - corpo: `{ direction: "up" | "down" }`
  - devolve 204
- `PUT /api/servers/{id}/categories/{categoryId}/overwrites/{type}/{targetId}` (bot ou pessoa (servidores.gerenciar)): Muda as permissões de um cargo ou membro na categoria. Pede Gerenciar canais e Gerenciar cargos. Troca a regra inteira desse cargo ou pessoa. Os canais que seguem a categoria mudam junto. type é role ou member, e targetId é o id do cargo ou da pessoa. Você só mexe em permissões que tem.
  - corpo: `{ allow?: integer /* Permissões liberadas (soma dos bits). Sem ele, 0. */, deny?: integer /* Permissões negadas (soma dos bits). Sem ele, 0. O mesmo bit não pode estar nos dois. */ }`
  - devolve 204
- `DELETE /api/servers/{id}/categories/{categoryId}/overwrites/{type}/{targetId}` (bot ou pessoa (servidores.gerenciar)): Tira as permissões próprias de um cargo ou membro na categoria. Pede Gerenciar canais e Gerenciar cargos. Os canais que seguem a categoria mudam junto. type é role ou member, e targetId é o id do cargo ou da pessoa. Você só mexe em permissões que tem.
  - devolve 204
- `GET /api/servers/{id}/channels` (bot ou pessoa (servidores.ler)): Lista os canais que você vê. A categoria e a ordem de cada canal na tela vêm em GET /categories.
  - busca: `{ include?: "forum" /* Sem ele, os canais de fórum não aparecem. */ }`
  - devolve 200: `Canal[]`
- `POST /api/servers/{id}/channels` (bot ou pessoa (servidores.gerenciar)): Cria um canal. Pede Gerenciar canais. Numa categoria, o canal que não é private nasce com as permissões dela.
  - corpo: `{ age_restricted?: boolean /* Canal 18+. */, category_id?: string, name: string /* até 100 letras */, private?: boolean /* Só você e os cargos de role_ids veem. */, role_ids?: string[] /* Cargos que veem o canal; só com private true. */, type?: "text" | "voice" | "forum" /* Padrão text. */, user_limit?: integer /* de 0 até 99. Máximo de pessoas; só em canal de voz. 0: sem limite. */ }`
  - devolve 201: `Canal`
- `PUT /api/servers/{id}/channels/order` (bot ou pessoa (servidores.gerenciar)): Muda a ordem dos canais. Pede Gerenciar canais. A lista inclui até os canais que você não vê: faltando um, responde 400. Para mudar a ordem dentro das categorias, use PUT /categories/layout.
  - corpo: `{ channel_ids: string[] /* Todos os canais desse tipo no servidor, na ordem nova. */, request_id?: string /* até 64 letras. Volta igual no evento, para você reconhecer o próprio pedido. */, type: "text" | "voice" }`
  - devolve 200: `{ channel_ids: string[], type: string }`
- `PUT /api/servers/{id}/channels/{channelId}` (bot ou pessoa (servidores.gerenciar)): Muda um canal. Pede Gerenciar canais. name é sempre obrigatório, mesmo sem mudar; os outros campos, se não vierem, ficam como estão. Não vale para canal de sistema (avisos e musica) nem de evento.
  - corpo: `{ age_restricted?: boolean /* Canal 18+. */, allow_view_once?: boolean /* Aceita mensagem de visualização única. */, disappearing_seconds?: 0 | 86400 | 604800 | 7776000 /* Apaga as mensagens depois de 24 horas, 7 dias ou 90 dias. 0 desliga. */, name: string /* até 100 letras */, slowmode_seconds?: 0 | 5 | 10 | 15 | 30 | 60 | 120 | 300 | 600 | 900 | 1800 | 3600 | 7200 | 21600 /* Modo lento: espera entre as mensagens de cada pessoa. 0 desliga. */, user_limit?: integer /* de 0 até 99. Máximo de pessoas; só em canal de voz. 0: sem limite. */ }`
  - devolve 200: `Canal`
- `DELETE /api/servers/{id}/channels/{channelId}` (bot ou pessoa (servidores.gerenciar)): Apaga um canal. Pede Gerenciar canais. Vale também para avisos e musica, que não voltam: sem avisos, o servidor fica sem boas-vindas; sem musica, o Maestro responde no canal do pedido. Não vale para canal de evento.
  - devolve 200: `{ message: string }`
- `PUT /api/servers/{id}/channels/{channelId}/overwrites/{type}/{targetId}` (bot ou pessoa (servidores.gerenciar)): Muda as permissões de um cargo ou membro no canal. Pede Gerenciar cargos no canal. Troca a regra inteira desse cargo ou pessoa. type é role ou member, e targetId é o id do cargo ou da pessoa. Você só mexe em permissões que tem. Não vale para canal de sistema (avisos e musica) nem de evento.
  - corpo: `{ allow?: integer /* Permissões liberadas (soma dos bits). Sem ele, 0. */, deny?: integer /* Permissões negadas (soma dos bits). Sem ele, 0. O mesmo bit não pode estar nos dois. */ }`
  - devolve 200: `Overwrite`
- `DELETE /api/servers/{id}/channels/{channelId}/overwrites/{type}/{targetId}` (bot ou pessoa (servidores.gerenciar)): Tira as permissões próprias de um cargo ou membro no canal. Pede Gerenciar cargos no canal. previous é a regra que saiu. type é role ou member, e targetId é o id do cargo ou da pessoa. Você só mexe em permissões que tem. Não vale para canal de sistema (avisos e musica) nem de evento.
  - devolve 200: `{ message: string, previous: Overwrite }`

### Cargos

- `GET /api/servers/{id}/roles` (bot ou pessoa (servidores.ler)): Lista os cargos. Do mais alto para o mais baixo.
  - devolve 200: `Cargo[]`
- `POST /api/servers/{id}/roles` (bot ou pessoa (servidores.gerenciar)): Cria um cargo. Pede Gerenciar cargos. Sem name, o cargo se chama "novo cargo". Você só dá permissões que tem. Até 50 cargos por servidor.
  - corpo: `{ auto_assign?: boolean /* Atribui o cargo automaticamente a novos membros (só Administrador; incompatível com permissão de Administrador). */, clear_color?: boolean /* true tira a cor. */, color?: integer /* de 0 até 16777215. A cor como número (0xRRGGBB). Sem color_style, vira cor lisa. */, color_secondary?: integer /* de 0 até 16777215. A segunda cor do degradê. */, color_style?: "solid" | "gradient" | "holographic" /* gradient pede color e color_secondary; holographic tem cores próprias. */, hoist?: boolean /* Mostra quem tem o cargo separado na lista de membros. */, mentionable?: boolean /* Qualquer pessoa pode mencionar o cargo. */, name?: string /* até 32 letras */, permissions?: integer /* Soma dos bits de permissão. */ }`
  - devolve 201: `Cargo`
- `PUT /api/servers/{id}/roles/order` (bot ou pessoa (servidores.gerenciar)): Muda a ordem dos cargos. Pede Gerenciar cargos. Só mudam de lugar os cargos abaixo do seu mais alto.
  - corpo: `{ role_ids: string[] /* Todos os cargos, do mais alto para o mais baixo, sem o @everyone. O cargo Bots pode faltar; se vier, é o último. */ }`
  - devolve 200: `Cargo[]`
- `PATCH /api/servers/{id}/roles/{roleId}` (bot ou pessoa (servidores.gerenciar)): Muda um cargo e as permissões dele. Pede Gerenciar cargos, e o cargo precisa estar abaixo do seu mais alto. Campo que não veio fica como está. Você só muda permissões que tem. No @everyone só mudam as permissões; no cargo Bots, as permissões e a cor.
  - corpo: `{ auto_assign?: boolean /* Atribui o cargo automaticamente a novos membros (só Administrador; incompatível com permissão de Administrador). */, clear_color?: boolean /* true tira a cor. */, color?: integer /* de 0 até 16777215. A cor como número (0xRRGGBB). Sem color_style, vira cor lisa. */, color_secondary?: integer /* de 0 até 16777215. A segunda cor do degradê. */, color_style?: "solid" | "gradient" | "holographic" /* gradient pede color e color_secondary; holographic tem cores próprias. */, hoist?: boolean /* Mostra quem tem o cargo separado na lista de membros. */, mentionable?: boolean /* Qualquer pessoa pode mencionar o cargo. */, name?: string /* até 32 letras */, permissions?: integer /* Soma dos bits de permissão. */ }`
  - devolve 200: `Cargo`
- `DELETE /api/servers/{id}/roles/{roleId}` (bot ou pessoa (servidores.gerenciar)): Apaga um cargo. Pede Gerenciar cargos, e o cargo precisa estar abaixo do seu mais alto. Não vale para @everyone, Bots nem para o cargo de um bot que está no servidor.
  - devolve 200: `{ message: string }`
- `POST /api/servers/{id}/roles/{roleId}/icon` (bot ou pessoa (servidores.gerenciar)): Envia o ícone de um cargo. Pede Gerenciar cargos, e o cargo precisa estar abaixo do seu mais alto.
  - formulário (multipart): `{ file: string /* PNG, JPEG ou WebP sem animação, quadrada, até 256 px e 256 KB. */ }`
  - devolve 200: `Cargo`
- `PUT /api/servers/{id}/roles/{roleId}/icon` (bot ou pessoa (servidores.gerenciar)): Usa um emoji como ícone do cargo. Pede Gerenciar cargos, e o cargo precisa estar abaixo do seu mais alto.
  - corpo: `{ emoji: string /* Um emoji comum só; os do servidor não valem. */ }`
  - devolve 200: `Cargo`
- `DELETE /api/servers/{id}/roles/{roleId}/icon` (bot ou pessoa (servidores.gerenciar)): Tira o ícone de um cargo. Pede Gerenciar cargos, e o cargo precisa estar abaixo do seu mais alto.
  - devolve 200: `Cargo`
- `GET /api/users/me/server-roles` (bot ou pessoa (servidores.ler)): Lista os seus cargos em cada servidor. O id de cada servidor com os ids dos seus cargos nele. Servidor em que você não tem cargo não aparece.
  - devolve 200: `{ [chave]: string[] }`

### Membros

- `GET /api/presence` (bot ou pessoa (servidores.ler)): Mostra quem está online, pelos ids. O id de cada pessoa com online, idle, dnd ou offline. Quem está invisível aparece como offline, e também quem não tem amizade, servidor nem grupo em comum com quem pergunta.
  - busca: `{ ids: string /* Ids das pessoas, separados por vírgula. */ }`
  - devolve 200: `{ [chave]: string }`
- `GET /api/servers/{id}/bans` (bot ou pessoa (servidores.gerenciar)): Lista os banidos. Pede Banir membros.
  - devolve 200: `Ban[]`
- `POST /api/servers/{id}/bans` (bot ou pessoa (servidores.gerenciar)): Bane alguém do servidor. Pede Banir membros. Só vale para quem tem o cargo mais alto abaixo do seu.
  - corpo: `{ reason?: string /* até 512 letras */, user_id: string /* Vale também para quem não está no servidor. */ }`
  - devolve 201: `{ message: string }`
- `DELETE /api/servers/{id}/bans/{userId}` (bot ou pessoa (servidores.gerenciar)): Tira o banimento de alguém. Pede Banir membros.
  - devolve 200: `{ message: string }`
- `GET /api/servers/{id}/castigos` (bot ou pessoa (servidores.gerenciar)): Lista os castigos em andamento. Qualquer membro vê. Cada campo _until diz até quando o efeito vale; null: não vale.
  - devolve 200: `Castigo[]`
- `POST /api/servers/{id}/castigos` (bot ou pessoa (servidores.gerenciar)): Põe um membro de castigo. Cada efeito pede a sua permissão no servidor: speak, Silenciar membros; listen, Ensurdecer membros; connect, Desconectar membros. Só vale para quem tem o cargo mais alto abaixo do seu. Soma ao castigo que a pessoa já tem: em cada efeito fica o prazo mais longo.
  - corpo: `{ duration: 60 | 300 | 600 | 1800 | 3600 /* Segundos. */, effects: { connect?: boolean /* Sem entrar em chamada. */, listen?: boolean /* Sem ouvir. */, speak?: boolean /* Sem falar. */ } /* Pelo menos um. */, user_id: string }`
  - devolve 200: `Castigo`
- `DELETE /api/servers/{id}/castigos/{userId}` (bot ou pessoa (servidores.gerenciar)): Tira um membro do castigo. Tira todos os efeitos de uma vez. Cada efeito pede a sua permissão no servidor: speak, Silenciar membros; listen, Ensurdecer membros; connect, Desconectar membros. Só vale para quem tem o cargo mais alto abaixo do seu.
  - devolve 200: `{ ok: boolean }`
- `GET /api/servers/{id}/join-requests` (bot ou pessoa (servidores.gerenciar)): Lista os pedidos de entrada. Pede Administrador. Só os que ainda esperam resposta.
  - devolve 200: `Pending[]`
- `POST /api/servers/{id}/join-requests/{requestId}/approve` (bot ou pessoa (servidores.gerenciar)): Aprova um pedido de entrada. Pede Administrador.
  - devolve 204
- `POST /api/servers/{id}/join-requests/{requestId}/decline` (bot ou pessoa (servidores.gerenciar)): Recusa um pedido de entrada. Pede Administrador.
  - devolve 204
- `DELETE /api/servers/{id}/members/{userId}` (bot ou pessoa (servidores.gerenciar)): Expulsa um membro. Pede Expulsar membros. Só vale para quem tem o cargo mais alto abaixo do seu.
  - devolve 200: `{ message: string }`
- `PUT /api/servers/{id}/members/{userId}/nickname` (bot ou pessoa (servidores.gerenciar)): Muda o apelido de um membro. O próprio pede Alterar apelido; o dos outros, Gerenciar apelidos, e não vale para o dono nem para quem tem cargo acima do seu.
  - corpo: `{ nickname?: string | null /* até 32 letras. "", null ou sem o campo: tira o apelido. */ }`
  - devolve 200: `NicknameEvent`
- `PUT /api/servers/{id}/members/{userId}/roles/{roleId}` (bot ou pessoa (servidores.gerenciar)): Dá um cargo a um membro. Pede Gerenciar cargos, e o cargo precisa estar abaixo do seu mais alto. Os cargos do dono só ele muda.
  - devolve 200: `{ role_ids: string[], user_id: string }`
- `DELETE /api/servers/{id}/members/{userId}/roles/{roleId}` (bot ou pessoa (servidores.gerenciar)): Tira um cargo de um membro. Pede Gerenciar cargos, e o cargo precisa estar abaixo do seu mais alto. Os cargos do dono só ele muda.
  - devolve 200: `{ role_ids: string[], user_id: string }`

### Amigos

- `GET /api/friends` (pessoa (amigos.ler)): Lista os seus amigos. De cada pessoa vêm só id, nome, @, foto, estilo do nome, faixa, moldura, nota e datas; os outros campos vêm vazios. Para o resto, use /api/users/{id}/profile.
  - devolve 200: `User[]`
- `GET /api/friends/blocked` (pessoa (amigos.ler)): Lista quem você bloqueou. De cada pessoa vêm só id, nome, @, foto, estilo do nome, faixa, moldura, nota e datas; os outros campos vêm vazios. Para o resto, use /api/users/{id}/profile.
  - devolve 200: `User[]`
- `GET /api/friends/pending` (pessoa (amigos.ler)): Lista os pedidos de amizade. direction: incoming (recebido) ou outgoing (mandado por você).
  - devolve 200: `PendingRequest[]`
- `POST /api/friends/request` (pessoa (amigos.gerenciar)): Manda um pedido de amizade.
  - corpo: `{ username: string /* O @ da pessoa. */ }`
  - devolve 201: `{ message: string, result: "sent" | "accepted" }`
- `DELETE /api/friends/request/{username}` (pessoa (amigos.gerenciar)): Cancela um pedido que você mandou. username é o @ com as mesmas maiúsculas e minúsculas.
  - devolve 200: `{ message: string }`
- `DELETE /api/friends/{username}` (pessoa (amigos.gerenciar)): Desfaz uma amizade. username é o @ com as mesmas maiúsculas e minúsculas.
  - devolve 200: `{ message: string }`
- `PUT /api/friends/{username}/accept` (pessoa (amigos.gerenciar)): Aceita um pedido de amizade. username é o @ com as mesmas maiúsculas e minúsculas.
  - devolve 200: `{ message: string }`
- `PUT /api/friends/{username}/decline` (pessoa (amigos.gerenciar)): Recusa um pedido de amizade. username é o @ com as mesmas maiúsculas e minúsculas.
  - devolve 200: `{ message: string }`
- `GET /api/users/search` (pessoa (amigos.ler)): Busca pessoas pelo @. Até 20 pessoas; bots não aparecem. De cada uma vêm só id, nome, @, foto, estilo do nome e datas; os outros campos vêm vazios.
  - busca: `{ username: string /* Parte do @. */ }`
  - devolve 200: `User[]`
- `PUT /api/users/{id}/block` (pessoa (amigos.gerenciar)): Bloqueia alguém. Desfaz a amizade ou o pedido entre vocês.
  - devolve 200: `{ message: string }`
- `DELETE /api/users/{id}/block` (pessoa (amigos.gerenciar)): Desbloqueia alguém.
  - devolve 200: `{ message: string }`
- `GET /api/users/{id}/relationship` (pessoa (amigos.ler)): Mostra a sua relação com alguém. type: none, friend, incoming (pedido recebido), outgoing (pedido mandado) ou blocked (você bloqueou). Quem bloqueou você aparece como none.
  - devolve 200: `{ mutual_friends: User[], mutual_servers: MutualServer[], type: string }`

### Convites

- `GET /api/invites` (pessoa (servidores.ler)): Lista os convites que você recebeu. Só os que ainda esperam resposta.
  - devolve 200: `ServerInvite[]`
- `POST /api/invites/join` (pessoa (servidores.gerenciar)): Entra num servidor pelo código do convite. Quem já é membro recebe o servidor do mesmo jeito.
  - corpo: `{ code: string /* Só o código, não o endereço inteiro. Vale também o nome do link. */ }`
  - devolve 200: `Servidor`
- `POST /api/invites/{id}/accept` (pessoa (servidores.gerenciar)): Aceita um convite.
  - devolve 200: `{ message: string }`
- `POST /api/invites/{id}/decline` (pessoa (servidores.gerenciar)): Recusa um convite.
  - devolve 200: `{ message: string }`
- `POST /api/servers/{id}/invite` (pessoa (servidores.gerenciar)): Convida um amigo para o servidor. Pede Criar convite.
  - corpo: `{ user_id: string /* Um amigo seu que ainda não é membro. */ }`
  - devolve 201: `{ message: string }`
- `GET /api/servers/{id}/invite-code` (bot ou pessoa (servidores.ler)): Mostra o código de convite do servidor. Pede Criar convite.
  - devolve 200: `{ code: string }`
- `POST /api/servers/{id}/invite-code/reset` (bot ou pessoa (servidores.gerenciar)): Troca o código de convite do servidor. Pede Gerenciar servidor. O código antigo para na hora.
  - devolve 200: `{ code: string }`
- `GET /api/servers/{id}/invite-links` (bot ou pessoa (servidores.ler)): Lista os links de convite. Pede Criar convite ou Gerenciar servidor. Quem não gerencia o servidor vê só os seus. Vencidos e esgotados não aparecem.
  - busca: `{ mine?: "1" /* Só os seus, mesmo gerenciando o servidor. */ }`
  - devolve 200: `Link[]`
- `POST /api/servers/{id}/invite-links` (bot ou pessoa (servidores.gerenciar)): Cria um link de convite. Pede Criar convite. Até 50 ativos por servidor e 60 criados por hora.
  - corpo: `{ expires_in?: 0 | 1800 | 3600 | 21600 | 43200 | 86400 | 604800 /* Validade em segundos. 0 ou sem o campo: não vence. */, max_uses?: 0 | 1 | 5 | 10 | 25 | 50 | 100 /* 0 ou sem o campo: sem limite. */ }`
  - devolve 201: `Link`
- `DELETE /api/servers/{id}/invite-links/{linkId}` (bot ou pessoa (servidores.gerenciar)): Apaga um link de convite. Quem criou apaga os seus; os dos outros pedem Gerenciar servidor.
  - devolve 204
- `GET /api/servers/{id}/invite-name` (pessoa (servidores.ler)): Mostra o nome do link de convite. Pede Criar convite ou Gerenciar servidor. name vazio: o servidor não tem.
  - devolve 200: `Name`
- `PUT /api/servers/{id}/invite-name` (pessoa (servidores.gerenciar)): Escolhe o nome do link de convite. Pede Gerenciar servidor. Até 5 trocas a cada 24 horas. O nome antigo fica livre na hora.
  - corpo: `{ name: string /* até 25 letras. Letras minúsculas sem acento, números e hífen. */ }`
  - devolve 200: `Name`
- `DELETE /api/servers/{id}/invite-name` (pessoa (servidores.gerenciar)): Tira o nome do link de convite. Pede Gerenciar servidor.
  - devolve 200: `Name`
- `GET /api/servers/{id}/invite-name/check` (pessoa (servidores.gerenciar)): Confere se um nome de link está livre. Pede Gerenciar servidor. Nome que não serve responde 200 com available false e reason: invalid, reserved ou taken.
  - busca: `{ name: string }`
  - devolve 200: `Check`
- `GET /api/servers/{id}/invites` (bot ou pessoa (servidores.ler)): Lista os convites mandados pelo servidor. Pede Criar convite. Só os que ainda esperam resposta.
  - devolve 200: `ServerInvite[]`

### Emojis e figurinhas

- `GET /api/emojis` (bot ou pessoa (servidores.ler)): Lista os emojis dos seus servidores. Numa mensagem, escreva <:nome:id>; numa reação, <:id>. A imagem abre em /api/emojis/{id}/file?token={token de /api/media/token}.
  - devolve 200: `ServerEmojis[]`
- `POST /api/expressions/resolve` (bot ou pessoa (servidores.ler)): Mostra emojis e figurinhas pelos ids. Diz o nome e o servidor de cada um. O que você não pode ver não aparece na resposta.
  - corpo: `{ emoji_ids?: string[] /* até 100 */, sticker_ids?: string[] /* até 100 */ }`
  - devolve 200: `ResolvedSet`
- `POST /api/servers/{id}/emojis` (bot ou pessoa (servidores.gerenciar)): Envia um emoji. Pede Adicionar emojis. O nome não pode repetir no servidor. Até 250 por servidor.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP, AVIF ou GIF, até 256 KB. */, name: string /* De 2 a 32 letras sem acento, números ou _. */ }`
  - devolve 201: `Emoji`
- `PATCH /api/servers/{id}/emojis/{emojiId}` (bot ou pessoa (servidores.gerenciar)): Muda o nome de um emoji. Quem enviou pode; de outra pessoa, pede Gerenciar mesa de áudio (MANAGE_EXPRESSIONS).
  - corpo: `{ name: string /* De 2 a 32 letras sem acento, números ou _. */ }`
  - devolve 200: `Emoji`
- `DELETE /api/servers/{id}/emojis/{emojiId}` (bot ou pessoa (servidores.gerenciar)): Apaga um emoji. Quem enviou pode; de outra pessoa, pede Gerenciar mesa de áudio (MANAGE_EXPRESSIONS).
  - devolve 200: `{ message: string }`
- `GET /api/servers/{id}/stickers` (bot ou pessoa (servidores.ler)): Lista as figurinhas de um servidor.
  - devolve 200: `Sticker[]`
- `POST /api/servers/{id}/stickers` (bot ou pessoa (servidores.gerenciar)): Envia uma figurinha. Pede Adicionar figurinhas. Até 60 por servidor.
  - formulário (multipart): `{ file: string /* PNG, JPG, WebP ou GIF, até 1 MB. */, name: string /* até 32 letras */ }`
  - devolve 201: `Sticker`
- `PATCH /api/servers/{id}/stickers/{stickerId}` (bot ou pessoa (servidores.gerenciar)): Muda o nome de uma figurinha. Quem enviou pode; de outra pessoa, pede Gerenciar mesa de áudio (MANAGE_EXPRESSIONS).
  - corpo: `{ name: string /* até 32 letras */ }`
  - devolve 200: `Sticker`
- `DELETE /api/servers/{id}/stickers/{stickerId}` (bot ou pessoa (servidores.gerenciar)): Apaga uma figurinha. Quem enviou pode; de outra pessoa, pede Gerenciar mesa de áudio (MANAGE_EXPRESSIONS).
  - devolve 200: `{ message: string }`
- `GET /api/stickers` (bot ou pessoa (servidores.ler)): Lista as figurinhas dos seus servidores. A imagem abre em /api/stickers/{id}/file?token={token de /api/media/token}.
  - devolve 200: `ServerStickers[]`

### Eventos

- `GET /api/servers/{id}/events` (bot ou pessoa (servidores.ler)): Lista os eventos do servidor. Só os que não terminaram, do mais próximo ao mais distante.
  - devolve 200: `Event[]`
- `POST /api/servers/{id}/events` (bot ou pessoa (servidores.gerenciar)): Cria um evento. Só o dono do servidor ou um cargo que ele deixou criar eventos.
  - corpo: `{ banner_id?: string /* O da imagem enviada em /events/banner. */, description?: string /* até 1000 letras */, duration_minutes?: 30 | 60 | 120 | 180 | 240 /* Padrão 120. */, game_name?: string /* até 64 letras. O jogo do evento. */, recurrence: "none" | "daily" | "weekly" | "monthly" /* none não repete. */, recurrence_count?: integer /* de 1. Quantas vezes acontece. Não vale com none. */, recurrence_until?: string /* Repete até esta data. Não vale com none. */, reminder_offsets?: (1440 | 60 | 30 | 15 | 10 | 5)[] /* até 2. Minutos antes para avisar, além do aviso na hora. Padrão [10, 5]; [] avisa só na hora. */, starts_at: string /* Precisa estar no futuro. */, title: string /* até 100 letras */ }`
  - devolve 201: `Event`
- `GET /api/servers/{id}/events/access` (bot ou pessoa (servidores.ler)): Mostra o que você pode fazer com eventos. O dono do servidor escolhe no app o que cada cargo pode; Administrador não basta.
  - devolve 200: `AccessView`
- `POST /api/servers/{id}/events/banner` (bot ou pessoa (servidores.gerenciar)): Envia a imagem de um evento. Mande o banner_id ao criar ou mudar o evento. Pede poder criar ou editar eventos.
  - formulário (multipart): `{ file: string /* PNG, JPEG ou WebP, até 10 MB. */ }`
  - devolve 201: `{ banner_id: string }`
- `PATCH /api/servers/{id}/events/{eventId}` (bot ou pessoa (servidores.gerenciar)): Muda um evento. Mande o evento inteiro: campo que não veio volta ao padrão, e sem banner_id a imagem sai. Num evento que se repete, a contagem recomeça em starts_at. Com o evento em andamento só mudam title, description e banner_id; mande os outros iguais. Só o dono do servidor ou um cargo que ele deixou editar eventos.
  - corpo: `{ banner_id?: string /* O da imagem enviada em /events/banner. */, description?: string /* até 1000 letras */, duration_minutes?: 30 | 60 | 120 | 180 | 240 /* Padrão 120. */, game_name?: string /* até 64 letras. O jogo do evento. */, recurrence: "none" | "daily" | "weekly" | "monthly" /* none não repete. */, recurrence_count?: integer /* de 1. Quantas vezes acontece. Não vale com none. */, recurrence_until?: string /* Repete até esta data. Não vale com none. */, reminder_offsets?: (1440 | 60 | 30 | 15 | 10 | 5)[] /* até 2. Minutos antes para avisar, além do aviso na hora. Padrão [10, 5]; [] avisa só na hora. */, starts_at: string /* Precisa estar no futuro. */, title: string /* até 100 letras */ }`
  - devolve 200: `Event`
- `DELETE /api/servers/{id}/events/{eventId}` (bot ou pessoa (servidores.gerenciar)): Cancela um evento. Só o dono do servidor ou um cargo que ele deixou excluir eventos.
  - devolve 204
- `PUT /api/servers/{id}/events/{eventId}/rsvp` (pessoa (servidores.gerenciar)): Diz se você vai a um evento. Vale para a próxima data do evento.
  - corpo: `{ going: boolean /* true: vou; false: não vou. */ }`
  - devolve 204
- `DELETE /api/servers/{id}/events/{eventId}/rsvp` (pessoa (servidores.gerenciar)): Tira a sua resposta a um evento.
  - devolve 204
- `GET /api/servers/{id}/events/{eventId}/rsvps` (bot ou pessoa (servidores.ler)): Lista quem vai a um evento. Só quem respondeu que vai, na próxima data do evento.
  - devolve 200: `Going[]`

### Perfil

- `GET /api/servers/{id}/my-profile` (pessoa (perfil.ler)): Mostra o seu perfil num servidor. profile só traz o que é diferente do seu perfil comum. A nota vale inteira: com status_text próprio, note_music é a música só deste servidor, e ausente quer dizer sem música.
  - devolve 200: `View`
- `PATCH /api/servers/{id}/my-profile` (pessoa (perfil.editar)): Muda o seu perfil num servidor. Campo que não veio fica como está; null volta ao do perfil comum (em status_text, junto com a música da nota). O nome no servidor é o apelido, que não muda por aqui.
  - corpo: `{ avatar_decoration_id?: string | null /* Id de uma moldura (ex.: gato_preto, coroa_real, sakura_caindo). none tira só neste servidor. */, banner_color?: string | null /* #rrggbb. */, bio?: string | null /* até 190 letras. Sobre mim. */, links?: { url: string /* até 256 letras. http ou https. */ }[] | null /* até 5. Sem repetir. */, name_style?: { colors?: string[] /* até 2. #rrggbb. gradient, flow e shadow3d pedem 2; neon, toon, pop e glow, 1; rainbow, fire e chrome, nenhuma; nos outros é opcional. */, effect: "solid" | "gradient" | "neon" | "toon" | "pop" | "rainbow" | "pulse" | "flow" | "glow" | "glitch" | "fire" | "wave" | "shimmer" | "sparkle" | "typewriter" | "chrome" | "shadow3d", font: "default" | "tempo" | "sakura" | "jellybean" | "modern" | "medieval" | "bit8" | "vampyre" | "handwritten" | "slab" | "condensed" | "mono" | "retro" | "pixel" | "terminal" | "script" | "elegant" | "gothic" | "space" | "rounded" | "soft" | "marquee" | "arcade" | "disco" | "cartoon" | "scifi" | "horror" } | null /* Vai inteiro. */, nameplate_mode?: "off" | "banner" | "custom" | null | null /* off: sem faixa; banner: usa o banner; custom: a imagem enviada. */, profile_theme?: { background: "default" | "solid" | "gradient" | "pride", background_angle?: integer /* de 0 até 360. Em graus; padrão 180. */, background_colors?: string[] /* até 2. #rrggbb. solid leva 1; gradient, 2; os outros, nenhuma. */, border: "none" | "solid" | "neon" | "rainbow" | "gradient", border_animation?: "default" | "static" | "pulse" | "spin", border_colors?: string[] /* até 2. #rrggbb. solid e neon levam 1; gradient, 2; as outras, nenhuma. */, border_width?: integer /* de 0 até 6. Padrão 2. */, effect: "none" | "particles" | "sparkles" | "snow" | "fire" | "matrix" | "glitch" | "storm" | "galaxy" | "aurora" | "hearts" | "confetti" | "synthwave" | "rain" | "fireflies" | "sakura" | "leaves" | "bubbles" | "ocean" | "meteors" | "fog" | "sunbeams" | "lava" | "money" | "clouds" | "hexagons" | "pixels" | "bunting" | "fireworks", effect_area?: "full" | "banner", effect_color?: string /* #rrggbb. */, effect_color2?: string /* #rrggbb; a segunda cor da mistura duo. */, effect_density?: integer /* de 0 até 100. Padrão 50. */, effect_direction?: "default" | "up" | "down" | "left" | "right", effect_glow?: integer /* de 0 até 100. Padrão 0. */, effect_opacity?: integer /* de 0 até 100. Padrão 100. */, effect_palette?: "single" | "duo" | "rainbow", effect_size?: integer /* de 0 até 100. Padrão 50. */, effect_speed?: integer /* de 0 até 100. Padrão 50. */, texture?: "none" | "grain" | "dots" | "lines" | "grid" } | null /* O visual do cartão de perfil. Vai inteiro: ajuste que não veio volta ao padrão. */, pronouns?: string | null /* até 40 letras */, status_text?: string | null /* até 128 letras. A nota do perfil. */ }`
  - devolve 200: `View`
- `DELETE /api/servers/{id}/my-profile` (pessoa (perfil.editar)): Volta ao seu perfil comum num servidor. O apelido fica.
  - devolve 200: `View`
- `POST /api/servers/{id}/my-profile/avatar` (pessoa (perfil.editar)): Troca a sua foto num servidor. Até 10 MB.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `View`
- `DELETE /api/servers/{id}/my-profile/avatar` (pessoa (perfil.editar)): Volta à sua foto comum num servidor.
  - devolve 200: `View`
- `POST /api/servers/{id}/my-profile/banner` (pessoa (perfil.editar)): Troca o seu banner num servidor. Até 10 MB.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `View`
- `DELETE /api/servers/{id}/my-profile/banner` (pessoa (perfil.editar)): Volta ao seu banner comum num servidor.
  - devolve 200: `View`
- `POST /api/servers/{id}/my-profile/nameplate` (pessoa (perfil.editar)): Troca a sua faixa num servidor. Enviar já passa a usá-la neste servidor. Até 10 MB.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `View`
- `DELETE /api/servers/{id}/my-profile/nameplate` (pessoa (perfil.editar)): Volta à sua faixa comum num servidor.
  - devolve 200: `View`
- `GET /api/users/me` (bot ou pessoa (perfil.ler)): Mostra a sua conta (sem o e-mail).
  - devolve 200: `User`
- `POST /api/users/me/avatar` (pessoa (perfil.editar)): Troca a sua foto. Até 10 MB.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `User`
- `DELETE /api/users/me/avatar` (pessoa (perfil.editar)): Tira a sua foto.
  - devolve 200: `User`
- `POST /api/users/me/banner` (pessoa (perfil.editar)): Troca o seu banner. Até 10 MB.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `User`
- `DELETE /api/users/me/banner` (pessoa (perfil.editar)): Tira o seu banner.
  - devolve 200: `User`
- `PUT /api/users/me/decoration` (pessoa (perfil.editar)): Escolhe a moldura da sua foto.
  - corpo: `{ preset_id: string | null /* Id de uma moldura (ex.: gato_preto, coroa_real, sakura_caindo). null tira. */ }`
  - devolve 200: `User`
- `DELETE /api/users/me/decoration` (pessoa (perfil.editar)): Tira a moldura da sua foto.
  - devolve 200: `User`
- `POST /api/users/me/nameplate` (pessoa (perfil.editar)): Envia a imagem da sua faixa. A faixa é a imagem atrás do nome nas listas. Enviar já passa a usá-la (modo custom). Até 10 MB.
  - formulário (multipart): `{ file: string /* PNG, JPEG, WebP ou GIF. */, static?: string /* O quadro parado, quando file é um GIF. */ }`
  - devolve 200: `User`
- `DELETE /api/users/me/nameplate` (pessoa (perfil.editar)): Tira a imagem da sua faixa.
  - devolve 200: `User`
- `PUT /api/users/me/nameplate-mode` (pessoa (perfil.editar)): Escolhe a sua faixa. custom só vale depois de enviar uma imagem em /nameplate.
  - corpo: `{ mode: "off" | "banner" | "custom" /* off: sem faixa; banner: usa o seu banner; custom: a imagem enviada. */ }`
  - devolve 200: `User`
- `PUT /api/users/me/profile` (pessoa (perfil.editar)): Muda nome, bio, pronomes, cores, links e estilo do nome. Mande o perfil inteiro: campo que não veio fica vazio. Só name_style e profile_theme ficam como estão se não vierem.
  - corpo: `{ banner_color?: string /* #rrggbb. */, bio?: string /* até 190 letras. Sobre mim. */, display_name: string /* até 32 letras */, links?: { url: string /* até 256 letras. http ou https. */ }[] /* até 5. Sem repetir. */, name_style?: { colors?: string[] /* até 2. #rrggbb. gradient, flow e shadow3d pedem 2; neon, toon, pop e glow, 1; rainbow, fire e chrome, nenhuma; nos outros é opcional. */, effect: "solid" | "gradient" | "neon" | "toon" | "pop" | "rainbow" | "pulse" | "flow" | "glow" | "glitch" | "fire" | "wave" | "shimmer" | "sparkle" | "typewriter" | "chrome" | "shadow3d", font: "default" | "tempo" | "sakura" | "jellybean" | "modern" | "medieval" | "bit8" | "vampyre" | "handwritten" | "slab" | "condensed" | "mono" | "retro" | "pixel" | "terminal" | "script" | "elegant" | "gothic" | "space" | "rounded" | "soft" | "marquee" | "arcade" | "disco" | "cartoon" | "scifi" | "horror" } /* Vai inteiro. */, profile_theme?: { background: "default" | "solid" | "gradient" | "pride", background_angle?: integer /* de 0 até 360. Em graus; padrão 180. */, background_colors?: string[] /* até 2. #rrggbb. solid leva 1; gradient, 2; os outros, nenhuma. */, border: "none" | "solid" | "neon" | "rainbow" | "gradient", border_animation?: "default" | "static" | "pulse" | "spin", border_colors?: string[] /* até 2. #rrggbb. solid e neon levam 1; gradient, 2; as outras, nenhuma. */, border_width?: integer /* de 0 até 6. Padrão 2. */, effect: "none" | "particles" | "sparkles" | "snow" | "fire" | "matrix" | "glitch" | "storm" | "galaxy" | "aurora" | "hearts" | "confetti" | "synthwave" | "rain" | "fireflies" | "sakura" | "leaves" | "bubbles" | "ocean" | "meteors" | "fog" | "sunbeams" | "lava" | "money" | "clouds" | "hexagons" | "pixels" | "bunting" | "fireworks", effect_area?: "full" | "banner", effect_color?: string /* #rrggbb. */, effect_color2?: string /* #rrggbb; a segunda cor da mistura duo. */, effect_density?: integer /* de 0 até 100. Padrão 50. */, effect_direction?: "default" | "up" | "down" | "left" | "right", effect_glow?: integer /* de 0 até 100. Padrão 0. */, effect_opacity?: integer /* de 0 até 100. Padrão 100. */, effect_palette?: "single" | "duo" | "rainbow", effect_size?: integer /* de 0 até 100. Padrão 50. */, effect_speed?: integer /* de 0 até 100. Padrão 50. */, texture?: "none" | "grain" | "dots" | "lines" | "grid" } /* O visual do cartão de perfil. Vai inteiro: ajuste que não veio volta ao padrão. */, pronouns?: string /* até 40 letras */, status_text?: string /* até 128 letras. A nota do perfil. */ }`
  - devolve 200: `User`
- `PUT /api/users/me/status` (bot ou pessoa (perfil.editar)): Muda o seu status.
  - corpo: `{ status: "online" | "idle" | "dnd" | "invisible" }`
  - devolve 200: `User`
- `PUT /api/users/me/status-text` (pessoa (perfil.editar)): Muda a nota do seu perfil. Texto vazio limpa a nota. A música da nota (note_music) fica como está: ela só muda pelo app.
  - corpo: `{ status_text: string /* até 128 letras. A nota do perfil. */ }`
  - devolve 200: `User`
- `GET /api/users/{id}/badges` (bot ou pessoa (perfil.ler)): Lista as insígnias de alguém. Só as que a pessoa já ganhou. Nas suas (self true), cada uma traz também value, progress, next_threshold, next_tier_name e next_at, as datas vêm com a hora, e streak traz longest e at_risk.
  - devolve 200: `{ badges: PublicBadge[], hidden_remaining: integer, self: boolean, streak?: PublicStreak | null, user_id: string }`
- `GET /api/users/{id}/profile` (bot ou pessoa (perfil.ler)): Mostra o perfil de alguém. Sem amizade nem servidor em comum, username vem vazio. note_music é a música da nota (o trecho, o nome e a duração em milissegundos); ausente, a nota não tem música.
  - devolve 200: `PublicProfile`

### Tópicos e fóruns

- `GET /api/channels/{channelId}/topics` (bot ou pessoa (mensagens.ler)): Lista os tópicos de um canal. Do mais movimentado agora para o mais parado. Sem next_cursor, acabou. Os arquivados pedem Ver histórico; sem ela, a lista vem vazia.
  - busca: `{ status?: "active" | "archived" /* Padrão active. */, cursor?: string /* O next_cursor da página anterior. */, limit?: integer /* Padrão 25; acima de 50, volta a 25. */ }`
  - devolve 200: `PaginaDeTopicos`
- `POST /api/channels/{channelId}/topics` (bot ou pessoa (mensagens.enviar)): Abre um tópico num canal. Só em canal de texto; num fórum, publique um post. O id do tópico vale como channelId para ler e mandar mensagens nele. Se a mensagem já tem um tópico, responde 409 (topic_exists) com ele em topic. Até 20 tópicos e posts novos a cada 10 minutos. Conta no limite de 5 mensagens a cada 5 segundos por canal.
  - corpo: `{ auto_archive_minutes?: 60 | 1440 | 4320 | 10080 /* Minutos parado até sair da lista de ativos: 1 hora, 1, 3 ou 7 dias. */, name: string /* até 100 letras */, source_message_id?: string /* A mensagem do canal que abre o tópico. */ }`
  - devolve 201: `Topic`
- `GET /api/forums/{channelId}` (bot ou pessoa (mensagens.ler)): Mostra as opções e as etiquetas de um fórum.
  - devolve 200: `Settings`
- `PUT /api/forums/{channelId}` (bot ou pessoa (servidores.gerenciar)): Muda as opções e as etiquetas de um fórum. Pede Gerenciar canais. Troca tudo: campo que não veio volta ao padrão, e etiqueta que não veio é apagada. Mande o id das que ficam.
  - corpo: `{ default_sort?: "activity" | "created" /* Sem ele, activity. */, guidelines?: string /* até 1000 letras. As diretrizes do fórum. */, require_tag?: boolean /* Todo post precisa de uma etiqueta. */, tags?: { emoji?: string /* Um emoji (👍) ou, do servidor, <:id_do_emoji>. */, id?: string /* O da etiqueta que já existe; sem ele, cria outra. */, name: string /* até 20 letras. Não pode repetir. */ }[] /* até 20 */ }`
  - devolve 200: `Settings`
- `POST /api/forums/{channelId}/attachments` (bot ou pessoa (mensagens.enviar)): Envia um arquivo para um post do fórum. Mande o id em attachment_ids no post.
  - formulário (multipart): `{ file: string /* Até 100 MB. Acima de 25 MB, no máximo 20 por dia, e imagem vira arquivo para baixar. Fotos e vídeos são guardados sem o local e os dados da câmera. */ }`
  - devolve 201: `Anexo`
- `GET /api/forums/{channelId}/posts` (bot ou pessoa (mensagens.ler)): Lista os posts de um fórum. Os fixados vêm em pinned, só na primeira página. Use o cursor com o mesmo sort. Sem Ver histórico, a lista vem vazia. O bot precisa ter a leitura de mensagens ligada neste servidor.
  - busca: `{ sort?: "activity" | "created" /* Padrão activity, mesmo que o fórum tenha outra ordem. */, tag?: string /* Id de uma etiqueta. */, q?: string /* Parte do título. */, cursor?: string /* O next_cursor da página anterior. */, limit?: integer /* Padrão 25; acima de 50, volta a 25. */ }`
  - devolve 200: `PaginaDoForum`
- `POST /api/forums/{channelId}/posts` (bot ou pessoa (mensagens.enviar)): Publica um post num fórum. Precisa de content, um anexo, uma figurinha ou um GIF. Não aceita embeds nem components: mande depois, com o id do post como channelId. Até 20 tópicos e posts novos a cada 10 minutos. Conta no limite de 5 mensagens a cada 5 segundos por canal.
  - corpo: `{ attachment_ids?: string[] /* Ids de arquivos já enviados em /attachments deste fórum. */, content?: string /* até 4000 letras. O texto, com a formatação do chat. */, gif_url?: string, mention_role_ids?: string[] /* Cargos que o texto menciona com @. */, sticker_id?: string /* Figurinha do servidor. */, tag_ids?: string[] /* até 5. Etiquetas do fórum. */, title: string /* até 100 letras */ }`
  - devolve 201: `Post`
- `GET /api/servers/{id}/topics` (bot ou pessoa (mensagens.ler)): Lista os tópicos ativos dos canais que você vê; dos fóruns, só os que você segue. Traz os tópicos ativos de todos os canais de texto que você vê e, dos fóruns, só os posts que você segue. Até 200.
  - devolve 200: `{ topics: Topic[] }`
- `GET /api/topics/{id}` (bot ou pessoa (mensagens.ler)): Mostra um tópico.
  - devolve 200: `Topic`
- `PATCH /api/topics/{id}` (bot ou pessoa (mensagens.enviar)): Muda o nome, fecha, reabre, fixa ou marca um tópico. Campo que não veio fica como está; tag_ids troca a lista inteira e só vale em post de fórum. Quem criou muda tudo, menos pinned; o resto pede Gerenciar mensagens. Fechado por quem tem essa permissão, só quem a tem reabre.
  - corpo: `{ auto_archive_minutes?: 60 | 1440 | 4320 | 10080 /* Minutos parado até sair da lista de ativos: 1 hora, 1, 3 ou 7 dias. */, closed?: boolean /* true fecha; false reabre. */, name?: string /* até 100 letras */, pinned?: boolean /* Só em post de fórum. */, tag_ids?: string[] /* até 5. Etiquetas do fórum. */ }`
  - devolve 200: `Topic`
- `DELETE /api/topics/{id}` (bot ou pessoa (mensagens.enviar)): Apaga um tópico. Pede Gerenciar mensagens, até no tópico que você criou. Apaga também as mensagens dele.
  - devolve 200: `{ message: string }`
- `GET /api/topics/{id}/members` (bot ou pessoa (mensagens.ler)): Lista quem participa de um tópico.
  - devolve 200: `{ user_ids: string[] }`
- `PUT /api/topics/{id}/members/me` (bot ou pessoa (mensagens.enviar)): Segue um tópico.
  - devolve 200: `Topic`
- `DELETE /api/topics/{id}/members/me` (bot ou pessoa (mensagens.enviar)): Deixa de seguir um tópico. Escrever no tópico ou ser mencionado nele faz seguir de novo.
  - devolve 200: `Topic`

### Formatos

- `AccessView`: `{ configure: boolean, create: boolean, delete: boolean, edit: boolean, owner: boolean }`
- `AdminView`: `{ channel_ids: string[], enabled: boolean, message: string, questions: Question[], role_problems: { [chave]: string }, rules: string[], rules_version: integer }`
- `Anexo`: `{ content_type: string, duration_ms?: integer | null, filename: string, height?: integer | null, id: string, kind: string, size_bytes: integer, width?: integer | null }`
- `Art`: `{ angle?: integer, animated?: boolean, colors?: string[], image: string, preset: string }`
- `Autor`: `{ avatar_decoration_url?: string | null, avatar_url?: string | null, display_name: string, id: string, is_bot?: boolean, name_style: Style, username: string }`
- `AutorDaInteracao`: `{ display_name: string, id: string, username: string }`
- `AutorDoEmbed`: `{ icon_url?: string, name: string, proxy_icon_url?: string, url?: string }`
- `Ban`: `{ avatar_url?: string | null, banned_by?: string | null, created_at: string, display_name: string, reason?: string | null, server_id: string, user_id: string, username: string }`
- `Bot`: `{ accent_color: string | null, avatar_url: string | null, banner_url: string | null, bio: string, created_at: string, default_permissions: integer, description: string, id: string, interactions_disabled_at: string | null, interactions_error: string | null, interactions_url: string | null, listing: string, listing_note: string | null, name: string, owner: Owner | null, owner_id: string | null, public_key: string, reads_messages: boolean, server_count: integer, suspended: boolean, updated_at: string, username: string, verified: boolean, visibility: string }`
- `BotPublico`: `{ accent_color: string | null, avatar_url: string | null, banner_url: string | null, bio: string, created_at: string, default_permissions: integer, description: string, id: string, name: string, owner: Owner | null, reads_messages: boolean, server_count: integer, username: string, verified: boolean, visibility: string }`
- `CallInvite`: `{ call_id: string, channel_id: string, channel_name?: string, server_id?: string | null, server_name?: string }`
- `CampoDeModal`: `{ id: string /* até 100 letras */, label: string /* até 45 letras */, max_length?: integer /* de 1 até 4000 */, placeholder?: string /* até 100 letras */, required?: boolean, style?: "short" | "long" /* short é uma linha; long, várias. */ }`
- `CampoDoEmbed`: `{ inline: boolean, name: string, value: string }`
- `Canal`: `{ age_restricted: boolean, allow_view_once: boolean, category_id?: string | null, created_at: string, created_by: string, disappearing_seconds: integer | null, id: string, is_system: boolean, managed: boolean, name: string, overwrites: Overwrite[], parent_id?: string | null, position: integer, server_id: string, slowmode_seconds: integer, system_kind: string | null, type: string, updated_at: string, user_limit: integer }`
- `Card`: `{ created_at?: string | null, icon_url?: string | null, is_member: boolean, locked: boolean, member_count: integer, name?: string, online_count: integer, profile?: Profile | null, server_id?: string }`
- `Cargo`: `{ auto_assign: boolean, bot_id?: string | null, color: integer | null, color_secondary: integer | null, color_style: string, created_at: string, hoist: boolean, icon_emoji: string | null, icon_url: string | null, id: string, is_default: boolean, is_system: boolean, mentionable: boolean, name: string, permissions: integer, position: integer, server_id: string, updated_at: string }`
- `Castigo`: `{ connect_until: string | null, listen_until: string | null, server_id: string, speak_until: string | null, user_id: string }`
- `Category`: `{ id: string, name: string, overwrites: Overwrite[], position: integer }`
- `Change`: `{ after?: any, before?: any, field: string }`
- `ChannelData`: `{ channel: Canal, server_id: string }`
- `ChannelDeleteData`: `{ channel_id: string, server_id: string }`
- `Check`: `{ available: boolean, name: string, reason?: string }`
- `Comando`: `{ description: string, name: string, options: OpcaoDoComando[] }`
- `ComandoUsado`: `{ name: string, options: { [chave]: any } }`
- `Componente`: `{ custom_id?: string, disabled?: boolean, emoji?: string, label?: string, max_values?: integer | null, min_values?: integer | null, options?: OpcaoDaLista[], placeholder?: string, style?: integer, type: integer, url?: string }`
- `ComponenteUsado`: `{ custom_id: string, kind: string, values: string[] }`
- `ConferenciaDasRegras`: `{ errors: Problema[], valid: boolean, warnings: Problema[] }`
- `Conversation`: `{ created_at: string, disappearing_seconds: integer | null, icon_url?: string | null, id: string, name: string, owner_id?: string | null, type: string, updated_at: string, user_a_id?: string, user_b_id?: string }`
- `Creator`: `{ display_name: string, id: string }`
- `Detail`: `{ created_at: string, disappearing_seconds: integer | null, icon_url?: string | null, id: string, members: OtherUser[], name: string, owner_id?: string | null, type: string, updated_at: string, user_a_id?: string, user_b_id?: string }`
- `Embed`: `{ author?: AutorDoEmbed | null, color?: integer | null, description?: string, fields?: CampoDoEmbed[], footer?: RodapeDoEmbed | null, image?: ImagemDoEmbed | null, thumbnail?: ImagemDoEmbed | null, timestamp?: string, title?: string, url?: string }`
- `Emoji`: `{ content_type: string, created_at: string, id: string, name: string, server_id: string, size_bytes: integer, uploader_id: string }`
- `Enquete`: `{ allow_multiselect: boolean, answers: PollAnswer[], ended_at?: string | null, expires_at: string, question: string, total_voters: integer }`
- `Entry`: `{ action: string, actor_avatar_url: string | null, actor_id: string, actor_name: string, changes: Change[], channel_id: string, channel_name: string, created_at: string, id: integer, reason: string, target_id: string, target_name: string, target_type: string }`
- `Erro`: `{ code?: string /* Código estável, para o programa decidir. */, error: string /* O que houve, para gente ler. */, errors?: { message: string, path: string }[] /* Um item por campo errado (invalid_message). */, retry_after?: integer /* Segundos até poder tentar de novo (429). */, scope?: string /* O escopo que falta (missing_scope). */ }`
- `Escolha`: `{ name: string, value: any }`
- `EtiquetaDoForum`: `{ emoji: string, id: string, name: string }`
- `Event`: `{ banner_id: string | null, canceled_at?: string | null, created_at: string, created_by: string | null, description: string, duration_minutes: integer, finished_at?: string | null, game_name: string | null, going_count: integer, id: string, my_rsvp: boolean | null, next_start_at: string, occurrences_done: integer, recurrence: string, recurrence_count: integer | null, recurrence_until: string | null, reminder_offsets: integer[], scope: string, server_id: string, starts_at: string, text_channel_id: string | null, title: string, voice_channel_id: string | null }`
- `Eventos`: `{ channel.create?: ChannelData, channel.delete?: ChannelDeleteData, channel.update?: ChannelData, interaction.create?: Interacao, member.join?: MemberData, member.leave?: MemberLeaveData, member.update?: MemberData, message.create?: MessageData, message.delete?: MessageDeleteData, message.update?: MessageData, reaction.add?: ReactionData, reaction.remove?: ReactionData, ready?: Ready, role.create?: RoleData, role.delete?: RoleDeleteData, role.update?: RoleData, server.join?: ServerData, server.leave?: ServerLeaveData, server.update?: ServerData }`
- `ForwardedFrom`: `{ author_id: string, author_name: string, author_username?: string, channel_id?: string | null, channel_name?: string, conversation_id?: string | null, created_at: string, message_id: string, server_id?: string | null, server_name?: string }`
- `ForwardResult`: `{ comment?: Mensagem | null, message: Mensagem | null }`
- `ForwardTargetChannel`: `{ age_restricted?: boolean, id: string, name: string }`
- `ForwardTargetServer`: `{ channels: ForwardTargetChannel[], icon_url?: string, id: string, name: string }`
- `FundoDoServidor`: `{ custom?: FundoFeitoAMao | null, dim: integer, image: string, starter: string }`
- `FundoFeitoAMao`: `{ angle?: integer, blur?: integer, border?: string, colors?: string[], position?: string, text?: string }`
- `Game`: `{ app_id?: integer, icon_hash?: string, name: string }`
- `GifMetadata`: `{ height?: integer, preview_url?: string, width?: integer }`
- `Going`: `{ display_name: string, user_id: string, username: string }`
- `ImagemDoEmbed`: `{ proxy_url?: string, url: string }`
- `Instalacao`: `{ bot: BotPublico, installed_at: string, installed_by: string | null, permissions: integer, reads_messages: boolean, role_id: string | null }`
- `Interacao`: `{ bot_id: string, channel_id?: string, command?: ComandoUsado | null, component?: ComponenteUsado | null, conversation_id?: string, id: string, member: MembroDaInteracao | null, message: MensagemDaInteracao | null, modal?: ModalEnviado | null, server_id?: string, token: string, type: string, user: QuemUsou }`
- `InteracaoDaMensagem`: `{ command?: string, id?: string, user: AutorDaInteracao }`
- `LastMessage`: `{ author_id: string, content: string, created_at: string, id: string }`
- `Layout`: `{ categories: Category[], channels: Placement[], revision: string }`
- `Linha`: `{ components: Componente[], type: integer }`
- `Link`: `{ code: string, created_at: string, created_by: string, creator_name: string, expires_at: string | null, id: string, max_uses: integer, uses: integer }`
- `MemberData`: `{ member: Membro, server_id: string }`
- `MemberLeaveData`: `{ server_id: string, user_id: string }`
- `Membro`: `{ avatar_decoration_id?: string | null, avatar_decoration_url?: string | null, avatar_url?: string | null, display_name: string, is_bot: boolean, joined_at: string, member_profile?: Overrides | null, name_style: Style, nameplate_url?: string | null, nickname: string | null, role: string, role_ids: string[], server_id: string, updated_at: string, user_id: string, username: string }`
- `MembroDaInteracao`: `{ nickname: string | null, permissions: integer, role_ids: string[] }`
- `MencoesPermitidas`: `{ parse?: ("users" | "roles" | "everyone")[] /* Quem o texto pode avisar. Sem o campo, só pessoas; [] não avisa ninguém. roles e everyone ainda pedem a permissão. */ }`
- `Mensagem`: `{ attachments?: Anexo[], author?: Autor | null, author_id: string, call_invite?: CallInvite | null, channel_id?: string | null, components?: Linha[], content: string, content_is_fallback?: boolean, conversation_id?: string | null, created_at: string, deleted_sticker_name?: string | null, edited_at?: string | null, embeds?: Embed[], embeds_suppressed?: boolean, expires_at?: string | null, forwarded_from?: ForwardedFrom | null, gif_metadata?: GifMetadata | null, gif_url?: string | null, id: string, interaction?: InteracaoDaMensagem | null, mention_everyone: string | null, mention_roles: RoleMention[], pinned_at?: string | null, poll?: Enquete | null, reactions?: ReactionSummary[], reply_to?: ReplyPreview | null, reply_to_id?: string | null, sticker?: StickerPreview | null, sticker_id?: string | null, suppress_mentions?: boolean, system_kind?: string | null, topic?: TopicCard | null, tts?: boolean, tts_voice_channel_id?: string | null, view_once?: ViewOnceMedia | null, webhook_id?: string | null }`
- `MensagemDaInteracao`: `{ attachments?: Anexo[], author?: Autor | null, author_id: string, call_invite?: CallInvite | null, channel_id?: string | null, components?: Linha[], content: string, content_is_fallback?: boolean, conversation_id?: string | null, created_at: string, deleted_sticker_name?: string | null, edited_at?: string | null, embeds?: Embed[], embeds_suppressed?: boolean, ephemeral?: boolean, expires_at?: string | null, forwarded_from?: ForwardedFrom | null, gif_metadata?: GifMetadata | null, gif_url?: string | null, id: string, interaction?: InteracaoDaMensagem | null, mention_everyone: string | null, mention_roles: RoleMention[], pinned_at?: string | null, poll?: Enquete | null, reactions?: ReactionSummary[], reply_to?: ReplyPreview | null, reply_to_id?: string | null, sticker?: StickerPreview | null, sticker_id?: string | null, suppress_mentions?: boolean, system_kind?: string | null, topic?: TopicCard | null, tts?: boolean, tts_voice_channel_id?: string | null, view_once?: ViewOnceMedia | null, webhook_id?: string | null }`
- `MessageData`: `{ channel_id?: string, conversation_id?: string, message: Mensagem, parent_id?: string, server_id?: string }`
- `MessageDeleteData`: `{ channel_id?: string, conversation_id?: string, message_id: string, server_id?: string }`
- `ModalEnviado`: `{ custom_id: string, values: { [chave]: string } }`
- `MutualServer`: `{ icon_url?: string | null, id: string, name: string }`
- `Name`: `{ changes_left: integer, name: string, retry_at?: string | null }`
- `NicknameEvent`: `{ nickname: string | null, server_id: string, user_id: string }`
- `NoteMusic`: `{ duration_ms: integer, title: string, url: string }`
- `NovaLinha`: `{ components: (NovoBotao | NovaLista)[] /* até 5. De 1 a 5 botões, ou uma lista sozinha. */, type: 1 }`
- `NovaLista`: `{ custom_id: string /* até 100 letras */, disabled?: boolean, max_values?: integer /* de 1 até 25. Padrão 1. */, min_values?: integer /* de 0 até 25. Padrão 1. */, options: { default?: boolean, description?: string /* até 100 letras */, emoji?: string, label: string /* até 100 letras */, value: string /* até 100 letras */ }[] /* até 25 */, placeholder?: string /* até 150 letras */, type: 3 }`
- `NovoBotao`: `{ custom_id?: string /* até 100 letras. Volta no evento do clique; único na mensagem. Obrigatório nos estilos 1 a 4. */, disabled?: boolean, emoji?: string /* Um emoji: "🎉". */, label?: string /* até 80 letras. Obrigatório sem emoji. */, style?: integer /* de 1 até 5. 1 azul, 2 cinza, 3 verde, 4 vermelho, 5 link. Sem o campo, 1. */, type: 2, url?: string /* Obrigatório no estilo 5. */ }`
- `NovoComando`: `{ description: string /* até 100 letras */, name: string /* até 32 letras. De 1 a 32 letras minúsculas, números, - ou _. */, options?: ({ choices?: ({ name: string /* até 100 letras */, value: string | number })[] /* até 25. Escolhas prontas (string, integer e number). */, description: string /* até 100 letras */, max?: number /* O maior valor; em string, o maior tamanho. */, min?: number /* O menor valor; em string, o menor tamanho. */, name: string /* até 32 letras */, required?: boolean, type: "string" | "integer" | "number" | "boolean" | "user" | "channel" | "role" })[] /* até 25 */ }`
- `NovoEmbed`: `{ author?: { icon_url?: string, name: string /* até 256 letras */, url?: string }, color?: integer | string /* Inteiro ou "#rrggbb". */, description?: string /* até 4096 letras. Aceita a formatação do chat e [texto](https://endereço). */, fields?: { inline?: boolean /* Lado a lado. */, name: string /* até 256 letras */, value: string /* até 1024 letras */ }[] /* até 25 */, footer?: { icon_url?: string, text: string /* até 2048 letras */ }, image?: { url: string /* https://, ou attachment://nome num webhook com arquivo. */ } /* Imagem grande. */, thumbnail?: { url: string } /* Imagem pequena, no canto. */, timestamp?: string /* Data em ISO 8601. */, title?: string /* até 256 letras */, url?: string /* Link do título. */ }`
- `OpcaoDaLista`: `{ default?: boolean, description?: string, emoji?: string, label: string, value: string }`
- `OpcaoDoComando`: `{ choices?: Escolha[], description: string, max?: number | null, min?: number | null, name: string, required?: boolean, type: string }`
- `Option`: `{ id: string, role_ids: string[], text: string }`
- `Origin`: `{ official?: boolean, private?: boolean, server_icon_url?: string | null, server_name?: string }`
- `OtherUser`: `{ avatar_decoration_id?: string | null, avatar_decoration_url?: string | null, avatar_url?: string | null, display_name: string, id: string, is_bot?: boolean, name_style: Style, nameplate_url?: string | null, username: string }`
- `Overrides`: `{ avatar_decoration_id?: string | null, avatar_decoration_url?: string | null, avatar_url?: string | null, banner_color?: string | null, banner_url?: string | null, bio?: string | null, links?: ProfileLink[] | null, name_style?: Style | null, nameplate_mode?: string | null, nameplate_url?: string | null, note_music?: NoteMusic | null, profile_theme?: Theme | null, pronouns?: string | null, status_text?: string | null }`
- `Overwrite`: `{ allow: integer, channel_id: string, deny: integer, target_id: string, target_type: string }`
- `Owner`: `{ display_name: string, id: string }`
- `PaginaDaAuditoria`: `{ entries: Entry[], next_before: integer | null }`
- `PaginaDeTopicos`: `{ next_cursor?: string, topics: Topic[] }`
- `PaginaDoForum`: `{ next_cursor?: string, pinned: Post[], posts: Post[] }`
- `Pending`: `{ avatar_url: string | null, conduct_records: integer, created_at: string, display_name: string, id: string, user_id: string, username: string }`
- `PendingRequest`: `{ avatar_decoration_id?: string | null, avatar_decoration_url?: string | null, avatar_url?: string | null, created_at: string, direction: string, display_name: string, name_style: Style, nameplate_url?: string | null, user_id: string, username: string }`
- `PinnedMessage`: `{ attachments?: Anexo[], author?: Autor | null, author_id: string, call_invite?: CallInvite | null, channel_id?: string | null, components?: Linha[], content: string, content_is_fallback?: boolean, conversation_id?: string | null, created_at: string, deleted_sticker_name?: string | null, edited_at?: string | null, embeds?: Embed[], embeds_suppressed?: boolean, expires_at?: string | null, forwarded_from?: ForwardedFrom | null, gif_metadata?: GifMetadata | null, gif_url?: string | null, id: string, interaction?: InteracaoDaMensagem | null, mention_everyone: string | null, mention_roles: RoleMention[], pinned_at: string, pinned_by?: Autor | null, pinned_by_id?: string | null, poll?: Enquete | null, reactions?: ReactionSummary[], reply_to?: ReplyPreview | null, reply_to_id?: string | null, sticker?: StickerPreview | null, sticker_id?: string | null, suppress_mentions?: boolean, system_kind?: string | null, topic?: TopicCard | null, tts?: boolean, tts_voice_channel_id?: string | null, view_once?: ViewOnceMedia | null, webhook_id?: string | null }`
- `Placement`: `{ category_id: string | null, channel_id: string, position: integer, synced: boolean }`
- `Plugin`: `{ author_id: string, author_username: string, created_at: string, description: string, icon: string, id: string, link_enabled: boolean, live_version: integer, name: string, panel_url: string, permissions: string[], review_note: string | null, review_version: integer | null, source: string, status: string, updated_at: string, version: integer }`
- `PollAnswer`: `{ answer_id: integer, count: integer, emoji?: string | null, image_url?: string | null, me_voted: boolean, text: string }`
- `Post`: `{ archived: boolean, author: Autor | null, auto_archive_minutes: integer, created_at: string, id: string, image: Anexo | null, joined?: boolean | null, last_activity_at: string, locked: boolean, member_count: integer, message_count: integer, name: string, owner_id: string, parent_id: string, pinned: boolean, preview: string, server_id: string, source_message_id: string | null, tag_ids: string[] }`
- `Problema`: `{ message: string, path: string }`
- `Profile`: `{ banner: Art, description: string, games: Game[], private: boolean, strip: Art, tag: Tag | null, theme: FundoDoServidor, traits: Trait[] }`
- `ProfileLink`: `{ url: string }`
- `PublicBadge`: `{ category: string, description: string, name: string, rarity: string, tier: integer, tier_name: string, tiers: PublicTier[], unit: string, unlocked_at: string, value?: integer }`
- `PublicProfile`: `{ avatar_decoration_id?: string | null, avatar_decoration_url?: string | null, avatar_url?: string | null, banner_color?: string | null, banner_url?: string | null, bio: string, created_at: string, display_name: string, id: string, is_bot: boolean, links: ProfileLink[], name_style: Style, nameplate_url?: string | null, note_music?: NoteMusic | null, profile_theme: Theme, pronouns: string, relationship?: string, status: string, status_text: string, username: string }`
- `PublicStreak`: `{ current: integer }`
- `PublicTier`: `{ name: string, rarity: string, threshold: integer, tier: integer, unlocked_at?: string }`
- `QuemUsou`: `{ display_name: string, id: string, username: string }`
- `Question`: `{ id: string, multiple: boolean, options: Option[], required: boolean, text: string }`
- `ReactionData`: `{ channel_id?: string, conversation_id?: string, emoji: string, message_id: string, server_id?: string, user_id: string }`
- `ReactionSummary`: `{ count: integer, emoji: string, super_user_ids?: string[], user_ids: string[] }`
- `Ready`: `{ bot: Bot, servers: ServidorDoBot[] }`
- `ReplyPreview`: `{ author?: Autor | null, author_id: string, content: string, id: string }`
- `Resolved`: `{ deleted?: boolean, id: string, name: string, origin?: Origin | null }`
- `ResolvedSet`: `{ emojis: Resolved[], stickers: Resolved[] }`
- `RodapeDoEmbed`: `{ icon_url?: string, proxy_icon_url?: string, text: string }`
- `RoleData`: `{ role: Cargo, server_id: string }`
- `RoleDeleteData`: `{ role_id: string, server_id: string }`
- `RoleMention`: `{ handle: string, id: string }`
- `SearchPage`: `{ limit: integer, offset: integer, results: SearchResult[], total: integer, total_capped: boolean }`
- `SearchResult`: `{ attachments?: Anexo[], author?: Autor | null, author_id: string, call_invite?: CallInvite | null, channel_id?: string | null, channel_name?: string | null, components?: Linha[], content: string, content_is_fallback?: boolean, conversation_id?: string | null, created_at: string, deleted_sticker_name?: string | null, edited_at?: string | null, embeds?: Embed[], embeds_suppressed?: boolean, expires_at?: string | null, forwarded_from?: ForwardedFrom | null, gif_metadata?: GifMetadata | null, gif_url?: string | null, id: string, interaction?: InteracaoDaMensagem | null, mention_everyone: string | null, mention_roles: RoleMention[], pinned_at?: string | null, poll?: Enquete | null, reactions?: ReactionSummary[], reply_to?: ReplyPreview | null, reply_to_id?: string | null, sticker?: StickerPreview | null, sticker_id?: string | null, suppress_mentions?: boolean, system_kind?: string | null, topic?: TopicCard | null, topic_parent_id?: string | null, tts?: boolean, tts_voice_channel_id?: string | null, view_once?: ViewOnceMedia | null, webhook_id?: string | null }`
- `SelfOverrides`: `{ avatar_decoration_id?: string | null, avatar_decoration_url?: string | null, avatar_url?: string | null, banner_color?: string | null, banner_url?: string | null, bio?: string | null, links?: ProfileLink[] | null, name_style?: Style | null, nameplate_custom_url?: string | null, nameplate_mode?: string | null, nameplate_url?: string | null, note_music?: NoteMusic | null, profile_theme?: Theme | null, pronouns?: string | null, status_text?: string | null }`
- `ServerData`: `{ server: Servidor, server_id: string }`
- `ServerEmojis`: `{ emojis: Emoji[], server_icon_url?: string | null, server_id: string, server_name: string }`
- `ServerInvite`: `{ created_at: string, id: string, invitee_id: string, invitee_username?: string, inviter_id: string, inviter_username?: string, responded_at?: string | null, server_icon_url?: string | null, server_id: string, server_name?: string, status: string }`
- `ServerLeaveData`: `{ server_id: string }`
- `ServerPlugin`: `{ author_id: string, author_username: string, created_at: string, description: string, enabled: boolean, granted: string[], icon: string, id: string, link_enabled: boolean, live_version: integer, name: string, panel_url: string, permissions: string[], review_note: string | null, review_version: integer | null, source: string, status: string, updated_at: string, version: integer }`
- `ServerStickers`: `{ server_icon_url?: string | null, server_id: string, server_name: string, stickers: Sticker[] }`
- `Servidor`: `{ created_at: string, icon_url: string, id: string, name: string, official?: boolean, owner_id: string, primary_channel_id?: string | null, suspended_at: string | null, suspended_reason: string, updated_at: string }`
- `ServidorDoBot`: `{ icon_url: string, id: string, name: string, owner_id: string, permissions: integer, reads_messages: boolean }`
- `Settings`: `{ channel_id: string, default_sort: string, guidelines: string, require_tag: boolean, tags: EtiquetaDoForum[] }`
- `Sticker`: `{ content_type: string, created_at: string, id: string, name: string, server_id: string, size_bytes: integer, uploader_id: string, uploader_name?: string }`
- `StickerPreview`: `{ content_type: string, id: string, name: string, server_id: string }`
- `Style`: `{ colors: string[], effect: string, font: string }`
- `Summary`: `{ created_at: string, disappearing_seconds: integer | null, icon_url?: string | null, id: string, last_message?: LastMessage | null, members: OtherUser[], name: string, other_user?: OtherUser | null, owner_id?: string | null, type: string, unread_count: integer, updated_at: string, user_a_id?: string, user_b_id?: string }`
- `Tag`: `{ badge: string, color: string, name: string, server_id: string }`
- `Target`: `{ icon_url: string | null, id: string, installed: boolean, name: string, permissions: integer }`
- `Theme`: `{ background: string, background_angle: integer, background_colors: string[], border: string, border_animation: string, border_colors: string[], border_width: integer, effect: string, effect_area: string, effect_color: string, effect_color2: string, effect_density: integer, effect_direction: string, effect_glow: integer, effect_opacity: integer, effect_palette: string, effect_size: integer, effect_speed: integer, texture: string }`
- `Topic`: `{ archived: boolean, auto_archive_minutes: integer, created_at: string, id: string, joined?: boolean | null, last_activity_at: string, locked: boolean, member_count: integer, message_count: integer, name: string, owner_id: string, parent_id: string, pinned: boolean, server_id: string, source_message_id: string | null, tag_ids: string[] }`
- `TopicCard`: `{ archived: boolean, id: string, last_activity_at: string, locked: boolean, message_count: integer, name: string }`
- `Trait`: `{ emoji: string, text: string }`
- `User`: `{ avatar_decoration_id?: string | null, avatar_decoration_url?: string | null, avatar_url?: string | null, banner_color?: string | null, banner_url?: string | null, bio: string, created_at: string, display_name: string, entrance_sound_url?: string | null, exit_sound_url?: string | null, id: string, is_bot?: boolean, links: ProfileLink[], live_sound_url?: string | null, name_style: Style, nameplate_url?: string | null, note_music?: NoteMusic | null, profile_theme: Theme, pronouns: string, status: string, status_text: string, updated_at: string, username: string }`
- `Version`: `{ created_at: string, description: string, html?: string, icon: string, name: string, permissions: string[], size: integer, version: integer }`
- `View`: `{ can_change_nickname: boolean, has_profile: boolean, nickname: string | null, profile: SelfOverrides, server_id: string, user_id: string }`
- `ViewOnceMedia`: `{ gone: boolean, id: string, kind: string, recipient_count: integer, recipient_ids: string[], viewer_ids: string[] }`
- `Webhook`: `{ avatar_url: string | null, channel_id: string, created_at: string, created_by: Creator | null, id: string, last_used_at: string | null, name: string, path: string, server_id: string, token: string }`
