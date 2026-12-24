# Plano: OAuth, tokens pessoais e servidor MCP

Contrato: sessão 28 (bots, API, webhooks, plugins e MCP). Arquitetura: [ADR 0135](../../adr/0135-mcp-e-oauth-dentro-do-monolito.md).

## Backend

1. `internal/oauth/redirect.go`, `pkce.go`, `config.go`: regras puras (URI, PKCE, audiência). Teste por tabela.
2. Migration `oauth`: `oauth_clients`, `oauth_grants`, `oauth_codes`, `oauth_refresh_tokens` e
   `api_credentials.grant_id` (apagar a autorização apaga os tokens dela).
3. `linkpreview.FetchJSON` (SafeClient sem redirecionamento, com teto) e `oauth/document.go`
   (Client ID Metadata Document com cache).
4. `oauth/authorize.go` (conferir, consentir, negar) e `oauth/token.go` (trocar, renovar, revogar);
   repositório; faxina. Um teste por ataque: código repetido, verificador errado, `redirect_uri`
   parecida, outro cliente, refresh repetido, audiência trocada, sessão encerrada, conta suspensa.
5. Handlers, rotas e `cmd/wire_mcp.go`; tokens pessoais em `apicredential/handler.go`.
6. `internal/mcp`: `protocol.go` (JSON-RPC e as duas eras), `dispatch.go` (pedido por dentro),
   `tool.go` (tabela, esquema, validação), `result.go` (enxugar e marcar terceiros),
   `tools_*.go` (uma lista por área), `compose_*.go` (ferramentas que juntam passos), `image.go`.
7. Teste com o roteador de verdade: toda rota da tabela está em `apiaccess`; as que ainda não
   existem são listadas. Teste ponta a ponta por HTTP com token pessoal e com OAuth.

## App (desktop e web)

8. `features/oauth`: página `/autorizar`, volta depois do login, link `salinha://autorizar`.
9. `features/mcp`: cartão do plugin "MCP da Salinha" (endereço, passo a passo, IAs ligadas).
10. `features/apitokens`: tokens pessoais, componente pronto para "Bots e API".

## Fechamento

11. `deploy/Caddyfile` e `Caddyfile.modelo`, com teste; `.env.example`; changelog.
12. `claude mcp add` de verdade, script do OAuth, telas em 360, 768 e 1280 px, revisão, `affected-tests pr`.
