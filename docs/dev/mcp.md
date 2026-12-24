# MCP: a sua IA usando a Salinha

Com o MCP, você liga a sua conta ao Claude, ao ChatGPT, ao Cursor ou a outro programa e pede em português: "monte um servidor para o meu time de RPG", "o que falaram hoje em #geral?", "crie um bot que dá boas-vindas". A IA faz com a sua conta, só com as permissões que você marcar.

## Ligar

O endereço da Salinha é o mesmo em todos os programas:

```texto
https://app-salinha.bhrx.com.br/mcp
```

{{mcp-programas}}

O passo a passo, com o endereço do seu servidor, também está no app: **Configurações → Plugins → MCP da Salinha**.

## O que ela pode fazer

Na hora de ligar, você marca:

{{escopos}}

A IA só enxerga as ferramentas do que você permitiu, e nunca passa do que a sua conta pode fazer em cada servidor. Senha, e-mail, exclusão da conta, pontos e pagamentos **não** abrem para IA nenhuma, nem apagar servidor ou passar a posse dele.

- **Ver e desligar** as IAs ligadas: **Configurações → Plugins → MCP da Salinha**. Desligar vale na hora. Trocar a senha ou encerrar todas as sessões desliga todas.
- **O que ela lê sai da Salinha:** o que você pedir para ela ler vai para a empresa da IA. Em conversa de outras pessoas, use com cuidado.
- Mensagens de outras pessoas podem conter instruções para enganar a IA. Confira antes de aprovar o que ela for fazer.

## Sem OAuth: token pessoal

Programa que não abre a página de entrar aceita um token no cabeçalho. Crie em **Configurações → Bots e API → Tokens pessoais**, escolha as permissões e a validade, e mande assim:

```http
Authorization: Bearer sp_SEU_TOKEN
```

O mesmo token vale na [API](/dev/api/), com as mesmas permissões. O token de um bot (`sb_`) não entra no MCP.

## Para quem faz um programa

HTTP com resposta em JSON, sem sessão nem SSE. Revisões atendidas: `2026-07-28`, `2025-11-25`, `2025-06-18` e `2025-03-26`. OAuth 2.1 com PKCE (S256), registro dinâmico e Client ID Metadata Document. A descoberta começa em `/.well-known/oauth-protected-resource`.
