# Rank global de servidores (#756) — design

- Data: 2026-12-10
- Issue: #756 (proposta da comunidade, 11 a 0)
- Mockup aprovado: https://claude.ai/artifact/6H7K9HeBFt69ThX9T3JT6B

## Intenção

Os servidores da Salinha ganham um placar global, como o "Rank global" de pessoas
que já existe. A posição vem do **nível do servidor** que já é calculado
(ADR 0016, `internal/serverlevel`): nada de regra nova de pontuação.

Como todo servidor hoje é privado, mostrar nome e ícone para quem é de fora é
novidade. Por isso: vem **ativado por padrão** para todos, quem administra pode
**ocultar** (o servidor continua no rank como "Servidor oculto") e **todo mundo
é avisado uma vez** por um modal depois de atualizar.

## Metas

1. Aba **Servidores** na tela Rank global (desktop, web e app Android).
2. Opção **"Mostrar nome e ícone no rank global"** nas configurações do
   servidor (Visão geral), ligada por padrão; muda quem é dono ou tem
   **Gerenciar servidor**.
3. **Modal de anúncio** que abre uma vez para cada pessoa depois de atualizar,
   com o aviso em destaque.
4. O modal nasce como **mecanismo de anúncios reaproveitável**: o próximo
   anúncio é um item numa lista e um componente de conteúdo.

## Não metas

- Mudar como o XP de servidor é ganho, a curva ou o teto.
- Tirar um servidor do rank (ocultar só esconde nome e ícone).
- Servidores públicos, tela de descobrir servidores, entrar pelo rank.
- Guardar no servidor quem já viu o anúncio (ver Abordagens).

## Anti-metas (falhou mesmo funcionando se…)

- O **nome ou o ícone** de um servidor oculto chega a quem não é membro, mesmo
  escondido na resposta da API.
- A aba **Pessoas** muda de comportamento, visual ou rota.
- O anúncio **briga** com o modal de atualização obrigatória, de Novidades ou
  com a votação do nome (dois modais ao mesmo tempo).
- O anúncio volta a abrir depois de fechado no mesmo aparelho.

## Restrições do repo

- CRAP ≤ 15, sem god files, pastas por feature, sem dependência nova, TDD.
- Nada novo em `callStore`/`chatStore`/`serverStore` nem em `call/service.go`.
- Responsivo de 360 px a telas largas; ícones de `shared/ui/icons`, `Button`,
  tokens, `focus-ring`.
- Não usar o nome do outro app em código, docs, commits e PRs.

## Abordagens consideradas

Comum a todas: o rank lê `server_levels`, a coluna nova
`servers.show_in_ranking boolean NOT NULL DEFAULT true`, a censura feita no
backend por quem pede.

Onde guardar "já viu o anúncio":

1. **No aparelho (localStorage / armazenamento do app).** Mais simples, segue o
   padrão das Novidades (`seenVersion`). Custo: quem usa desktop e web vê uma
   vez em cada. **Escolhida.**
2. Na conta (coluna/tabela + rota). Uma vez por pessoa em qualquer aparelho, mas
   backend a mais só para isso.
3. Como item do modal de Novidades. Quase nada de código, mas perde o destaque e
   o desenho aprovados.

Escolha do usuário: opção 1, e um sistema de anúncios genérico para reaproveitar.

## Desenho

### Backend (PR 1)

**Migration `000242_server_ranking_visibility`**: `ALTER TABLE servers ADD
COLUMN show_in_ranking boolean NOT NULL DEFAULT true` (down remove a coluna).

**Rank** — arquivos novos em `internal/serverlevel/` (o pacote dono de
`server_levels`), no molde de `internal/level/ranking*.go`:

- `ranking.go` (serviço + cache de 60 s do top 100), `ranking_repository.go`,
  `ranking_privacy.go` (censura por quem pede), `ranking_handler.go`, testes.
- Entra no rank: servidor com `xp > 0`. Ordem: `xp DESC, updated_at ASC, id ASC`
  (mesma lógica de desempate do rank de pessoas).
- Linha (`ServerRankingEntry`): `position`, `server_id`, `name`, `icon_url`,
  `hidden`, `is_member`, `member_count`, `level`, `xp`.
