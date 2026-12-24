# Bots, webhooks e vitrine pelo app (tarefa portal)

Contrato: Bots, Webhooks e "O que a pessoa consegue fazer" (sessão 28). Segue os padrões do repo
(feature por pasta, store por responsabilidade, confirmação do convite no AppShell): sem ADR.

## Decisões

- **Link de adicionar** igual ao convite: `/bots/:id/adicionar` guarda o bot num store (com cópia em
  `sessionStorage`, para sobreviver ao login) e a confirmação abre no AppShell, por cima de onde a pessoa está.
- **Começo rápido** é a primeira aba da ficha do bot: depois de criar, a pessoa já cai nele.
- **Encaixes**: `features/bots/lib/rulesEditorSlot.ts` (editor de regras, tarefa semcodigo) e a lista de abas
  de `BotsSection` (tokens pessoais, tarefa mcp).
- **"Seu bot está online"** lê o status do perfil, que é o que o resto do app mostra.
- **"Testar agora"** do webhook usa o próprio endereço, sem login: testa o que o serviço de fora vai usar.
- **Backend**, só o que faltava para a tela: dono e visibilidade na ficha pública, a ficha pública para quem
  divide servidor com o bot, e `GET /api/bots/:botId/servers` (onde a pessoa pode instalar, com o que ela pode dar).

## Passos (cada um com teste primeiro)

1. Backend: `owner`, `visibility`, ficha para quem divide servidor, `targets`.
2. `features/bots/{api,lib,store}`: tipos, erros, permissões em frases, link, rascunho, prompt, passos do SDK.
3. Seção Configurações → Bots e API: lista, criar, ficha (Começar, Perfil, Acesso, Avançado), vitrine.
4. Adicionar a um servidor: link, clique no app, confirmação.
5. Configurações do servidor → Bots.
6. `features/webhooks`: seção do servidor e atalho em Editar canal.
7. Cartão de perfil do bot comunitário e menu de contexto.
8. Revisão do time em `/time/bots`.
9. Capturas em 360, 768 e 1280 px, revisão por subagente, `affected-tests pr`.
