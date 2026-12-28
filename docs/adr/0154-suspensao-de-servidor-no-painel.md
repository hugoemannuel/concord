# 0154. Suspender servidor pela tabela `servers` e barrar acesso no snapshot de permissões

- Status: aceito
- Data: 2026-12-28

## Contexto

O Painel do time (`/admin`, [ADR 0097](0097-painel-do-time-em-admin.md)) hoje só lê os servidores: para agir sobre um servidor problemático, o time só consegue apagá-lo (e apenas indiretamente, ao banir o dono por uma denúncia, [ADR 0132](0132-aviso-e-punicao-pela-denuncia.md)). Precisamos de uma suspensão reversível de servidor com motivo visível aos membros, mantendo a opção separada de apagar de vez.

Forças em jogo:

- **Bloqueio uniforme (fail-closed):** um servidor suspenso não pode permitir leitura ou envio de mensagens, entrada em canais de voz, upload de mídia/figurinhas/emojis, edição de cargos/configurações, convites nem entrada de novos membros — nem por HTTP nem por WebSocket. Novas rotas que venham a existir no futuro não podem esquecer de checar a suspensão.
- **Visibilidade controlada:** o servidor **não** deve sumir sem explicação da barra lateral dos membros. Ao clicar nele, todos os membros veem que o servidor foi suspenso e leem o motivo informado pelo time.
- **Tempo real:** clientes já abertos no servidor precisam receber o aviso na hora e sair imediatamente das salas de WebSocket (`server:<id>` e `channel:<id>`). Ao reativar, o acesso volta sem precisar reiniciar o app.
- **Consistência com o repo:** nada de serviço novo na VPS (2 vCPU), sem dependência nova, seguindo o padrão de trava centralizada que o `permission.Snapshot` já usa para regras pendentes ([ADR 0119](0119-boas-vindas-guiadas-do-servidor.md)) e canais 18+ ([ADR 0111](0111-limite-na-voz-e-canal-18.md)).

## Opções consideradas

1. **Checagem por endpoint em cada handler de servidor/canal/mensagem/voz.**
   - *Prós:* controle granular por rota.
   - *Contras:* omissão fácil por erro humano — há dezenas de handlers (`channel`, `message`, `call`, `sticker`, `expression`, `event`, `forum`, `topic`, `bot`, `serverprofile`, `websocket`, etc.). Qualquer rota nova pode deixar o servidor suspenso acessível.
2. **Middleware HTTP global filtrando `/servers/:id/...` e `/channels/:id/...`.**
   - *Prós:* bloqueia rotas HTTP novas sem mexer nos handlers.
   - *Contras:* não cobre WebSocket (`hub.RevalidateServer`, entrada em salas), nem rotas que só recebem `channel_id` ou `message_id` no corpo/parâmetro sem `:serverId` na URL; além disso, precisa de lista de exceções para `GET /servers` e `GET /servers/:id` (que precisam devolver o motivo da suspensão).
3. **Colunas `suspended_at` / `suspended_reason` em `servers` + trava centralizada no `permission.Snapshot` (padrão do repo).**
   - *Prós:* `permission.Service` já é o ponto único de autorização de servidor e canal no monólito (HTTP, WebSocket e `RevalidateServer`) e já carrega a linha de `servers` em `LoadSnapshot`. Adicionar `Suspended bool` ao `Snapshot` e `ErrServerSuspended` (embrulhando `ErrMissingPermission`, com código `"server_suspended"` em `permission.HTTPError`) fecha todas as rotas e salas de uma vez. As únicas exceções naturais (`GET /servers` e `GET /servers/:id`) já leem de `server.Repository`, permitindo devolver `suspended_at` e `suspended_reason` (com `members: []` e `roles: []` quando suspenso) para o app mostrar o aviso.
   - *Contras:* acopla o `permission.Repository.LoadSnapshot` a mais uma coluna de `servers`; rotas que entram no servidor sem passar por `permission` (aceitar convite, entrar por código, prévia de convite e cartão público) precisam de checagem explícita no `server.Service` / `serverprofile.Service`.

