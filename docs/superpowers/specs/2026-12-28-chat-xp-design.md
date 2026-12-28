# XP por Conversa no Chat

- **Status:** proposta (aguardando revisão final da spec)
- **Data:** 2026-12-28
- **Área:** `backend/internal/level`, `backend/cmd`, `frontend/src/renderer/src/features/{levels,chat}`, `mobile/src/features/{levels,chat}`, `docs/ajuda`
- **Referências:** [ADR 0016 — Nível do servidor](../../adr/0016-nivel-do-servidor.md), [ADR 0090 — Eventos de XP sorteados](../../adr/0090-eventos-de-xp-sorteados.md), [Spec — Rebalanceamento do buff de XP](2026-11-05-rebalanceamento-buff-xp-design.md)

## Objetivo

Permitir que as pessoas ganhem XP pessoal conversando por texto (em servidores, tópicos/fóruns, chat de canal de voz, DMs e grupos) além das chamadas de voz, mantendo a voz como motor principal de progressão e impedindo spam ou farm solo.

O ganho no chat aparece de forma discreta perto da barra de digitação (`+5 XP` ou o valor multiplicado em eventos) no desktop/web e no mobile, dispara a celebração normal de subida de nível para a própria pessoa e atualiza o cartão de explicação do XP e a Central de Ajuda.

## Decisões (com o porquê)

1. **Complementar à voz (sem ultrapassar a call)**
   - **5 XP base** por mensagem elegível com **cooldown de 30 segundos** por usuário (máximo de `10 XP/min` em conversa ativa contínua, igual a uma call 1:1 sem buff, porém limitado pelo teto diário).
   - **Teto diário de 300 XP base por dia**, zerando à meia-noite no fuso `America/Sao_Paulo` (mesmo fuso usado nos badges e eventos de XP). Isso equivale a ~30 minutos de call 1:1 por dia — suficiente para quem prefere texto subir de nível consistentemente sem esvaziar o papel da voz.
   - Sem backfill do histórico: vale apenas para mensagens novas após o deploy, evitando recalcular conversas antigas e distorcer o ranking de surpresa.

2. **Onde vale e regra anti-farm ("outra conta real")**
   - Vale em **servidores** (canais de texto, tópicos/fóruns e chat de canal de voz) e em **DMs e grupos**.
   - **Conta real obrigatória**: tanto quem manda a mensagem quanto o interlocutor precisam ser contas reais (não bot, não visitante, e-mail confirmado), reutilizando `badge.RealAccountCache` — exatamente o mesmo critério da voz (`internal/level/real_listeners.go`).
   - **Janela de conversa ativa (30 min)**: a sala (`channel:<id>` ou `conversation:<id>`) é considerada em conversa ativa se outra conta real mandou mensagem ali nos últimos 30 minutos.
   - **Crédito ao puxar assunto (15 min)**: se a sala estava parada e uma conta real manda a primeira mensagem (elegível e fora de cooldown), ela fica registrada como *abertura pendente* daquela sala por até 15 minutos (no máximo 1 pendente por sala). Quando outra conta real responder na mesma sala dentro desse prazo, **quem puxou assunto** e **quem respondeu** recebem seus respectivos XP. Quem fala sozinho nunca ganha.

3. **Filtro de qualidade de conteúdo**
   - Ignora mensagens de bots, avisos de sistema, comandos iniciados por `/` e mensagens vazias.
   - Texto puro precisa ter pelo menos **3 caracteres** (após `TrimSpace`); mensagens com anexo, figurinha ou GIF contam mesmo sem texto.
   - Ignora repetição idêntica à última mensagem elegível do mesmo autor (comparando texto normalizado em minúsculas/espaços colapsados) para barrar cola-repetido e macros.

