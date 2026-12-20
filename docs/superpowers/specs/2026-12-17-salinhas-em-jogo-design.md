# Salinhas em Jogo: vagas e duelos entre servidores (#829)

Proposta da comunidade (TTrindade, 14x0). Visual aprovado no canvas
<https://claude.ai/artifact/Udb1JGjcqKgWPSdokfrSAN> (telas 1 a 7).

## Objetivo

Servidores da Salinha completam times e marcam duelos entre si sem que ninguém
precise virar membro do servidor do outro. Quem organiza publica jogo, horário e
vagas (ou lança um desafio); quem aceita recebe pelo Salinha Bot, na DM, um link
que leva direto à call da partida.

Sucesso: um time de Valorant com 3 pessoas publica 2 vagas, duas pessoas de outros
servidores aceitam, recebem a DM e entram na call como visitantes, sem convite
manual de ninguém; o acesso acaba sozinho depois da partida.

Anti-objetivos: virar um "convite para o servidor" disfarçado (ninguém vira membro);
spam de anúncios; o desktop precisar de uma tela de moderação nova para funcionar.

## Decisões

Do usuário (nesta conversa):

- **Participação é uma opção do servidor**, ligada por padrão em todos os servidores
  que já existem. Sem parceria par a par: todo servidor participante vê as partidas de
  todos os outros participantes.
- **Anúncio da novidade** uma vez por aparelho, pelo `features/announcements`
  (ADR 0092), no formato do anúncio do rank global (canvas, tela 6).
- **Quem é de fora entra só na call da partida**, como visitante (convite de visitante,
  ADR 0017), nunca como membro.
- **Duelo, lugares por ordem de chegada**: qualquer membro de um servidor participante
  aceita o desafio em nome do servidor (ocupa o primeiro lugar do lado B); os demais
  lugares de cada lado são de membros daquele servidor, por ordem de chegada. Pegar
  um lugar é a confirmação de presença. Sem capitão que escolhe.
- **Entrega**: desktop/web primeiro; Android num PR seguinte.
- **Abordagem A** (abaixo): domínio próprio.

Minhas (o usuário pode corrigir na revisão):

- **Servidor novo também nasce participando** (`DEFAULT true`), para não haver dois
  comportamentos.
- **Quem muda a opção**: Gerenciar servidor, como o rank global.
- **Quem publica**: qualquer membro de servidor participante, com e-mail verificado.
  Limite: 3 partidas abertas por pessoa e 10 publicações por hora (`ratelimit.ByUser`).
- **Quem vê o painel**: toda conta logada (não visitante efêmero); a lista só tem
  partidas de servidores participantes e esconde as de servidores de que a pessoa é
  banida.
- **Quem aceita uma vaga**: qualquer conta com e-mail verificado (não visitante
  efêmero, não banida do servidor que publicou). Membro do próprio servidor que
  publicou também pode pegar vaga (não ganha acesso de visitante: já é membro).
- **Uma pessoa, um lugar por partida** (restrição única no banco).
- **Prazo do acesso**: da confirmação até `starts_at + 3h`. O acesso de visitante
  acaba junto.
- **Partida vencida**: sai do painel quando chega `starts_at`; continua em "Minhas
  partidas" até `starts_at + 3h`; depois disso o varredor a encerra.
- **Desistência**: quem pegou um lugar pode soltar pelo painel antes de `starts_at`;
  o lugar volta a ficar livre e o acesso de visitante dessa pessoa acaba.
  O primeiro lugar de cada lado (quem publicou / quem aceitou o desafio) não se solta:
  quem publicou cancela a partida; quem aceitou o desafio desfaz o aceite (o lado B
  volta a "Quem aceita?" e os demais do lado B recebem aviso na DM).
- **Cancelamento**: quem publicou (ou Gerenciar servidor do servidor que publicou)
  cancela; todo mundo que tinha lugar recebe aviso na DM e perde o acesso.
- **Servidor desliga a opção**: as partidas abertas dele são canceladas como acima.
  Partidas de outros servidores em que membros dele já pegaram lugar continuam.
- **Permissões do visitante na call**: ouvir, falar e transmitir (`Speak | Stream`),
  como um convite de visitante com tudo liberado. É uma partida, a pessoa precisa falar.
- **Canal da partida**: um canal de voz do servidor que publicou, em que quem publica
  tem `Connect`. Escolhido no formulário (padrão: o canal em que a pessoa está, senão
  o primeiro de voz).
