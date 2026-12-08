# Plano: Atividade, escolher o que mostrar (etapa 1)

Spec: [2026-12-08-atividade-escolher-o-que-mostrar-design.md](../specs/2026-12-08-atividade-escolher-o-que-mostrar-design.md)
Branch: `feat/atividade-escolher` · Execução inline (executing-plans), TDD em cada tarefa.

## Ajustes ao implementar (decididos aqui, conferir no PR)

- **Atalho**: o botão do perfil na barra do usuário já abre o cartão de perfil
  (não dá para ter um botão dentro dele). O atalho vira um botão próprio na
  barra, ao lado da engrenagem, que só aparece com algo detectado (ícone de
  controle ou de nota musical) e abre o menu.
- **Steam fora do catálogo**: o renderer já sabe (o jogo detectado vem com
  `appId` só nesse caso). O main não muda.
- **Migração**: quem tinha desligado o jogo (ou a música) nas opções antigas
  continua sem mostrar: os itens desse tipo começam escondidos na lista nova.
  Os dois desligados → interruptor geral desligado.
- **Detecção sempre ligada com login** (antes parava com o interruptor
  desligado): a lista precisa aprender o que roda. Nada sai do PC por isso.
- **Limite de 1 troca/s do servidor**: ao mudar uma preferência, o app publica
  na hora e de novo 1,1 s depois (o servidor ignora repetição), para a última
  escolha nunca se perder. Limpar não tem limite.

## Tarefas

1. **Servidor: `hide_time` no jogo** (`activity.go`). Teste: o campo vai para o
   público e entra no `sameGame`.
2. **Servidor: música em modo discreto** (`listening.go`). Testes: aceita
   `details_hidden` sem título e apaga título/artista/álbum; recusa título
   vazio sem a marca; repassa `hide_time`.
3. **Renderer, lib pura `activityPrefs.ts`**: tipos, `noteSeen`, `isPaused`,
   `gamePayloadFor`/`listeningPayloadFor` (filtro + modo discreto + tempo),
   `seenLabel`, migração. Testes primeiro.
4. **Store `activityPrefsStore.ts`** (persistido) + testes.
5. **Stores de atividade passam pelo filtro**: `presenceActivityStore` e
   `listeningStore` perdem `enabled`/`setEnabled`, registram o item visto e
   publicam o payload filtrado. Bridges: detecção com login, republicam em
   mudança de preferência e no fim da pausa (`useActivityPrefsRepublish`).
6. **Exibição dos campos novos**: `sanitizeActivity`/`sanitizeListening`,
   `activityLine`, `listeningSummary`, `ActivityLine`, `ProfileActivities`,
   `ListeningCard`, `ActivityCard`. Testes.
7. **Seção Configurações → Atividade**: `settingsNav` (id `activity`),
   `ActivitySection` + `ActivityItemRow` + `ActivityPreview`; remove
   `ActivityPrivacy` de Privacidade. Testes de componente.
8. **Atalho na barra do usuário**: `ActivityQuickMenu` + botão em `UserBar`.
   Teste de componente.
9. **Mobile**: `friendActivity.ts` aceita `details_hidden`/`hide_time`;
   `FriendsActivity` mostra "Ouvindo <app>" e esconde o tempo. Testes.
10. **Docs**: `docs/ATIVIDADE.md` (Privacidade).
11. **Pré-PR**: `node scripts/affected-tests.mjs pr`, CRAP, design, responsivo.