4. **Interação com voz simultânea, eventos de XP e bônus pessoal**
   - Quem está em call pode ganhar XP de voz e XP de chat ao mesmo tempo; o cooldown de 30 s e o teto diário de 300 XP base seguram exageros.
   - **Eventos de XP** (`xpevent.Service`, ex.: 2x/3x) e **bônus pessoal** (`PersonalBonus`, ex.: +1x no Natal) multiplicam o XP de chat por cima do valor base (ex.: evento 2x → `+10 XP` por mensagem).
   - O **teto diário** é contabilizado sobre o **XP base** (300 XP base/dia), de modo que um evento 2x permita ganhar até 600 XP no dia pelo chat, preservando o valor do evento.
   - O buff de "call cheia" (`boostPercent`) continua exclusivo da voz.

5. **Arquitetura sem acoplamento (tap no `EventPublisher`)**
   - Reaproveita o padrão Decorator já adotado em `backend/cmd/wire_chat.go` (`push.WrapMessages`, `a.trackTopics`), envolvendo `message.EventPublisher` sem adicionar dependência de `level` em `message.Service`.
   - O processamento roda em goroutine assíncrona com timeout curto (`context.WithTimeout`), garantindo que o envio da mensagem nunca atrase nem falhe caso o banco do `level` oscile.
   - Cooldown (30 s), janela de conversa (30 min), abertura pendente (15 min) e deduplicação ficam em memória; o teto diário (`chat_xp_today`, `chat_xp_day`) fica persistido em `user_levels` no Postgres para sobreviver a deploys e restarts.
   - Como o padrão já existe no repositório e não adiciona dependência externa, **não requer novo ADR**.

6. **Feedback na interface e celebração de subida de nível**
   - A gravação imediata permite enviar `level:chat_xp` logo após a mensagem: um indicador discreto (`+5 XP`, ou `+10 XP` / `+15 XP` em eventos) aparece acima da borda direita do compositor naquela sala e some em ~2,5 s.
   - Quando a pessoa sobe de nível pelo chat, o servidor envia `level:up` (com `call_id: ""`) **somente para o autor** (`SendToUser`), disparando a mesma celebração visual do app sem anunciar no canal de texto.

## Arquitetura

### Banco de dados (`backend/migrations/`)

- `000317_chat_xp.up.sql` / `000317_chat_xp.down.sql`
  - Adiciona em `user_levels`:
    - `chat_xp_today BIGINT NOT NULL DEFAULT 0`
    - `chat_xp_day DATE`

### Backend (`backend/internal/level/` e `backend/cmd/`)

Mantém `level/service.go` enxuto (sem adicionar estado de chat nele), isolando o XP de chat em arquivos dedicados dentro do mesmo domínio `level`:

- `backend/internal/level/chat_xp_rules.go` (+ `chat_xp_rules_test.go`)
  - Constantes: `ChatXPBase = 5`, `ChatCooldown = 30 * time.Second`, `ChatDailyBaseCap = 300`, `ChatActiveWindow = 30 * time.Minute`, `ChatOpenerWindow = 15 * time.Minute`, `ChatMinTextRunes = 3`.
  - Funções puras: `isEligibleChatMessage(...)`, `normalizeChatContent(...)`, `chatRoomKey(channelID, conversationID)`, `scaleChatXP(base, percent)` (usando resto em centésimos ou arredondamento determinístico quando o multiplicador não for inteiro) e `brasiliaDay(now)`.
- `backend/internal/level/chat_xp.go` (+ `chat_xp_test.go`)
  - `ChatXP` struct com `mu sync.Mutex`, mapas `lastGrant`, `lastHash`, `roomActivity`, `pendingOpener`, limpeza oportunista/periódica de entradas expiradas, `RealAccounts`, `EventMultiplier`, `PersonalBonus`, `chatStore` e `EventPublisher`.
  - Método `OnMessage(ctx, ChatMessage)` que avalia elegibilidade, resolve conversa ativa / abertura pendente, aplica multiplicadores, chama `AddChatXP` e publica `level:update`, `level:chat_xp` e (se subiu) `level:up`.
  - Novo evento WebSocket `level:chat_xp`:
    ```json
    {
      "xp": 5,
      "base_xp": 5,
      "channel_id": "uuid-ou-vazio",
      "conversation_id": "uuid-ou-vazio",
      "daily_xp": 35,
      "daily_cap": 300
    }
    ```