- **Censura** (depois do cache, numa consulta de membros para os ids da
  página): servidor com `show_in_ranking = false` e quem pede **não é membro**
  → `hidden = true`, `name = ""`, `icon_url = null`, **`server_id = ""`** (o id
  não serve de atalho). Membro vê normal, com `hidden = false` e um selo de
  "oculto para quem é de fora" opcional no app (`show_in_ranking` não vai na
  linha; o app usa `is_member`).
- **Meus servidores** (`mine`): posição de cada servidor de que quem pede é
  membro e que entra no rank, numa consulta com `RANK()`/contagem como `RankOf`.
  Lista vazia se nenhum.
- Rota: `GET /server-ranking?limit=100` (auth). Não usar `/servers/ranking`:
  evita disputar com `/servers/:id`. Registrada em `serverlevel/routes.go`;
  ligação em `cmd/wire_*.go` onde o `serverlevel` já é ligado.
- Resposta: `{ "entries": [...], "mine": [{ "server_id", "name", "icon_url",
  "position", "level", "xp" }] }`.

**Opção de visibilidade** — no domínio `server`:

- `Server` ganha `ShowInRanking bool json:"show_in_ranking"` (campo aditivo; o
  repositório lê e escreve a coluna).
- `PUT /servers/:id/ranking-visibility` `{ "show": bool }`, protegido por
  `requireManageServer` (dono passa por ela). Arquivo novo
  `ranking_visibility_handler.go` para não engordar `settings_handler.go`.
- Registra no registro de auditoria como as outras configurações, e emite o
  evento de atualização de servidor que o app já escuta, para a tela aberta
  refletir.
- O cache do rank pode demorar até 60 s para refletir a troca: aceito (a censura
  usa o valor do cache; anotar no código).

### Desktop e web (PR 1)

**Rank** (`features/ranking/`):

- `pages/Ranking.tsx` ganha abas **Pessoas | Servidores** (tablist acessível,
  setas do teclado). A aba Pessoas renderiza **o mesmo** `RankingView` de hoje.
  Aba escolhida na URL (`/ranking?aba=servidores`) para o botão "Ver o rank"
  do anúncio abrir direto nela.
- Novo, sem tocar os atuais: `api/serverRanking.ts`,
  `store/serverRankingStore.ts`, `lib/serverRanking.ts` (pódio e resto, como
  `splitRanking`), `components/ServerPodiumCard.tsx`,
  `components/ServerRankRow.tsx`, `components/MyServersBar.tsx`,
  `pages/ServerRankingView.tsx`.
- Oculto: ícone de olho riscado (adicionar `EyeOffIcon` em `shared/ui/icons`
  se não houver), nome "Servidor oculto" em itálico e cor `text-secondary`.
- Vazio: "Nenhum servidor no rank ainda." Erro e carregando: mesmos padrões da
  aba Pessoas.

**Configurações do servidor**: componente novo
`features/servers/components/settings/RankingVisibilitySetting.tsx` (switch +
prévia de como quem é de fora vê), colocado na Visão geral. Só aparece
habilitado para quem tem Gerenciar servidor; para os outros, não aparece.

**Anúncios** (feature nova `features/announcements/`):

- `lib/announcements.ts`: lista `ANNOUNCEMENTS: { id: string; Content:
  ComponentType<{ onClose(): void }> }[]`, em ordem. Primeiro item:
  `rank-global-servidores`.
- `lib/seenAnnouncements.ts`: lê e grava os ids vistos no localStorage
  (`salinha.announcements.seen`, um array JSON; valor corrompido = vazio).
- `lib/nextAnnouncement.ts`: função pura, devolve o primeiro anúncio da lista
  que não foi visto (ou nulo).
- `components/AnnouncementGate.tsx`: mostra o próximo anúncio; fechar
  (Entendi, X, Esc, clique fora ou "Ver o rank") grava como visto. Sem anúncio
  pendente, renderiza o `fallback`.
- **Ordem com os outros modais**: o `ReleaseGate` já tem a vaga `idle` (usada
  pela votação do nome) que só aparece quando não há atualização obrigatória
  nem Novidades. O `App.tsx` passa a usar
  `idle={<AnnouncementGate fallback={<NameVoteGate />} />}`. Assim nunca abrem
  dois modais juntos, e o anúncio vem depois das Novidades.
