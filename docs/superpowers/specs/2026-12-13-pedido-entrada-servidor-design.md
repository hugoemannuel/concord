# Pedido de entrada em servidor do rank (#783)

Proposta da comunidade (liz, 6x0): quem vê um servidor **não oculto** no rank
global de servidores (#756) pode pedir para entrar; alguém da administração do
servidor aprova ou recusa.

## Decisões

- **Quem recebe pedidos**: todo servidor que aparece com nome no rank global, ou
  seja, está no top 100 (`serverranking`) com `servers.show_in_ranking = true`. Sem
  opção separada (decisão do usuário: "aparecer já basta"). Servidor oculto ou fora
  do top 100 não recebe pedidos novos; os que já estão pendentes continuam
  valendo.
- **Quem aprova**: quem tem **Gerenciar servidor** (o dono e Administrador incluídos), a
  mesma permissão da opção do rank.
- **Quem pode pedir**: não membro, não banido, com e-mail verificado
  (`requireVerified`, como entrar por convite). Um pedido pendente por pessoa e
  servidor; pedir de novo devolve o mesmo (idempotente). A pessoa pode cancelar.
  Limite de 10 pedidos por hora por pessoa (`ratelimit.ByUser`).
- **Recusa**: a pessoa pode pedir de novo 24 h depois da recusa.
- **Aprovação**: entra como membro pelo mesmo caminho do convite (evento
  `server:member:join`, boas-vindas). Se foi banida
  depois de pedir, a aprovação falha e o pedido é recusado.
- **Onde se pede**: desktop/web, no "Perfil do servidor" (o cartão que o rank já
  abre), com um rodapé de ação. No app Android, a linha/pódio do rank fica
  tocável e abre uma folha com o mesmo rodapé.
- **Onde se aprova**: seção nova "Pedidos de entrada" nas configurações do servidor
  (desktop e app), com a contagem de pendentes no item da navegação.
- **Tempo real**: `server:join_requests` (pedido novo ou resolvido) vai para a sala
  `server:<id>`, só para quem tem Gerenciar servidor; `join_request:resolved` vai
  para `user:<id>` de quem pediu (aprovado: recarrega a lista de servidores e
  mostra um aviso; recusado: só atualiza o estado do botão).
- **Fora**: mensagem no pedido, push para admins, aviso por bot/DM e linha no
  registro de auditoria.

## Arquitetura

Segue o padrão do repo, sem ADR: domínio novo `backend/internal/joinrequest`
(model → repository → service → handler → routes, ligação em
`cmd/wire_join_requests.go`). O que ele usa de outros domínios entra por interfaces
pequenas: `serverranking.Service.Listed`, `server.Service.Admit` (extraído de
`JoinByCode`/`AcceptInvite`, que hoje duplicam "adicionar membro + publicar +
boas-vindas") e `permission.Service`. Desktop em `features/joinrequests/`, app em
`mobile/src/features/joinrequests/` (cópia adaptada da lógica pura, como o resto do app).

Entrega: dois PRs, como no #756. PR 1 (backend + desktop/web) e PR 2 (Android), o
segundo em cima do primeiro.