- **Tamanho**: vagas de 2 a 10 jogadores no total; duelo 1x1, 2x2, 3x3, 4x4 ou 5x5.
  Quem publica conta como um lugar ocupado; nas vagas, pode marcar até
  `total-1` lugares como "já temos" (pessoas da call, sem nome) para sobrar só o que falta.
- **Jogo**: texto livre de até 64 caracteres, com sugestão do catálogo/jogo detectado
  (como `event.GameName`). Recado opcional de até 200 caracteres.
- **Horário**: entre agora + 5 min e agora + 7 dias.
- **Tempo real**: `salinhas:changed` com `{id}` por `BroadcastAll` (é pouco volume e
  todo participante vê o painel); o app refaz o GET da partida ou da lista se a tela
  estiver aberta. Sem tela aberta, nada a fazer.
- **Fora desta entrega**: lembrete antes da partida, filtros por jogo, histórico e
  placar dos duelos, denúncia de partida (usa-se a denúncia de usuário que já existe),
  Android, registro no log de auditoria.

## Abordagens consideradas

- **A. Domínio novo `internal/salinhasemjogo`** (escolhida): tabelas próprias,
  reaproveita `guest` (acesso de visitante), o notificador do Salinha Bot e um varredor.
  Segue o padrão do repo (um módulo por domínio) sem crescer arquivo grande.
- **B. Dentro de `internal/event`**: já tem horário, jogo, RSVP e sala, mas é todo
  dentro de um servidor; ganharia visibilidade entre servidores, lugares por lado e
  duelo num serviço que já tem várias responsabilidades (regra 2 do AGENTS.md).
- **C. Sobre `joinrequest`**: único fluxo entre servidores, mas termina em virar
  membro, o que o usuário descartou.

Pesquisa (regra 4): quadros de "procura-se grupo" de jogos (Premade Group Board do
WoW, LF.Group do Lost Ark, ferramentas LFG de fórum) seguem o mesmo desenho: anúncio
com parâmetros, quem entra ocupa um lugar e o grupo formado ganha um espaço privado.
Para o "por ordem de chegada" com lugares limitados, a recomendação recorrente é uma
linha por lugar com `UPDATE` condicional (ou `FOR UPDATE SKIP LOCKED`) e restrição
única, em vez de contador; é o que se usa aqui.

## Arquitetura

ADR [0106](../../adr/0106-acesso-de-visitante-emitido-pelo-sistema.md) (proposto):
acesso de visitante emitido pelo sistema, sem link aberto.

### Backend

Migration `000265_salinhas_em_jogo`:

- `servers.salinhas_em_jogo BOOLEAN NOT NULL DEFAULT true`.
- `sej_matches` (`id`, `kind` `vagas|duelo`, `server_id` publicou, `channel_id`,
  `created_by`, `game`, `note`, `starts_at`, `team_size`, `status`
  `open|cancelled|ended`, `challenger_server_id` nulo até o aceite, `created_at`).
  Índice em `(status, starts_at)`.
- `sej_seats` (`match_id`, `side` `a|b`, `position`, `user_id` nulo = livre,
  `placeholder` bool = "já temos", `guest_pass_id` nulo, `claimed_at`).
  PK `(match_id, side, position)`; `UNIQUE (match_id, user_id)`.

Pegar lugar (uma transação):
`UPDATE sej_seats SET user_id=$u, claimed_at=now() WHERE (match_id, side, position) =
(SELECT ... WHERE match_id=$m AND side=$s AND user_id IS NULL AND NOT placeholder
ORDER BY position LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING position`; nenhuma linha
= `ErrFull`; violação da única = `ErrAlreadyIn`.

`backend/internal/salinhasemjogo/`:

| Arquivo | Responsabilidade |
|---|---|
| `model.go` | tipos, limites, erros sentinela |
| `repository.go` | partidas e lugares (SQL acima) |
| `optin.go` | ler/mudar `servers.salinhas_em_jogo` (Gerenciar servidor) e cancelar as abertas ao desligar |
| `service.go` | publicar, listar, detalhe, cancelar |
| `seats.go` | pegar e soltar lugar, aceitar e desfazer desafio |
| `access.go` | emitir/encerrar o acesso de visitante e mandar a DM (interfaces pequenas: `GuestIssuer`, `Notifier`) |
| `sweeper.go` | encerra partidas com `starts_at + 3h` vencido (a cada minuto) |
| `texts.go` | textos das DMs |
| `handler.go`, `routes.go` | HTTP |