- `components/ServerRankingAnnouncement.tsx`: o conteúdo do mockup (selo
  Novidade, pódio desenhado com tokens, título, texto, caixa de destaque em
  `warning`, botões **Ver o rank** e **Entendi**). Usa `shared/ui/Modal`; no
  celular/web estreita o `Modal` já se adapta (conferir em 360 px).
- Como lançar o próximo: criar o componente de conteúdo e acrescentar
  `{ id, Content }` na lista. Documentar isso no topo de `announcements.ts`.
- Quem vê: **todo mundo logado**, inclusive conta nova (decisão minha; ver
  Calls).

### App Android (PR 2, `mobile/`)

Depende do backend do PR 1 no ar (ou na mesma base de teste).

- `src/features/ranking/`: abas Pessoas | Servidores no `RankingScreen`, arquivos
  novos para api/store/lib/componentes de servidor, no mesmo espírito do
  desktop (lógica pura portada por cópia adaptada, ADR 0021).
- `src/features/servers/components/settings/`: `RankingVisibilitySetting` na
  `OverviewSection`.
- `src/features/announcements/`: mesma lista, mesma função pura, "vistos"
  guardados no armazenamento que o app já usa para preferências
  (`expo-secure-store`, como os stores de voz/soundboard). O anúncio abre como
  folha de baixo (bottom sheet) como no mockup do celular, montado no layout do
  app depois do login, sem disputar com o aviso de atualização do APK (não
  abrir enquanto o `AppUpdatePrompt` estiver na tela).
- Responder pela navegação: "Ver o rank" abre `/ranking` na aba Servidores.

## Textos (aprovados no mockup)

- Título: "Chegou o rank global de servidores"
- Corpo: "Agora os servidores da Salinha também têm um placar. A posição vem do
  nível do servidor, que sobe com a atividade dos membros: mensagens, calls,
  lives e gente nova."
- Destaque: "**Já vem ativado em todos os servidores, com nome e ícone
  visíveis.** Administra um servidor e prefere esconder? É só desativar nas
  configurações dele. O servidor continua no rank, mas aparece como **Servidor
  oculto**." + "Configurações do servidor › Visão geral › Rank global"
- Botões: "Ver o rank", "Entendi". Sem botão de abrir configurações (quem tem
  vários servidores não teria como escolher).
- Configuração: "Mostrar nome e ícone no rank global" + "O servidor sempre
  entra no rank pelo nível. Com esta opção desligada, quem não é membro vê o
  servidor como Servidor oculto, sem nome nem ícone. Os membros continuam vendo
  normal."
- O caminho citado no texto precisa bater com o nome real da seção no app; se
  a seção não se chamar "Visão geral", ajustar o texto (e avisar).

## Testes que importam

- Backend: censura (oculto + não membro → sem nome/ícone/id; membro vê),
  ordem e desempate, `mine`, cache, permissão da rota de visibilidade (sem
  Gerenciar servidor → 403), teste de banco da migration e das consultas.
- Desktop: `nextAnnouncement` (vistos, ordem, lista vazia), `seenAnnouncements`
  (JSON corrompido), gate (fechar grava; com anúncio não mostra fallback),
  abas do rank (Pessoas inalterada), linha oculta, switch da configuração.
- Mobile: os mesmos de lógica pura + tela do rank e a configuração.

## Entrega

- **PR 1** `feat(ranking): rank global de servidores` (backend + desktop/web),
  base `develop`. ADR novo para o mecanismo de anúncios.
- **PR 2** `feat(mobile): rank global de servidores no app`, base `develop`,
  depois do PR 1 (ou empilhado nele até o merge).

## Calls que fiz (conferir)

- Rank fica em `internal/serverlevel` e não num pacote novo.
- Rota `GET /server-ranking` (não `/servers/ranking`).
- `server_id` também vai vazio para o oculto visto de fora.
- Anúncio aparece também para conta nova, não só para quem atualizou.
- Até 60 s para a troca de visibilidade aparecer no rank (cache).
- Configuração não aparece para quem não pode mudá-la.

## Fica para quem implementar

- Nome exato dos componentes e do evento de servidor a reaproveitar.
- Onde exatamente montar o gate no layout do app Android.
- Ajustes finos de layout para 360 px.