- `backend/internal/level/chat_repository.go` (+ `chat_xp_db_test.go`)
  - `AddChatXP(ctx, userID, baseXP, percent, day, dailyCap)` via `INSERT INTO user_levels ... ON CONFLICT (user_id) DO UPDATE` atômico:
    - Se `chat_xp_day IS DISTINCT FROM $day`, considera o acumulado anterior como `0`.
    - Calcula `allowed_base = LEAST($baseXP, GREATEST(0, $dailyCap - current_today))`.
    - Se `allowed_base == 0`, não altera `xp` e retorna `applied_xp = 0`.
    - Soma `xp = xp + scaledXP` e atualiza `chat_xp_today`, `chat_xp_day` e `updated_at`.
- `backend/internal/level/chat_tap.go`
  - Decorator de `message.EventPublisher` que encaminha todos os métodos ao publisher interno e, em `PublishMessageCreate`, dispara `chatXP.OnMessage` de forma assíncrona (respeitando `a.ctx` e timeout curto).
- `backend/cmd/wire_chat.go` e `backend/cmd/wire_engagement.go`
  - Liga o `ChatXP` com `levelRepository`, `a.hub`, `RealAccountCache`, `xpevent`, `PersonalBonus` (Natal) e o tap de mensagens.

### Frontend Desktop/Web (`frontend/src/renderer/src/features/`)

- `levels/store/chatXpToastStore.ts` (+ `.test.ts`)
  - Guarda o último ganho `level:chat_xp` por sala (`roomKey`), com limpeza automática após ~2,5 s.
- `levels/components/ChatXpPulse.tsx` (+ `.test.tsx`)
  - Pílula/indicador discreto `+X XP` com `BoltIcon` de `shared/ui/icons` e tokens semânticos (`text-brand`, `bg-brand/10`).
  - `pointer-events-none`, `whitespace-nowrap`, `aria-hidden="true"` (decorativo; o progresso acessível continua no perfil/explicação).
  - Respeita `prefers-reduced-motion: reduce` (fade simples de opacidade sem deslocamento vertical).
- `chat/components/ChatComposer.tsx`
  - Renderiza `<ChatXpPulse roomKey={...} />` ancorado acima da borda direita do compositor, sem deslocar layout nem roubar foco.
- `levels/lib/voiceXpExplain.ts` e `levels/components/VoiceXpExplain.tsx` (+ testes)
  - Atualiza a seção **Como ganhar** e a nota de conta real para explicar voz e chat.
- Verificação dos listeners de `level:up` (`levels/store/` e `LevelUpBanner`/`LevelUpScreen`) para garantir funcionamento limpo quando `call_id` vier vazio.

### Mobile (`mobile/src/features/`)

- `levels/store/chatXpToastStore.ts` (+ `.test.ts`)
- `levels/components/ChatXpPulse.tsx` (+ `.test.tsx`) — indicador discreto acima do compositor do chat no app.
- `levels/hooks/useLevelEvents.ts` — trata `level:chat_xp` (alimentando o store) e garante `level:up` sem `call_id`.
- `levels/lib/voiceXpExplain.ts` e `levels/components/VoiceXpExplain.tsx` (+ `xpRulesCopy.test.ts`) — espelha exatamente os textos do desktop.

### Comportamento responsivo (360 / 768 / 1280 px)

- Em **360 px** (mobile/janela estreita), **768 px** e **1280 px+**:
  - `ChatXpPulse` é posicionado de forma absoluta acima do canto superior direito do compositor (`bottom-full right-2 mb-1`), com `pointer-events-none` e largura compacta (`+5 XP` / `+15 XP`). Não quebra linha, não empurra a lista de mensagens nem sobrepõe o botão de enviar.
  - O cartão de explicação do XP (`VoiceXpExplain`) mantém layout em coluna única fluida que já se adapta a popover/sheet em 360 px e telas largas.

### Erros e casos de borda

