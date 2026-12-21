# Tópicos e canal de fórum: plano

**Objetivo:** tópicos nos canais de texto e canal de fórum (cada post é um tópico
com título, etiquetas e primeira mensagem), no backend, desktop/web e Android.

**Arquitetura:** [ADR 0115](../../adr/0115-topico-como-canal-filho.md). O tópico é
um canal filho: toda rota de `/channels/:id/...` (mensagens, anexos, reações,
enquetes, fixadas) e a sala `channel:<id>` do WebSocket funcionam com o id dele.

## Contrato da API

`Topic`:

```ts
interface Topic {
  id: string; server_id: string; parent_id: string; name: string; owner_id: string
  source_message_id: string | null
  auto_archive_minutes: 60 | 1440 | 4320 | 10080
  archived: boolean          // fechado à mão, ou parado há mais que o prazo
  locked: boolean            // fechado por moderador: só MANAGE_MESSAGES escreve ou reabre
  pinned: boolean            // só post de fórum
  message_count: number      // num post, a primeira mensagem conta (respostas = count - 1)
  member_count: number
  tag_ids: string[]
  last_activity_at: string; created_at: string
  joined?: boolean           // só nas respostas REST e em topic:joined/topic:left
}
```

| Rota | O que faz | Quem pode |
|---|---|---|
| `GET /channels/:channelId/topics?status=active\|archived&cursor=&limit=` | `{topics, next_cursor?}` por atividade | vê o canal (arquivados: também lê o histórico) |
| `POST /channels/:channelId/topics` `{name, source_message_id?, auto_archive_minutes?}` | 201 `Topic`; 409 `topic_exists` com `topic` | `SEND_MESSAGES` no canal de texto |
| `GET /servers/:id/topics` | `{topics}` ativos dos canais que a pessoa vê; de fórum, só os que segue | membro |
| `GET /topics/:id` | `Topic` | vê o canal pai |
| `PATCH /topics/:id` `{name?, closed?, auto_archive_minutes?, pinned?, tag_ids?}` | `Topic` | quem criou e ainda tem `SEND_MESSAGES` (menos `pinned`; nada se `locked`) ou `MANAGE_MESSAGES` |
| `DELETE /topics/:id` | apaga com as mensagens | `MANAGE_MESSAGES` |
| `GET /topics/:id/members` | `{user_ids}` (até 100) | vê |
| `PUT` / `DELETE /topics/:id/members/me` | segue / sai; devolve `Topic` | vê |
| `GET /servers/:id/channels?include=forum`, `GET /servers/:id/categories?include=forum`, `PUT /servers/:id/categories/layout?include=forum` | com os canais `type: "forum"`; sem o parâmetro eles não vêm (a revisão do layout muda com o parâmetro: use nos dois ou em nenhum) | como antes |
| `POST /servers/:id/channels` `{type: "forum", ...}` | cria fórum | `MANAGE_CHANNELS` |
| `GET /forums/:channelId` | `ForumSettings` | vê |
| `PUT /forums/:channelId` `{guidelines, default_sort, require_tag, tags: [{id?, name, emoji}]}` | troca tudo (etiqueta que não veio some) | `MANAGE_CHANNELS` no canal |
| `GET /forums/:channelId/posts?sort=activity\|created&tag=&q=&cursor=&limit=` | `{pinned, posts, next_cursor?}` (`pinned` só na 1ª página) | vê |
| `POST /forums/:channelId/posts` `{title, content, attachment_ids?, tag_ids?, sticker_id?, gif_url?, gif_metadata?, mention_role_ids?}` | 201 `Post` | `SEND_MESSAGES` (+ `ATTACH_FILES`) |
| `POST /forums/:channelId/attachments` | upload de anexo do post que ainda não existe (igual ao do canal) | idem |
| `GET /servers/:id/messages/search?...&topics=1` | inclui mensagens de tópicos; o resultado traz `topic_parent_id` | como antes |

`ForumSettings = {channel_id, guidelines, default_sort: 'activity'|'created', require_tag, tags: {id, name, emoji}[]}`
(20 etiquetas, nome até 20, emoji comum ou `<:id>`; diretrizes até 1000).
`Post = Topic & {author: Author | null, preview: string, image: Attachment | null}`
(até 5 etiquetas por post).

Mensagem de canal traz `topic?: {id, name, message_count, last_activity_at, archived, locked}`
quando abriu um tópico. Só a lista de mensagens traz: num `message:update` o app
mantém o cartão que já tinha.

Erros (`code`): `topic_not_found` 404, `invalid_name`, `invalid_archive`,
`invalid_parent` 400, `message_not_found` 404, `topic_locked` 403,
`missing_permission` 403, `topic_exists` 409, `slowmode` 429 (`retry_after`),
`too_many_topics` 429, `tag_required`, `invalid_tags`, `content_required`,
`invalid_forum_settings` 400.

Eventos do WebSocket (os apps antigos ignoram todos):

| Evento | Payload | Quem recebe |
|---|---|---|
| `message:create`/`update`/`delete`, `channel:pin:*`, reações, enquete, `typing` | os de sempre, com `channel_id` do tópico | só quem está com a sala `channel:<tópico>` aberta |
| `topic:message` | `{channel_id, server_id, message, topic}` | participantes (e marcados por @all, @here ou cargo) sem o tópico aberto: conta não lida e avisa |
| `topic:create`, `topic:update` | `{server_id, parent_id, topic}` | quem vê o canal pai |
| `topic:activity` | igual | quem está com a sala `channel:<pai>` aberta (contagem do cartão e da lista) |
| `topic:delete` | `{server_id, parent_id, topic_id}` | quem vê o canal pai |
| `topic:joined`, `topic:left` | `{server_id, parent_id, topic}` com `joined` | a própria pessoa |
| `forum:channel:create`, `forum:channel:update` | como `channel:create`/`update` | quem vê o fórum (apagar é `channel:delete`) |
| `forum:update` | `{server_id, settings}` | quem vê o fórum |
| `forum:post` | `{server_id, channel_id, post}` | quem vê o fórum: não lida no canal de fórum |

Permissões no app: as do tópico são as do canal pai (sem `CONNECT`); se `locked` e
sem `MANAGE_MESSAGES`, não escreve nem reage. No canal de fórum
`SEND_MESSAGES` quer dizer "criar post".

Push (Android): `type: "mention"`, `channel_id` = tópico, `parent_id` = canal pai.

## Tarefas

- [x] 1. Migrations: `channels.parent_id`, tipos `topic`/`forum`, `topics`, `topic_members`, `forum_settings`, `forum_tags`, `topic_tags`.
- [x] 2. Permissão herdada do pai por índice em memória; hub entrega evento de tópico só a quem interessa.
- [x] 3. Mensagens: cartão na origem, busca com `topics=1`, modo lento, prazo e visualização única do pai.
- [x] 4. `internal/topic`: regras, rotas, acompanhamento das mensagens e push de participante.
- [x] 5. `internal/forum`: ajustes, lista por cursor, criar post.
- [x] 6. Desktop/web, tópicos: store e eventos, painel ao lado, tela cheia, barra lateral, lista, cartão, menu da mensagem.
- [x] 7. Desktop/web, fórum: criar canal, lista de posts, criar post, ajustes, não lidas.
- [x] 8. Android: ver, abrir e responder tópico e post, criar post, notificação.
- [x] 9. Revisão, changelog, `affected-tests pr`.