Ligação em `cmd/wire_salinhas_em_jogo.go`.

`internal/guest` ganha `issue.go` (arquivo novo; `service.go` + `manage.go` já
somam 490 linhas): `IssuePass(ctx, IssueInput{ServerID, ChannelID, UserID, Perms,
ExpiresAt, IssuedBy})` cria um convite sem token utilizável (máx. 1 pessoa) e o acesso
da conta, e `EndPass(ctx, passID, reason)` encerra. Conta já membro do servidor:
devolve "sem acesso necessário" e nada é criado. Banido: `ErrNotFound`.

Rotas (`/api/salinhas`, autenticadas, e-mail verificado para escrever):

- `GET /salinhas?kind=vagas|duelo|mine`: abertas e futuras de servidores participantes
  (`mine`: em que a pessoa tem lugar ou que publicou, até `starts_at + 3h`).
- `POST /salinhas`: publicar. `GET /salinhas/:id`. `DELETE /salinhas/:id`: cancelar.
- `POST /salinhas/:id/seats`: pegar lugar. No duelo o pedido leva `side` (`a`|`b`) e
  a pessoa precisa ser membro do servidor daquele lado (quem é dos dois escolhe). `DELETE /salinhas/:id/seats/me`: soltar.
- `POST /salinhas/:id/challenge` com `server_id`: aceitar desafio pelo servidor.
  `DELETE /salinhas/:id/challenge`: desfazer.
- `GET|PUT /servers/:id/salinhas-em-jogo`: a opção.

DM: o texto leva um link do app para o canal (`/channels/<server>/<channel>`), que
abre a call; o acesso está preso à conta, então o link encaminhado a outra pessoa não
dá acesso a ela.

### Desktop/web

`frontend/src/renderer/src/features/salinhasEmJogo/` com `api/`, `lib/` (lógica pura:
rótulos, contagem de vagas, estados do lugar), `hooks/`, `store/` (store próprio, nada
em `serverStore`), `components/` (`MatchCard`, `DuelCard`, `SeatDots`,
`PublishModal`, `DuelPage`, `SalinhasEmJogoAnnouncement`, `SalinhasEmJogoSection`) e
`pages/SalinhasEmJogo.tsx`. Entrada ao lado da do rank de servidores (hoje no `ServerRail`), com o
número de partidas em que a pessoa tem lugar nas próximas 24 h. Seção nova `salinhas-em-jogo` em `serverSettingsNav.ts`, depois de
`ranking`, com `anyOf: Perm.MANAGE_SERVER`. Anúncio `salinhas-em-jogo` no fim de
`ANNOUNCEMENTS`. Componentes de `shared/ui` (Button `contrast` para a ação
principal, Modal, ícones SVG); nada de azul em botão.

### Responsivo

- 360 px: navegação empilha acima do conteúdo; cartões em uma coluna; abas roláveis;
  "Publicar partida" vai para o rodapé fixo (canvas, tela 5); o duelo mostra os dois
  lados um embaixo do outro, com o VS entre eles.
- 768 px: duas colunas de cartões; duelo lado a lado.
- 1280 px: grade `auto-fill minmax(300px, 1fr)` (canvas, tela 1).
- Toques de 44 px em botões e abas; foco visível (`focus-ring`); interruptor com
  `role="switch"`.

## Erros

| Caso | Resposta | O que a pessoa vê |
|---|---|---|
| Sem lugar livre (corrida) | 409 `ErrFull` | o cartão recarrega como "Time completo" |
| Já tem lugar | 409 `ErrAlreadyIn` | nada muda |
| Servidor da pessoa não participa (duelo) | 403 | botão desabilitado com o motivo |
| Banido do servidor que publicou | 404 | a partida some da lista dela |
| Partida cancelada/vencida | 410 | aviso e a lista recarrega |
| Horário fora da janela / tamanho inválido | 400 | erro no campo |
| Limite de partidas abertas | 429 | aviso no modal |
| Falha da DM | registra e segue | o lugar fica; o painel mostra "Entrar na call" para quem tem lugar |

O painel também oferece "Entrar na call" a quem tem lugar, então a DM falhar não
tira a pessoa da partida.

## Textos (rascunho, aguardando aprovação)

Os textos das telas 1 a 7 do canvas, mais as DMs:

- Lugar confirmado: "Presença confirmada em **{jogo}**, {dia} às {hora}. O link abaixo
  é só seu: ele te leva à call {canal} da {servidor}. {link}"
