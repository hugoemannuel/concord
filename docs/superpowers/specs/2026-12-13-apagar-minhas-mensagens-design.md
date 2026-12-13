# Apagar minhas mensagens (limpeza do próprio histórico)

Issue: [#782](https://github.com/hugoemannuel/concord/issues/782), proposta da comunidade
(11 a 0). ADR: [0095](../../adr/0095-limpeza-de-mensagens-pelo-apagador-das-temporarias.md).

## Objetivo

Dar à pessoa controle sobre o próprio histórico sem excluir a conta: apagar de uma vez as
mensagens que **ela enviou**, escolhendo o alcance (onde e de quando). Hoje só dá para apagar
uma por uma, e excluir a conta não apaga mensagens (passam para "Usuário removido").

**Sucesso:** quem quer "sair limpo" de um servidor, zerar as DMs ou apagar o que falou ontem
consegue em poucos toques, no desktop, na web e no Android, e as mensagens somem para todo
mundo: quem abre ou recarrega a conversa já não as vê.

**Anti-objetivos (seria falha mesmo funcionando):**
- travar o banco ou o chat dos outros enquanto uma conta grande é limpa;
- apagar mensagem de outra pessoa, ou de fora do alcance escolhido;
- apagar sem uma confirmação forte (alguém com o aparelho destravado na mão).

## Decisões

| Decisão | Por quê |
|---|---|
| A pessoa escolhe **onde** (Tudo, Todas as DMs, Uma DM, Um servidor) e **de quando** (Última hora, 24 horas, 7 dias, 30 dias, Desde sempre) | Pedido do usuário: alcance escolhível. Cobre "falei besteira ontem", "sair limpo do servidor" e "zerar tudo" sem virar busca avançada. |
| "Um servidor" = todos os canais do servidor | Simples; canal a canal fica fora. |
| A lista de "Um servidor" inclui os servidores **de onde a pessoa saiu** (ou foi expulsa) em que ainda há mensagens dela, marcados "você saiu" | Decisão do usuário: "sair limpo" é justamente um dos usos principais. |
| "Uma DM" inclui grupos e as conversas com quem ela bloqueou ou com conta excluída, se houver mensagens dela | Mesma lógica (proposta aceita na conversa). |
| **Uma linha no registro de auditoria de cada servidor afetado**, com a quantidade ("Fulano apagou 4.500 mensagens próprias"), nunca o conteúdo; DMs não têm registro | Decisão do usuário (revista: primeiro tinha sido "sem registro"). A moderação sabe que houve limpeza em lote, sem uma linha por mensagem. Vale também para servidor de onde a pessoa saiu. Ninguém recebe aviso fora do registro. |
| **Sem evento em tempo real** (`message_delete`) para as mensagens da limpeza | Decisão do usuário: os outros não precisam saber. Evita a rajada de milhares de eventos numa sala. Consequência aceita: quem está com o canal aberto na hora continua vendo as mensagens até trocar de canal ou recarregar (não há cache persistido no desktop nem no Android); responder ou reagir a uma delas nesse meio-tempo dá o erro normal de mensagem não encontrada. |
| Entrada **só** em Configurações → Privacidade, seção "Histórico" (desktop, web e Android) | Decisão do usuário (caminho A, sem atalho nos menus de servidor/DM). |
| Confirmação = **senha atual + "Entendo que não dá para desfazer."** | Mesma confirmação de Excluir conta (`DeleteAccountModal`): coerente e protege aparelho destravado. |
| Anexos das mensagens apagadas saem do disco | Igual à exclusão individual de hoje. |
| Fixadas, enquetes, reações e histórico de edição saem junto; respostas de outros ficam, com a citação "mensagem original apagada" | É o que as FKs já fazem (`ON DELETE CASCADE` / `SET NULL`); sem regra nova. |
| Encaminhamentos feitos por outras pessoas ficam | São mensagens de outra pessoa (cópia com autor próprio). |
| **Mecanismo: marcar as mensagens com `expires_at = '1970-01-01'` (sentinela) e deixar o `ExpirySweeper` apagar** (abordagem A) | Escolha do usuário. Reaproveita código no ar e testado (lotes de 500, anexos), retoma sozinho após reinício. A sentinela (decisão minha) separa a limpeza das temporárias comuns, que nunca vencem em 1970: o progresso e o "em andamento" contam só a limpeza, e o apagador pega essas primeiro (`ORDER BY expires_at`). Sem migration. Ver ADR 0095. |
| Progresso **real** ("120 de 312"), com o aviso de que pode levar alguns minutos | Pedido do usuário. O total vem do pedido; o restante é contado no banco. |
| Um pedido por pessoa por vez, travado no banco (`pg_advisory_xact_lock` pelo id da pessoa durante a checagem e a marcação) | Decisão minha: duas abas ou celular e PC ao mesmo tempo não duplicam a limpeza. |
| Mesmo pedido, mesmo endpoint para desktop, web e Android, na mesma entrega | Decisão do usuário: o Android sai junto. |

## Abordagens consideradas

- **A. Marcar como vencidas e deixar o apagador das temporárias trabalhar (escolhida).** Um
  `UPDATE` em lotes marca `expires_at` com a sentinela; o `ExpirySweeper` (a cada 1 min, lotes
  de 500 até zerar) apaga e tira os anexos do disco. Pouco código novo; sobrevive a
  reinício. Contra: até ~1 min para começar.
- **B. Tarefa de limpeza própria** (tabela de pedidos + worker dedicado). Progresso exato e
  início imediato, mas tabela, worker e lógica de exclusão duplicados.
- **Descartada: apagar tudo na própria requisição.** Estoura o tempo em contas grandes, segura
  locks, não tem progresso e pode parar no meio.

Pesquisa: a recomendação comum para exclusões grandes no Postgres é apagar em lotes pequenos,
em segundo plano ([Supabase](https://supabase.com/docs/guides/database/postgres/data-deletion),
[PlanetScale](https://planetscale.com/blog/ruby-on-rails-3-tips-for-deleting-data-at-scale)).

## Arquitetura

### Backend: domínio novo `backend/internal/messagepurge/`

Fica fora de `internal/message` (já grande) e não adiciona métodos a god services.

| Arquivo | Responsabilidade |
|---|---|
| `model.go` | `Scope{Where, TargetID, Since}`, enums `where` (`all`, `dms`, `dm`, `server`) e `since` (`1h`, `24h`, `7d`, `30d`, `all`), `Target` (item da lista), `Progress`. |
| `scope.go` | Validação do alcance e tradução para o corte de data (`since` → `time.Time` ou nenhum). Pura, testada por tabela. |
| `repository.go` | SQL: listar alvos, contar, marcar em lotes, contar restantes. |
| `service.go` | Regras: valida, impede pedido duplicado, marca, guarda o total em memória. |
| `handler.go` / `routes.go` | HTTP em `/users/me/message-purge`. |
| `backend/cmd/wire_message_purge.go` | Ligação (reusa `auth.AccountHandler.ConfirmPassword`, como `accountdeletion`). |

**Filtro comum** (vale para contar e marcar), sempre com `author_id = $me`:

- `where=all`: todas as mensagens da pessoa.
- `where=dms`: `conversation_id IS NOT NULL`.
- `where=dm`: `conversation_id = $target`.
- `where=server`: `channel_id IN (SELECT id FROM channels WHERE server_id = $target)`.
- `since` ≠ `all`: `created_at >= now() - intervalo`.
- Sempre: `(expires_at IS NULL OR expires_at > now())` (não remarca o que já está na fila nem
  conta o que já venceu) e
  **fora dos canais de sistema** (a exclusão individual já é proibida lá:
  `ErrSystemChannelDelete`).

O índice `idx_messages_author_created (author_id, created_at DESC)` atende a contagem e a
marcação; o `messages_expires_at_idx` atende o apagador e a contagem de restantes.

**Endpoints** (todos com `authMiddleware`):

| Método | Rota | Corpo / query | Resposta |
|---|---|---|---|
| GET | `/users/me/message-purge/targets` | — | `{servers: [{id, name, icon_url, left}], dms: [{id, name, icon_url, is_group}]}`: só alvos com pelo menos uma mensagem da pessoa (fora canais de sistema). `left = true` quando ela não é mais membro. |
| GET | `/users/me/message-purge/count` | `where`, `target_id?`, `since` | `{count}` |
| POST | `/users/me/message-purge` | `{where, target_id?, since, password, confirm: true}` | `202 {total}`; `400` alcance inválido ou `confirm` ausente; `401/403` senha incorreta (mesmo formato de `accountdeletion`); `409 {code: "purge_running"}` se já houver limpeza em andamento. |
| GET | `/users/me/message-purge/progress` | — | `{remaining, total?}`: `remaining` = mensagens da pessoa com `expires_at` = sentinela; `total` vem da memória do serviço (pode faltar após reinício). |

**Marcação:** `UPDATE messages SET expires_at = $sentinela WHERE id IN (SELECT id ... LIMIT 5000)`
em laço até afetar menos de 5000, numa transação só (com a trava por pessoa). O `UPDATE` só
mexe em coluna que não é chave, então não bloqueia reações nem respostas de outros às mesmas
mensagens. O POST só responde depois de marcar tudo; o total é a soma dos lotes. Se a marcação
falhar no meio, a transação volta e nada fica marcado.

**Limpeza "em andamento"** = `remaining > 0`. Um POST nesse estado devolve 409. A checagem e
a marcação rodam sob `pg_advisory_xact_lock` pelo id da pessoa (dois POSTs simultâneos: um
passa, o outro recebe 409). O backend roda numa instância só; o total em memória basta.

**Apagar:** o `ExpirySweeper` já apaga em lotes e remove os arquivos. Mudança única nele:
`DeleteExpired` devolve também se a mensagem tinha a sentinela (`ExpiredMessage.Purged`), e
`RunOnce` **não publica** `DeleteEvent` para essas (continua removendo os anexos). As
temporárias comuns seguem com o evento de hoje. A constante da sentinela fica em
`message` (ex.: `message.PurgeMark`) e é usada pelo `messagepurge`.

**Registro de auditoria:** ação nova `message.purge` em `audit/model.go` (e em `Actions`). No
POST, depois de marcar, o `messagepurge` grava um `audit.Event` por servidor em que marcou
pelo menos uma mensagem: `ServerID`, `ActorID` = a pessoa, `TargetType = member`, `TargetID` =
a pessoa, `Changes = [{field: "count", after: n}]`, sem `ChannelID`. A contagem por servidor sai
da marcação (o `UPDATE ... RETURNING channel_id` agrupado pelo servidor do canal). Desktop e
Android: entrada nova em `auditlog/lib/auditActions.ts` (rótulo, ícone de apagar, grupo
"Mensagens"), com a frase que usa a contagem.

**Leituras:** as consultas de mensagens já escondem o que tem `expires_at <= now()`
(`message/insert.go` `notExpired`, `conversation/repository.go`), então a marcação já tira as
mensagens de qualquer leitura nova, antes mesmo do apagador passar.

**Limite de taxa:** o POST passa pelo `ConfirmPassword`, que já tem limite de tentativas.
`count` e `targets` são leituras indexadas; sem limite extra.

### Desktop e web: `frontend/src/renderer/src/features/messagepurge/`

| Arquivo | Responsabilidade |
|---|---|
| `api/messagePurge.ts` | Chamadas aos 4 endpoints. |
| `lib/purgeScope.ts` | Opções de onde/quando, montagem da query, textos da contagem. Puro e testado. |
| `components/HistorySection.tsx` | Seção "Histórico" (descrição e botão), usada em `settings/components/sections/PrivacySection.tsx`. |
| `components/PurgeMessagesModal.tsx` | Janela: escolha de alcance, contagem, senha, confirmação. |
| `components/PurgeTargetPicker.tsx` | Lista de DMs ou servidores (com "você saiu"). |
| `components/PurgeProgress.tsx` | Barra e "X de Y", com polling de `progress` a cada 3 s enquanto aberta. |
| `hooks/usePurgeCount.ts` | Contagem com debounce a cada mudança de alcance. |

Tudo com `Modal`, `Button`, `CloseButton`, tokens e `focus-ring` de `shared/ui`. As opções são
botões de alternância (`aria-pressed`), acessíveis por teclado. Ao abrir a janela, o app
consulta `progress`: se `remaining > 0`, abre direto no progresso. Ao terminar
(`remaining = 0` depois de ter começado), toast de sucesso.

O estado da limpeza fica local à janela (sem campo novo em `chatStore`/`serverStore`). Não há
evento novo: as mensagens somem das telas na próxima carga do canal/conversa. Na própria tela
de quem limpou, ao terminar, o app recarrega a sala aberta (se ela estiver no alcance).

### Android: `mobile/src/features/messagepurge/`

Mesma divisão (`api`, `lib` portada por cópia adaptada, `components`). Entrada em
`mobile/src/features/settings/components/privacy/PrivacySection.tsx`. A janela é uma folha
que sobe de baixo (padrão de folha que o app já usa), com os botões em largura total e o
cancelar embaixo do principal.

### Responsivo

- **360 px (web estreita e Android):** folha de baixo para cima, chips quebram linha, botões em
  largura total, alvos de toque ≥ 40 px.
- **768 px:** modal centralizado, largura máxima 460 px.
- **1280 px+:** igual a 768.
- Teclado: Tab percorre as opções, Enter/Espaço alterna, Esc fecha (fora do progresso, fecha
  sem cancelar a limpeza).

## Textos aprovados

| Onde | Texto |
|---|---|
| Seção em Configurações → Privacidade | Histórico |
| Descrição da seção | Apague as mensagens que você enviou, em todo lugar ou só num servidor ou numa DM. |
| Botão da seção | Apagar minhas mensagens |
| Título da janela | Apagar minhas mensagens |
| Rótulos | Onde · De quando |
| Opções de onde | Tudo · Todas as DMs · Uma DM · Um servidor |
| Opções de quando | Última hora · 24 horas · 7 dias · 30 dias · Desde sempre |
| Contagem | **{n} mensagens** serão apagadas, com os anexos. Elas somem para todo mundo e não dá para desfazer. |
| Contagem zero | Nenhuma mensagem sua nesse alcance. |
| Servidor que a pessoa saiu (na lista) | {nome} · você saiu |
| Confirmação | Senha atual · Entendo que não dá para desfazer. |
| Botão final | Apagar {n} mensagens |
| Durante | Apagando suas mensagens… · {feitas} de {total}. Pode levar alguns minutos; dá para fechar esta janela. |
| Ao terminar (toast) | Pronto, {n} mensagens apagadas. |
| Senha errada | Senha incorreta. |
| Limpeza já em andamento | Já tem uma limpeza em andamento. (e a janela abre no progresso) |
| Registro de auditoria: rótulo | Mensagens apagadas em lote |
| Registro de auditoria: frase | {a} apagou {n} mensagens próprias |

Singular ("1 mensagem") segue a mesma frase no singular.

## Fora de escopo

- Escolher canal a canal dentro de um servidor, ou período personalizado (datas).
- Atalho no menu do servidor ou da DM.
- Apagar reações que a pessoa deixou em mensagens de outros.
- Aviso aos outros membros (fora o registro de auditoria), desfazer.
- Mudar a exclusão de conta (continua deixando as mensagens como "Usuário removido"; a pessoa
  pode limpar antes).

## Verificação de ponta a ponta

1. **Backend (TDD, Postgres de teste):**
   - `scope_test.go`: tabela de `where`/`since` válidos e inválidos.
   - `repository_db_test.go`: com mensagens de duas pessoas em canal, DM, grupo, servidor de
     que ela saiu e canal de sistema, conferir `count`, `targets` (com `left`) e que a marcação
     só pega as da pessoa, no alcance, fora do canal de sistema, em lotes (forçar lote pequeno).
   - `service_test.go`: 409 com limpeza em andamento; senha errada não marca nada; grava um
     `message.purge` por servidor afetado, com a contagem certa, e nenhum para DM.
   - Integração: depois de marcar, `ExpirySweeper.RunOnce` apaga, **não publica** `DeleteEvent`
     para as marcadas pela limpeza (e continua publicando para uma temporária comum vencida na
     mesma passada) e manda os anexos para o `FileRemover`; `progress` chega a 0.
   - Temporária comum vencida e ainda não apagada não conta em `progress` nem causa 409.
2. **Frontend e mobile:** testes de `purgeScope`, da janela (contagem zero desliga o botão,
   botão só liga com senha e caixa marcada, abre no progresso se `remaining > 0`).
3. **Manual:** duas contas no mesmo servidor e numa DM. A conta A limpa "Um servidor / 7 dias":
   B, com o canal aberto, ainda vê as mensagens; ao trocar de canal e voltar (ou recarregar),
   elas sumiram, as respostas de B ficam com "mensagem original apagada" e, depois de ~1 min,
   os anexos de A dão 404. Repetir no Android e na web a 360 px.
4. `node scripts/affected-tests.mjs pr` verde.
