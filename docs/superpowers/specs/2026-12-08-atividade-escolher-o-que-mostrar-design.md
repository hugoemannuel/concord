# Atividade: escolher o que mostrar (etapa 1 de 2)

Data: 2026-12-08 · Pipeline `/ideia` · Maquete: https://claude.ai/artifact/7it6wR3wjnSnn61A93APWB

## Objetivo

Hoje a pessoa só liga ou desliga **todos** os jogos e **todas** as músicas
(Configurações → Privacidade e segurança → Atividade). Não dá para esconder um
jogo específico, nem mostrar "Ouvindo Spotify" sem a faixa. A referência é o
PreMiD: uma lista de itens, cada um com liga/desliga e opções próprias.

Esta etapa dá esse controle para o que a Salinha **já detecta** (jogos e
música). A etapa 2 (spec separada) traz "Assistindo" (YouTube, Twitch...)
pelo painel de mídia do Windows + título da janela do navegador, e entra na
mesma seção.

Sucesso: dá para esconder um jogo ou app e deixar os outros aparecendo; dá para
mostrar só o nome do app de música, sem a faixa; tudo vale na hora, e o que foi
escondido não sai do computador.

## Abordagens consideradas

| | Como | Escolha |
|---|---|---|
| A | Duas etapas: controle por item agora; vídeo depois, sem extensão (SMTC + título da janela) | **escolhida** |
| B | Extensão de navegador própria (como o PreMiD) | descartada: projeto a mais para manter e publicar nas lojas, e cada pessoa precisa instalar |
| C | Só controle por item, sem vídeo | coberta pela etapa 1 da A |

O padrão também é parecido com o "Jogos registrados" do Discord: só aparece o que
já foi visto neste computador.

## Decisões (com o porquê)

1. **Seção nova "Atividade"** em Configurações de usuário, entre Perfis e
   Privacidade e segurança (`settingsNav.ts`, id `activity`). Os dois
   interruptores saem de `PrivacySection` (`ActivityPrivacy.tsx` sai de lá).
   Por quê: a lista não cabe dentro de Privacidade. Só no desktop
   (`window.api.games || window.api.music`), como hoje.
