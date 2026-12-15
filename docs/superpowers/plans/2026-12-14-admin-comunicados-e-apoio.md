# Plano: abas Comunicados, Avisos e Apoio do painel do time

Data: 2026-12-14. Branch `feat/admin-comunicados-e-apoio`. ADR 0098. Migration 000257.

## Decisões

- O envio continua síncrono no `POST` (o `comunicado.Service` já é um por vez e não
  depende da conexão de quem pediu). Andamento: `GET /andamento` leve, que a tela consulta
  a cada segundo enquanto o `POST` roda (padrão "status endpoint"; SSE/WebSocket seria
  mais peça para um envio de segundos).
- Histórico na tabela `comunicado_envios` (000257): uma linha por envio, aberta antes do
  primeiro destinatário e fechada com o resultado. A rota interna grava com `pela_vps`.
- Travas do painel (só no painel; a rota interna fica igual):
  1. time tech (`TECH_TEAM_USER_IDS`) conferido no handler;
  2. o envio de verdade (todas ou lista) exige um "mandar só para mim" do mesmo texto
     pela mesma pessoa nas últimas 24 h (conferido no servidor, não só na tela);
  3. "todas as contas" pede digitar o número de contas na tela;
  4. o mesmo texto para todas as contas há menos de 10 min volta 409 `repeated`; a tela
     mostra quando foi e só reenvia com `confirm_repeat`;
  5. limite de 10 envios por minuto por pessoa.
- Apoio: `GET /api/admin/apoio` num tipo novo do `internal/apoio` (`TeamReport`), sem
  mexer no `Service` público. Posição pela mesma regra do ranking (`Rank`).
- Avisos: a aba reaproveita `AvisosAdminView` de `features/announcements`.

## Tarefas (cada uma com teste antes)

1. Migration 000257 (`up`/`down`).
2. `comunicado`: histórico (repo + serviço), andamento, travas do painel, busca de contas.
3. `comunicado`: `AdminHandler` e rotas em `/api/admin/comunicados`; wire sempre liga o
   painel, a rota interna segue exigindo o token.
4. `apoio`: relatório do time e rota `/api/admin/apoio`.
5. Front: `features/admin/{api,hooks,lib,components}/envios/**` com as três abas.
6. Registro no `adminTabs` se já estiver na develop; senão, fica para o orquestrador.
7. ADR 0098, `docs/HOSPEDAGEM.md`, verificação (`affected-tests pr`, curl, telas).
