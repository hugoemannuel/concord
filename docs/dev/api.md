# Referência da API

Tudo que um token pode chamar, gerado do código do servidor. Para programas: [openapi.json](/dev/openapi.json). Em texto: [api.md](/dev/api.md).

## Como chamar

O endereço é `https://app-salinha.bhrx.com.br` (num servidor próprio, o dele). Mande o token no cabeçalho e o corpo em JSON:

```sh
curl -H "Authorization: Bot $SALINHA_TOKEN" -H "Content-Type: application/json" -d '{"content":"Oi!"}' https://app-salinha.bhrx.com.br/api/channels/ID-DO-CANAL/messages
```

| Token | Começa com | Age como | Nasce em |
|---|---|---|---|
| De bot | `sb_` | o bot, com as permissões do cargo dele | ao criar o bot |
| Pessoal | `sp_` | você, só com os escopos marcados | **Configurações → Bots e API → Tokens pessoais** |
| De OAuth | `so_` | você, só com os escopos marcados | ao [ligar uma IA](/dev/mcp/) |

Os ids são UUIDs. As datas vêm em ISO 8601, em UTC. Rota do app que não está aqui responde 403 `route_not_allowed`.

**Escopos**, para token pessoal e de OAuth:

{{escopos}}

## Erros

Quase todo erro é um JSON com `error`, um texto para gente (alguns ainda em inglês), e `code`, para o programa. Decida pelo status e pelo `code`; umas poucas rotas respondem sem corpo.

| Resposta | O que houve |
|---|---|
| 400 `invalid_message` | Campo errado na mensagem. `errors` traz `path` e `message` de cada um |
| 400 `rich_not_allowed` | `embeds` ou `components` sem ser bot nem webhook |
| 401 `token_invalid` | Token errado, trocado ou de conta suspensa |
| 403 `missing_scope` | O token não tem o escopo que veio em `scope` |
| 403 `missing_permission` | Falta uma permissão no servidor ou no canal |
| 403 `role_hierarchy` | O cargo ou a pessoa está acima do seu cargo |
| 403 `reads_messages_off` | O bot não tem a leitura de mensagens ligada neste servidor |
| 403 `route_not_allowed` | A rota não aceita este tipo de token |
| 429 `rate_limited` | Pedidos demais. Espere `retry_after` segundos |
| 429 `slowmode` | O canal está em modo lento |

**Limites**: 20 pedidos por segundo e 600 por minuto, por bot ou por pessoa (somando os tokens dela). Mensagens: 5 a cada 5 segundos em cada canal.

## Rotas

{{referencia}}