2. **O filtro roda no PC, antes de enviar.** Item desligado nem vai para o
   servidor. Por quê: é a mesma regra de hoje ("o que não está na lista não sai
   do PC"), e não precisa de permissão nem de banco no servidor.
3. **As preferências ficam no próprio PC** (persistidas localmente, como o
   `enabled` de hoje), num store novo `activityPrefsStore` em
   `features/activity/store/`. Por quê: os stores atuais já têm duas
   responsabilidades (atividade de todos + a minha); não se adiciona nada
   neles além de ler o filtro. Sincronizar entre PCs fica fora.
4. **A lista mostra só o que já foi detectado neste PC**: nome, tipo
   (`jogo` | `musica`), última vez visto. A chave é o nome exibido (nome do
   jogo do catálogo/Steam, nome do app de música). Cresce sozinha quando algo é
   detectado.
5. **Opções por item:**
   - todos: liga/desliga; "mostrar o tempo";
   - música: "O que mostrar": tudo (música, artista e álbum) ou só "Ouvindo <app>"
     (modo discreto).
6. **Interruptor geral + "Pausar por 1 hora".** A pausa fica guardada com o
   horário de fim (sobrevive a reabrir o app) e volta sozinha.
7. **Itens novos:** "Mostrar na hora" (padrão, igual a hoje) ou "Deixar
   escondido até eu ligar".
8. **"Outros jogos da Steam"**: liga/desliga para os jogos da Steam fora do
   catálogo (`steamGames.ts`). Padrão ligado (igual a hoje).
9. **Atalho na barra do usuário** (`app/UserBar.tsx`): clicar na própria linha
   de atividade abre um menu com o que está rodando agora, cada item com
   "Esconder"/"Mostrar" (é o **mesmo** interruptor da seção, não um
   esconder temporário), "Pausar tudo por 1 hora"/"Retomar agora" e
   "Configurar atividade" (abre a seção). Sem atividade detectada, o clique
   não abre nada (comportamento de hoje).
10. **Prévia "Como os outros te veem"** na seção: cartão de perfil + linha da
    lista de membros, montados com os componentes reais (`ProfileActivities`,
    `ActivityLine`) a partir do que seria enviado.

## Protocolo (servidor e apps antigos)

Mudança no `activity:set` (`internal/platform/websocket`):

- **Música, modo discreto:** payload com `details_hidden: true` e sem
  `title`/`artist`/`album`. O servidor aceita título vazio só com essa marca e
  repassa `listening: {app, details_hidden: true, started_at, duration_ms?}`.
  Apps antigos descartam música sem título, então **não mostram nada**: a
  falha vai para o lado da privacidade.
- **Sem tempo:** campo `hide_time: true` (jogo e música). O servidor repassa;
  apps novos escondem o "há X min" e a barra de tempo. Apps antigos continuam
  mostrando o tempo até atualizar (aceito: o tempo não é dado sensível, e há
  atualização obrigatória quando for preciso).
- A carga inicial (`GET /api/presence/activities`) devolve os mesmos campos.
- Limites do servidor continuam (1 troca/s por tipo, tamanhos).

## Arquitetura (onde cada coisa mora)

- `frontend/src/renderer/src/features/activity/`
  - `lib/activityPrefs.ts`: puro. Tipos, `isShown(item, prefs, now)`,
    `applyPrefs(detected, prefs)` → o payload ou nada, registro de item novo,
    pausa vencida.
  - `store/activityPrefsStore.ts`: itens vistos, opções por item, geral,
    pausa, itens novos, Steam. Persistido.
  - `presenceActivityStore.publishMine` / `listeningStore.publishMine`: passam
    pelo `applyPrefs` antes de enviar; republicam quando as preferências mudam
    ou a pausa vence.
  - `components/ActivityQuickMenu.tsx`: o menu da barra do usuário.
  - Exibição: `ProfileActivities`, `ActivityLine`, `ListeningCard`,
    `FriendsActivity` respeitam `details_hidden` e `hide_time`.
- `frontend/src/renderer/src/features/settings/components/sections/ActivitySection.tsx`
  (+ subcomponentes `ActivityItemRow`, `ActivityPreview` na mesma pasta, se o
  arquivo passar de ~200 linhas). `ActivityPrivacy.tsx` é removido.
- `frontend/src/main/activity/gameDetector.ts` informa se o jogo veio da Steam
  fora do catálogo (campo `fromSteam` no `DetectedGame`), para o interruptor 8.
- Backend: `listening.go` (modo discreto), `activity.go` (`hide_time`), com
  testes.
- Mobile (`mobile/src/features/activity/lib/friendActivity.ts` e a tela de
  Atividade): aceitar `details_hidden` ("Ouvindo Spotify") e `hide_time`.
  O mobile não detecta nada, então lá não há seção.
- Sem ADR: segue os padrões do repo (store por responsabilidade, filtro no
  cliente, campos opcionais no WS). Sem dependência nova.

## Erros e casos de borda

- Item escondido que estava aparecendo: manda `activity:clear` do tipo na hora.
- Pausa vence com o app fechado: ao abrir, vale como despausado.
- Jogo e música ao mesmo tempo, um escondido: o outro continua.
- Item visto que sai do catálogo numa versão nova: continua na lista, sem
  efeito; não precisa limpar.
- Reconexão do WS: republica já filtrado (comportamento de hoje + filtro).

## Responsivo

- 360 px: navegação das Configurações empilha (já é assim); filtros e busca
  quebram linha; cada item mostra ícone, nome com reticências, botão de opções
  e interruptor; a prévia vai para baixo da lista.
- 768 px: lista em largura total, prévia embaixo.
- 1280 px: lista + prévia lado a lado (maquete).
- Tudo por teclado: interruptores com `role="switch"`, opções com
  `aria-expanded`, foco visível (`focus-ring`). Componentes de `shared/ui`
  (`Switch`, `Button`, `IconButton`), ícones de `shared/ui/icons`.

## Textos (rascunho da maquete: precisam de aprovação explícita)

- Seção: "Atividade"; descrição: "Escolha o que aparece embaixo do seu nome para
  amigos e membros de servidores em comum. Só jogos e apps conhecidos são
  detectados, e o que você esconde aqui nem sai do seu computador."
- Geral: "Compartilhar minha atividade" · "Ligado: o que estiver ligado na lista
  abaixo aparece para os outros." · "Desligado: ninguém vê o que você está
  jogando ou ouvindo." · "Pausado até {hora}. Ninguém vê sua atividade até lá."
  · "Pausar por 1 hora" · "Retomar agora"
- Lista: "Detectados neste computador" · "Buscar jogo ou app" · filtros
  "Todos", "Jogos", "Música" · status "Jogando agora", "Tocando agora",
  "Visto ontem", "Visto há N dias", "Escondido" · vazio: "Nada com esse nome
  entre os jogos e apps já detectados." · rodapé: "Os outros jogos e apps que a
  Salinha reconhece entram nesta lista na primeira vez que você abrir cada um."
- Opções: "O que mostrar" · "Música, artista e álbum" · "Só “Ouvindo {app}”" ·
  "Mostrar há quanto tempo estou jogando" · "Mostrar a barra de tempo da música"
  · "Aparece assim: …"
- Extras: "Outros jogos da Steam" · "Jogo aberto pela Steam que não está na
  lista da Salinha aparece com o nome da Steam." · "Quando a Salinha reconhecer
  um jogo ou app novo" · "Mostrar na hora" · "Deixar escondido até eu ligar"
- Prévia: "Como os outros te veem" · "Na lista de membros" · "Nada aparece
  agora: para os outros você está só online."
- Atalho: "Sua atividade agora" · "Esconder" · "Mostrar" · "Pausar tudo por 1
  hora" · "Retomar agora" · "Configurar atividade" · linha "Atividade pausada"

## Fora de escopo

- "Assistindo" (vídeo): etapa 2, spec própria.
- Sincronizar preferências entre computadores.
- Escolher **quem** vê (só amigos, por servidor).
- Extensão de navegador.
- Seção no app Android ou no navegador.

## Verificação de ponta a ponta

1. Testes unitários de `activityPrefs.ts` (filtro, pausa, item novo, modo
   discreto, sem tempo) e do store; testes Go de `listening.go`/`activity.go`
   (aceita `details_hidden` sem título, recusa título vazio sem a marca,
   repassa `hide_time`); testes de componente da seção, do menu rápido e da
   exibição (desktop e mobile).
2. Electron local com dois usuários: abrir um jogo do catálogo e o Spotify;
   esconder o jogo na seção → some na lista de membros do outro usuário, a
   música continua; modo discreto → o outro vê "Ouvindo Spotify" sem faixa;
   pausar → some tudo, "Retomar" volta; atalho da barra faz o mesmo.
3. App antigo (build da `main`) vendo um usuário em modo discreto: não mostra a
   música.
4. Layout em 360, 768 e 1280 px; navegação só por teclado.
5. `node scripts/affected-tests.mjs pr` verde.
