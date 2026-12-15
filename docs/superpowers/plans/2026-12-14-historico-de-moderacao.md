# Plano: banir e expulsar com motivo e provas; histórico visto ao aprovar entrada (#788)

Desenho e alternativas: [ADR 0100](../../adr/0100-registro-de-ma-conduta-visto-ao-aprovar-entrada.md).

## Contrato da API (novo domínio `internal/conduta`)

| Rota | Quem | O quê |
|---|---|---|
| `POST /servers/:id/conduta/bans` multipart: `data` = `{"user_id","reason"}`, `proof` ×1–4 | Banir membros + hierarquia | bane (server.Moderation.Ban) e grava o registro |
| `POST /servers/:id/conduta/kicks` (igual) | Expulsar membros + hierarquia | expulsa e grava o registro |
| `GET /servers/:id/conduta` | Banir ou Expulsar membros | os registros que o servidor fez (até 100) |
| `DELETE /servers/:id/conduta/:recordId` | Banir (registro de ban) / Expulsar (de kick) | retira (apaga registro e imagens) |
| `GET /servers/:id/join-requests/:requestId/conduta` | Gerenciar servidor; pedido pendente do servidor | os registros visíveis de quem pediu (até 20) |
| `GET /servers/:id/conduta/provas/:proofId` | o servidor que registrou (Banir/Expulsar) ou Gerenciar servidor com pedido pendente da pessoa | a imagem |
| `GET /servers/:id/join-requests` | (já existe) | cada pendente ganha `conduct_records` (contagem visível) |

Rotas antigas de banir/expulsar não mudam (= "Outro motivo").

## Tarefas (TDD em cada uma)

1. Migration 000255 (`conduct_records`, `conduct_proofs`), up e down (a 000249 reservada entrou na develop com os palpites, #801).
2. `internal/conduta`: model, repository (+ teste de banco), service (regras de quem vê,
   retirar, ocultar; fakes), leitura do multipart com várias provas, handler e rotas, faxina
   das imagens sem registro. `cmd/wire_conduta.go` e uma linha no `wire.go`.
3. `internal/joinrequest`: `Pending.ConductRecords` preenchido por uma interface pequena
   (`ConductCounter`), opcional.
4. `internal/accountdeletion`: as imagens de prova entram nos arquivos apagados com a conta.
5. Front `features/conduta`: api (multipart e blob com token), lib pura (validação do
   formulário), `ConductReasonForm` (Má conduta / Outro motivo, texto, provas), modais de
   banir e expulsar usando o formulário (saem do `ModerationHost`), lista de registros do
   servidor na aba Banimentos com Retirar, pergunta "retirar também?" ao desbanir,
   `ConductHistory` na análise do pedido de entrada (aviso + registros + provas ampliadas).
6. Mobile: `conduct_records` no tipo e o aviso "tem histórico" na linha do pedido.
7. Changelog, verificação com curl contra o Postgres descartável, `affected-tests pr`,
   revisão por subagente.

Sem refactor estrutural prévio: o `ModerationHost.tsx` (216 linhas) perde os modais de banir
e expulsar para arquivos novos na mesma mudança.
