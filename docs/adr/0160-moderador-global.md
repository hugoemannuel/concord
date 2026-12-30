# 0160. Moderador global: suspender e banir pelo perfil, com o papel numa tabela

- Status: aceito
- Data: 2026-12-29
- Relacionado: [0097](0097-painel-do-time-em-admin.md), [0132](0132-aviso-e-punicao-pela-denuncia.md)

## Contexto

Punir uma conta na Salinha inteira só era possível para o time (`TECH_TEAM_USER_IDS`), pelo painel ou por uma denúncia.
Queremos que pessoas de confiança ajudem sem entrar no painel, onde há e-mail, reset de senha e exclusão de servidor, e que
a punição seja feita direto do perfil. O papel precisa ser dado e tirado pelo app, sem mexer no `.env`.

## Opções consideradas

**Onde guardar o papel**

1. Outra lista no `.env`. Simples, mas pede acesso à VPS e reinício.
2. Papéis com permissões configuráveis, como no Mastodon. Flexível, mas temos um papel só.
3. **Uma tabela com um papel fixo, como o moderador do Discourse (escolhida).**

**O que é o "timeout" global**

1. Silenciar: a pessoa entra, mas não escreve nem fala. Exige uma checagem nova em mensagens, DMs, calls, fórum e bots.
2. **Suspensão com prazo curto (10 min a 30 dias) (escolhida).** Reusa `users.suspended_at`, a trava única do ADR 0132.

## Decisão

- `global_moderators` guarda o papel. Quem dá e tira é o painel do time (`/admin/usuarios/:id/moderador`), com auditoria.
- `moderacao.Direct` pune sem denúncia (`/salinha/moderation/users/:id`) e reusa `account_punishments`, o laço que libera as
  suspensões vencidas e o e-mail de banimento.
- `account_punishments.by_moderator` separa as punições: um moderador não troca nem tira a do time. Sem isso, uma suspensão
  de 10 minutos soltaria quem o time baniu.
- Moderador não age sobre o time nem sobre outro moderador; ninguém age sobre bot, visitante ou a si mesmo.
- O banimento direto mantém os servidores da pessoa. Apagar ou passar servidor continua só na denúncia, com o time.
- Toda ação vai para `admin_audit_log`, que só o time lê.

## Consequências

- Boas: nenhuma checagem de acesso nova no resto do sistema; o papel vale na hora (evento `moderation:access`).
- Ruins: não há "só silenciar" global. O perfil de quem foi banido responde 404, então a reativação sai pelo menu de contexto
  do nome numa mensagem ou pelo painel.
- O app Android ainda não tem o botão.

## Fontes

- [Mastodon: roles](https://docs.joinmastodon.org/admin/roles/) e [moderação](https://docs.joinmastodon.org/admin/moderation/)
- [Discourse: status, papéis e permissões](https://meta.discourse.org/t/understanding-user-statuses-roles-and-permissions/35171)
