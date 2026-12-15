# 0097. Painel do time em `/admin`, dentro do monólito, com auditoria própria

- Status: aceito
- Data: 2026-12-14

## Contexto

As ferramentas do time tech estão espalhadas: o `/observabilidade` (só leitura,
para quem tem o badge Fundador), a tela de Avisos e várias tarefas que só existem
como SQL rodado na VPS (`docs/HOSPEDAGEM.md`: liberar conta sem e-mail confirmado,
dar o badge Fundador...). O time quer uma tela só, com números para bater o olho e
ações de gerenciamento, sem entrar na VPS no dia a dia.

Forças: quem pode entrar tem que ser conferido no servidor (é o painel mais
poderoso do app); toda ação precisa deixar rastro de quem fez o quê; a VPS é pequena
(nada de serviço novo); outras áreas vão ganhar abas depois (a admin-envios faz
Comunicados, Avisos e Apoio em paralelo), então somar uma aba não pode exigir mexer
em vários lugares; nada de conteúdo de mensagem no painel.

## Opções consideradas

1. **Painel pronto de terceiros** (Retool, Appsmith, AdminJS, Metabase apontado
   para o Postgres). Telas rápidas, mas: o self-host do Retool é pago e pesado; Appsmith
   e Metabase são serviços novos na VPS de 2 vCPU; todos falam direto com o banco, o
   que pula as regras de domínio (suspender sem derrubar o WebSocket, confirmar e-mail
   sem limpar o cache) e abre um caminho de escrita sem auditoria. Dependência nova.
2. **Serviço de admin separado** (outro binário/porta, com o próprio login). Isola, mas
   duplica sessão e regras, e as ações que precisam do estado em memória (derrubar o
   WebSocket, presença, chamadas) não estão lá.
3. **Módulo `internal/admin` no monólito + feature `admin` no app** (o padrão do repo):
   acesso pela lista `TECH_TEAM_USER_IDS` (a mesma regra dos Avisos), leitura por um
   modelo de leitura próprio (SQL de consulta, só `SELECT` com `LIMIT`), escrita sempre
   pelo domínio dono através de interfaces pequenas ligadas no `cmd/wire_admin.go`.

## Decisão

Opção 3.

- **Acesso:** `admin.RequireTeam` em todo `/api/admin/...` responde 404 a quem não é do
  time (nem confirma que o painel existe). No app, a rota `/admin/:aba?` pergunta
  `GET /api/admin/acesso`; o atalho no hub de Melhorias aparece só para quem pode enviar
  avisos (a mesma lista).
- **Registro de abas:** `features/admin/lib/adminTabs.tsx` exporta `ADMIN_TABS`
  (`{ id, label, Component }`); `/admin/<id>` abre a aba. Aba nova = uma entrada. A
  barra de abas e o número de resumo saem do `/observabilidade` para `shared/ui`
  (`TabBar`, `StatTile`) e servem aos dois painéis.
- **Leitura:** o `admin` consulta as tabelas dos outros domínios só para ler (visão geral,
  busca de contas e servidores). É um modelo de leitura de back-office: não muda regra de
  ninguém e não cresce `user/`, `server/` nem `auth/`. Nenhuma consulta toca conteúdo
  de mensagem; a contagem de mensagens do dia usa os índices por canal e por conversa.
  A visão geral fica 30 s em cache.
- **Escrita:** cada ação vai ao dono da regra: confirmar e-mail (`user`), encerrar
  sessões, suspender e reativar (`auth`), badge Fundador (`badge`). A suspensão é uma
  coluna nova `users.suspended_at` (o `users.active` de hoje marca o "Usuário removido"
  e não barra login nenhum, então não serve). Ela vale num ponto só: a consulta da versão
  da sessão (`auth`, ADR 0039) devolve "conta suspensa", o que recusa o token de acesso,
  o WebSocket, o refresh e a emissão de tokens novos; o login responde 403 com a mensagem
  clara, só depois da senha certa (não revela a conta a quem não sabe a senha).
- **Auditoria:** tabela própria `admin_audit_log` (quem, ação, alvo, quando, detalhe JSON
  de até 4 KB), só de acréscimo: o painel não edita nem apaga entradas. O registro de
  auditoria dos servidores (`internal/audit`) é outra coisa (ações de moderação dentro de
  um servidor, visto por quem tem `VIEW_AUDIT_LOG`). Outras áreas gravam com
  `admin.NewAuditLog(db).Record(ctx, admin.Entry{...})`.
- **Travas:** ninguém age sobre conta de bot nem sobre o "Usuário removido"; ação
  destrutiva (encerrar sessões, suspender, tirar o Fundador) não vale na própria conta;
  agir sobre outra pessoa do time pede a mesma confirmação e fica marcado na auditoria.

## Consequências

- O dia a dia do time sai da VPS; o SQL do `docs/HOSPEDAGEM.md` fica como plano B.
- Uma aba nova (frontend) é uma entrada no registro; uma ação nova (backend) é um método
  no dono da regra, uma interface pequena no `admin` e uma linha no `wire_admin.go`.
- O modelo de leitura acopla o `admin` ao esquema das tabelas lidas: mudar uma coluna
  de `users` ou `servers` pede olhar também `internal/admin/*_repository.go` (os testes
  de banco do pacote pegam a quebra).
- A suspensão depende do cache de versões da sessão (1 min, esquecido na hora pela
  própria suspensão; uma leitura que começou antes do "esquecer" não entra no cache).
  Suspender por SQL na mão leva até 1 min para valer. A suspensão e o fim das sessões
  vão ao banco na mesma transação: não existe conta suspensa com sessão viva.
- O que a suspensão não derruba na hora (igual ao "sair de todos os dispositivos"): o
  token do LiveKit de quem já está numa chamada (até 6 h; o app normal sai quando a
  sessão cai) e os links de mídia já emitidos (até 1 h). Tirar a pessoa da sala de voz
  na suspensão fica como próximo passo.
- Voltar o backend para antes da migration 000252 reativa as contas suspensas.
- Os ids são comparados em minúsculas (`normalID`): a trava da própria conta e a marca
  de "alvo do time" não dependem da caixa do id na URL nem no `TECH_TEAM_USER_IDS`.
- Próximos passos (fora desta entrega): apagar conta, apagar servidor, trocar dono,
  mexer em créditos e pontos; motivo da suspensão visível para a própria pessoa.

## Fontes

- OWASP Logging Cheat Sheet (ações de administradores, quem/o quê/quando, trilha
  que o admin não edita): https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- Dados entre módulos num monólito modular (modelo de leitura próprio):
  https://dev.to/lukaszreszke/sharing-data-between-modules-in-modular-monolith-50on
  e https://dzone.com/articles/modular-monolith-architecture-overview
- Painéis prontos e seus custos de self-host: https://retool.com/blog/admin-panel-comparison
  e https://dev.to/selfhostingsh/appsmith-vs-tooljet-598f
- Padrão "Tabs" do WAI-ARIA APG (barra de abas reaproveitada):
  https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