## Decisão

Opção 3.

- **Estado no banco:** migration `000317_server_suspension` adiciona `suspended_at TIMESTAMPTZ` e `suspended_reason TEXT NOT NULL DEFAULT ''` em `servers` (com índice parcial `WHERE suspended_at IS NOT NULL`). O servidor oficial (`official = true`, [ADR 0144](0144-servidor-oficial.md)) nunca pode ser suspenso nem apagado.
- **Trava central no `permission.Snapshot`:** `LoadSnapshot` lê `suspended_at IS NOT NULL` em `snap.Suspended`. Quando `snap.Suspended` é verdadeiro:
  - `snap.IsMember(userID)` devolve `false` (impede entrada em salas WebSocket, derruba todos os clientes conectados em `server:<id>` e `channel:<id>` via `hub.RevalidateServer`, e barra figurinhas/expressões/eventos);
  - `ServerPerms`, `ChannelPerms`, `Require` e `RequireChannel` devolvem `ErrServerSuspended` (embrulha `ErrMissingPermission`; `permission.HTTPError` traduz para `403 Forbidden`, `code: "server_suspended"`, `"Este servidor foi suspenso pela equipe da Salinha."`).
- **Ordem dos eventos em tempo real:**
  - **Ao suspender:** grava no banco → publica `server:update` na sala `server:<id>` (clientes abertos trocam imediatamente para a tela de aviso e saem de eventual chamada daquele servidor) → invalida `permission.Service` (`InvalidateServer`) → chama `hub.RevalidateServer` (remove todas as conexões de `server:<id>` e `channel:<id>`).
  - **Ao reativar:** limpa `suspended_at` e `suspended_reason` no banco → invalida `permission.Service` → envia `server:update` aos membros conectados pela sala `user:<uid>` (já que foram removidos de `server:<id>` durante a suspensão), permitindo que o app reabra o servidor sem recarregar a página.
- **Entrada e descoberta bloqueadas:** `server.Service.canEnter`, `InvitePreview`, `InviteUser` e `serverprofile.Card` recusam servidores suspensos (nenhum membro novo entra e o cartão público/convite não expõe o servidor).
- **Leitura mínima para o aviso:** `GET /servers` inclui `suspended_at` e `suspended_reason`; `GET /servers/:id` (para quem já está em `server_members`) devolve `{ server, members: [], roles: [] }` sem ler canais nem cargos quando `server.SuspendedAt != nil`.

## Consequências

- **Fica fácil:** qualquer feature futura protegida por `permission.Service` nasce automaticamente protegida contra servidores suspensos; reativar devolve canais, mensagens, cargos e membros intactos; `RevalidateServer` já limpa todas as salas WebSocket do servidor porque `snap.Channels` continua carregado no snapshot.
- **Limitações aceitas (mesmo compromisso do [ADR 0097](0097-painel-do-time-em-admin.md)):**
  - Quem já estava numa chamada de voz do servidor é desconectado pelo cliente ao receber `server:update`; um cliente modificado que ignore o evento mantém o token LiveKit já emitido até expirar (sem conseguir entrar de novo nem enviar mensagens). Encerrar a sala no LiveKit pelo backend sem mexer em `call/service.go` pode vir depois se necessário.
  - Links assinados de mídia já emitidos valem até o fim do TTL curto (1 h).
  - Voltar a migration `000317` remove as colunas e reativa todos os servidores suspensos.
- **Mobile:** o app Android já recebe `403` com a mensagem clara da API; a tela dedicada de aviso no `mobile/` fica para uma entrega separada.

## Fontes

- OWASP Authorization Cheat Sheet (deny by default e enforcement centralizado): https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- OWASP Logging Cheat Sheet (trilha de auditoria administrativa imutável): https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- Padrão de trava no cálculo de permissões do próprio repo: [ADR 0119 — Boas-vindas guiadas](0119-boas-vindas-guiadas-do-servidor.md) e [ADR 0097 — Painel do time em `/admin`](0097-painel-do-time-em-admin.md)