- Partida cancelada: "A partida de **{jogo}** de {dia} às {hora} foi cancelada pela
  {servidor}. Seu acesso à call foi encerrado."
- Desafio desfeito: "A {servidor} desfez o aceite do duelo de **{jogo}**. Seu lugar foi
  liberado."

## Testes

- Go: repositório com banco (`TEST_DATABASE_URL`): pegar lugar concorrente (20
  goroutines, 2 lugares: exatamente 2 ganham), única por pessoa, soltar, varredor.
  Service com fakes: regras de quem publica/aceita, desligar a opção cancela e avisa,
  membro não ganha acesso de visitante, banido não pega. Handler: status da tabela de
  erros. `guest.IssuePass`/`EndPass`.
- Front (vitest): `lib/` (rótulos, vagas livres), `SeatDots`, `PublishModal` (troca
  vagas/duelo, limites), seção de configurações, anúncio na lista.

## Verificação de ponta a ponta

1. Backend local com Postgres; três contas em três servidores (A, B, C).
2. A publica vagas de Valorant 5 com 3 "já temos": o painel de B e C mostra 2 livres.
3. B e C pegam ao mesmo tempo: os dois entram; uma terceira conta recebe "Time completo".
4. A DM chega para B e C; o link abre a call de A, que eles entram como visitantes e
   falam; não aparecem na lista de membros de A.
5. B solta o lugar: a vaga volta; o acesso de B acaba (B cai da call).
6. A lança duelo 3x3; um membro de C aceita; outros dois de C pegam lugares; DMs chegam.
7. C desliga a opção nas configurações: as partidas abertas de C somem e quem tinha
   lugar recebe a DM de cancelamento.
8. Avança o relógio (ou ajusta `starts_at`) e confere que o varredor encerra o acesso.
9. Anúncio abre uma vez depois de atualizar; fechar e recarregar não abre de novo.
10. 360, 768 e 1280 px no app web.

## v2: tudo dentro do servidor (2026-12-19)

A primeira versão deixava a partida num painel separado, sem aviso e sem como
remover pela Home. O protótipo v2 (aprovado) muda a experiência:

- **Publicar pelo servidor**: "Publicar partida" no menu do servidor (e o "+" na
  Home e na lista de canais). O formulário ganha "Avisar o time em" (canal de
  texto; padrão #geral ou o primeiro canal de texto comum).
- **Post do Salinha Bot**: ao publicar, o bot posta no canal escolhido com
  **@all** e um cartão com "Tô dentro" e "Ver os times". Nos outros servidores
  participantes vai um convite **sem @all** (no canal dos convites, configurável
  em Configurações do servidor › Salinhas em Jogo; padrão: o primeiro canal de
  texto). Quando um servidor aceita o desafio, o bot posta com @all no servidor
  que aceitou. Decisão: @all só nos dois servidores que jogam, para não
  notificar todo mundo de todos os servidores participantes.
- **Aceitar o desafio** exige Gerenciar servidor no servidor rival; o membro
  comum vê "Quem gerencia o seu servidor aceita o desafio".
- **Times**: "Ver os times" mostra as duas colunas (CRIOU/ACEITOU, confirmado,
  esperando alguém). Quem lidera o lado (capitão ou Gerenciar servidor daquele
  servidor) tira alguém do time (`DELETE /salinhas/:id/team/:userId`); o
  primeiro lugar não sai. Quem entrou pode "Sair do time".
- **Avisos**: evento `salinhas:notice` (sala `user:`) vira aviso na tela com
  "Ver partida": alguém entrou no time (para o capitão), o desafio foi aceito
  (para o lado A) e o lembrete 10 minutos antes (também na DM), marcado com
  `reminded_at` num UPDATE atômico.
- **Home**: a coluna da direita mostra "Salinhas em Jogo" acima do "Ativo
  agora": suas partidas (Ver os times, Remover partida) e "Precisando de gente
  agora". A lista de canais do servidor ganha a seção com as partidas que
  importam para ele.
- **Novidade**: anúncio novo `salinhas-em-jogo-v2` com os 4 passos de como
  usar; sai de novo para quem já tinha visto o primeiro.
- Migration `000266`: `servers.salinhas_post_channel_id`, `sej_matches.origin`
  e `sej_matches.reminded_at`.

Fora desta versão: o aviso na tela para quem gerencia os outros servidores
quando chega um desafio (por ora só o post no canal) e o app Android (PR
separado).
