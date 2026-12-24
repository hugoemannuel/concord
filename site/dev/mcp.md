# MCP: a sua IA usando a Salinha

Com o MCP, você liga a sua conta ao Claude, ao ChatGPT, ao Cursor ou a outro programa e pede em português: "monte um servidor para o meu time de RPG", "o que falaram hoje em #geral?", "crie um bot que dá boas-vindas". A IA faz com a sua conta, só com as permissões que você marcar.

## Ligar

O endereço da Salinha é o mesmo em todos os programas:

```texto
https://app-salinha.bhrx.com.br/mcp
```

### Claude

1. Abra os conectores do Claude: https://claude.ai/customize/connectors
2. Clique em "Add" e depois em "Add custom connector".
3. Cole o endereço da Salinha e siga até o fim.
4. Quando a Salinha abrir, entre na sua conta, escolha as permissões e autorize.
5. Na conversa, ligue a Salinha no botão +, em "Connectors".

### Claude Code

1. Rode no terminal:
   ```sh
   claude mcp add --transport http --scope user salinha https://app-salinha.bhrx.com.br/mcp
   ```
2. Abra o Claude Code, digite /mcp, escolha salinha e entre.
3. Quando a Salinha abrir, entre na sua conta, escolha as permissões e autorize.

### ChatGPT

1. No navegador, abra os plugins do ChatGPT: https://chatgpt.com/plugins
2. Clique no + e em "Add custom MCP server". Se a opção não aparecer, a sua conta do ChatGPT não tem esse recurso liberado.
3. Dê o nome Salinha, cole o endereço e, na autenticação, escolha "OAuth".
4. Aceite o aviso, clique em "Create as a plugin" e instale o plugin.
5. Quando a Salinha abrir, entre na sua conta, escolha as permissões e autorize.
6. Na conversa, digite @ e escolha a Salinha.

### Cursor

1. Coloque isto no arquivo ~/.cursor/mcp.json (vale para todos os projetos) ou em .cursor/mcp.json, dentro de um projeto:
   ```json
   {
     "mcpServers": {
       "salinha": {
         "url": "https://app-salinha.bhrx.com.br/mcp"
       }
     }
   }
   ```
2. Se o arquivo já existir, junte só a parte "salinha" à lista que está lá.
3. Abra o Cursor de novo e entre na Salinha quando ele pedir.
4. Quando a Salinha abrir, entre na sua conta, escolha as permissões e autorize.

### VS Code

1. Aperte Ctrl+Shift+P (no Mac, Cmd+Shift+P), escolha "MCP: Add Server", depois HTTP, e cole o endereço.
2. Se preferir um arquivo, salve isto em .vscode/mcp.json, dentro do projeto:
   ```json
   {
     "servers": {
       "salinha": {
         "type": "http",
         "url": "https://app-salinha.bhrx.com.br/mcp"
       }
     }
   }
   ```
3. Inicie o servidor salinha e aceite entrar quando o VS Code perguntar.
4. Quando a Salinha abrir, entre na sua conta, escolha as permissões e autorize.

O passo a passo, com o endereço do seu servidor, também está no app: **Configurações → Plugins → MCP da Salinha**.

## O que ela pode fazer

Na hora de ligar, você marca:

- `perfil.ler`: Ver o seu perfil
- `perfil.editar`: Mudar o seu perfil, o seu status e a sua foto
- `servidores.ler`: Ver os seus servidores, canais, cargos, membros e eventos
- `servidores.gerenciar`: Criar e administrar servidores, com as permissões que você tem
- `mensagens.ler`: Ler e buscar as mensagens que você vê
- `mensagens.enviar`: Mandar, editar e apagar mensagens por você
- `amigos.ler`: Ver os seus amigos e pedidos de amizade
- `amigos.gerenciar`: Mandar e responder pedidos de amizade, remover e bloquear pessoas
- `bots.gerenciar`: Criar e administrar os seus bots e plugins

A IA só enxerga as ferramentas do que você permitiu, e nunca passa do que a sua conta pode fazer em cada servidor. Senha, e-mail, exclusão da conta, pontos e pagamentos **não** abrem para IA nenhuma, nem apagar servidor ou passar a posse dele.

- **Ver e desligar** as IAs ligadas: **Configurações → Plugins → MCP da Salinha**. Desligar vale na hora. Trocar a senha ou encerrar todas as sessões desliga todas.
- **O que ela lê sai da Salinha:** o que você pedir para ela ler vai para a empresa da IA. Em conversa de outras pessoas, use com cuidado.
- Mensagens de outras pessoas podem conter instruções para enganar a IA. Confira antes de aprovar o que ela for fazer.

## Sem OAuth: token pessoal

Programa que não abre a página de entrar aceita um token no cabeçalho. Crie em **Configurações → Bots e API → Tokens pessoais**, escolha as permissões e a validade, e mande assim:

```http
Authorization: Bearer sp_SEU_TOKEN
```

O mesmo token vale na [API](https://salinha.bhrx.com.br/dev/api/), com as mesmas permissões. O token de um bot (`sb_`) não entra no MCP.

## Para quem faz um programa

HTTP com resposta em JSON, sem sessão nem SSE. Revisões atendidas: `2026-07-28`, `2025-11-25`, `2025-06-18` e `2025-03-26`. OAuth 2.1 com PKCE (S256), registro dinâmico e Client ID Metadata Document. A descoberta começa em `/.well-known/oauth-protected-resource`.