- **Erro de banco em `AddChatXP`**: loga e descarta o XP daquela mensagem (mesma política de `giveAll` da voz); nunca afeta a entrega da mensagem.
- **Mensagem apagada logo após envio**: não estorna XP (cooldown de 30 s, teto diário e exigência de outra conta real já tornam abuso irrelevante).
- **Abertura pendente quando quem abriu atingiu o teto diário**: `AddChatXP` retorna `applied_xp = 0` e não envia `level:chat_xp`.
- **Abertura pendente em outra sala**: se o autor já trocou de sala quando o interlocutor respondeu, `level:update` atualiza o progresso silenciosamente e `ChatXpPulse` só aparece se a sala aberta bater com a sala do evento.
- **Conta apagada entre o envio e a gravação**: o `JOIN users` na query de `AddChatXP` ignora o usuário sem erro (mesmo padrão de `AddVoiceXP`).

### Central de Ajuda

- Atualizar os artigos de níveis/XP em `docs/ajuda/` (via `/atualizar-ajuda`) e regerar `site/ajuda/` (`node scripts/ajuda-docs.mjs`) antes do PR.

## Textos aprovados

1. **Indicador sutil no chat (`ChatXpPulse`)**:
   - `+5 XP` *(ou `+10 XP`, `+15 XP` conforme multiplicador ativo)*
2. **Cartão de explicação do XP — seção "Como ganhar" (`VoiceXpExplain`, desktop e mobile)**:
   - Voz *(mantido)*: `10 XP a cada minuto completo de call, com o microfone aberto e outra pessoa ouvindo.`
   - Chat *(novo)*: `No chat: 5 XP por mensagem ao conversar com outra pessoa (em servidores, DMs ou grupos), com intervalo de 30 segundos e limite de 300 XP base por dia.`
3. **Nota de conta real (`VoiceXpExplain`, dobra "Mais detalhes")**:
   - `Para o seu XP contar, quem está na call ou na conversa precisa ter o e-mail confirmado. Bots e visitantes não valem.`

## Fora de escopo

- Backfill / cálculo retroativo de XP sobre mensagens anteriores ao lançamento.
- Lista de canais bloqueados/configuráveis por servidor para XP pessoal (o anti-farm global já cobre spam e comandos).
- Anúncio público no canal de texto quando alguém sobe de nível conversando.
- Buff de "chat cheio" equivalente ao buff de "call cheia" (apenas eventos de XP e bônus pessoal multiplicam o chat).
- Novo ranking separado só para chat (o XP vai para o mesmo `user_levels.xp` e ranking global).

## Verificação de ponta a ponta

1. **Testes automatizados**:
   - `go test ./internal/level/...` cobrindo: elegibilidade de conteúdo, cooldown de 30 s, janela de 30 min, abertura pendente de 15 min, anti-repetição, filtro de conta real, eventos 2x/3x + Natal, teto diário de 300 XP base e virada de dia em Brasília (com teste de banco).
   - Testes Vitest (`frontend/`) e Jest (`mobile/`) cobrindo `chatXpToastStore`, `ChatXpPulse`, `VoiceXpExplain` e `level:up` sem `call_id`.
   - `node scripts/affected-tests.mjs pr` verde (testes afetados, `go vet`, typecheck, estrutura, design e CRAP ≤ 15).
2. **Teste manual ponta a ponta**:
   - Duas contas reais (A e B) num canal de texto ou DM parada:
     - A envia mensagem válida → ainda não aparece `+5 XP` (sala estava parada).
     - B responde dentro de 15 min → A e B recebem `+5 XP` e o progresso sobe em `user_levels`.
     - A envia outra mensagem 10 s depois → nada (cooldown de 30 s).
     - A envia mensagem após 30 s → `+5 XP` aparece acima do compositor e some em ~2,5 s.
     - A envia mensagem com bot ou conta sem e-mail confirmado → não gera XP.
     - Ao cruzar o XP do próximo nível pelo chat → animação de `level:up` toca apenas para o autor.
   - Conferir o cartão de explicação do XP no desktop/web e no mobile, e o comportamento em 360 px.
