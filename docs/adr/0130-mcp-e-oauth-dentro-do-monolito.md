# 0130. Servidor MCP e OAuth 2.1 dentro do monólito, chamando a própria API por dentro

- Status: aceito
- Data: 2026-12-23

## Contexto

A pessoa quer ligar a conta a uma IA (Claude, ChatGPT, Cursor...) e fazer por ela o que faz no app.
As forças: as permissões e os limites têm de ser os do app, sem uma segunda cópia das regras; o MCP
mudou de forma na revisão 2026-07-28 (sem `initialize`, sem sessão) e os programas de hoje misturam
revisões; o OAuth do MCP pede registro de programas que nunca falaram com o servidor; a VPS é
pequena; e quem fala com a IA pode ser enganado por um texto escrito por outra pessoa.

## Opções consideradas

1. **SDK oficial de MCP em Go e uma biblioteca de OAuth (fosite).** Menos código nosso, mas duas
   dependências novas, com o modelo de sessão delas, para um protocolo que aqui é JSON sobre POST.
2. **Um serviço à parte que recebe o MCP e chama a API pela rede.** Isola, mas é mais um processo na
   VPS, precisa repassar o token (a especificação proíbe) e duplica limites e log.
3. **Dentro do monólito, com a biblioteca padrão**: `internal/oauth` emite, `internal/mcp` traduz
   cada ferramenta num pedido ao motor do gin, com a credencial no contexto do pedido.

Para as ferramentas: (a) uma por rota; (b) uma genérica (`chamar_api`); (c) uma tabela em que uma
ferramenta escolhe entre rotas irmãs (canal, conversa ou tópico) e algumas juntam vários passos.
A primeira passa de 150 ferramentas e gasta o contexto da IA; a segunda perde a descrição e a marca
de ação destrutiva.

## Decisão

Opção 3 com (c).

- **Um endereço, duas eras.** `POST /mcp` (e `/api/mcp`): pedido com a versão em `_meta` segue a
  2026-07-28; `initialize` ou pedido sem `_meta` segue as anteriores. Resposta sempre JSON, sem
  sessão nem SSE. `GET` e `DELETE` respondem 405.
- **Pedido por dentro** com `apiaccess.WithPrincipal`: mesma tabela de rotas, mesmos escopos, mesmos
  limites. O token recebido nunca é repassado.
- **OAuth só para clientes públicos**: PKCE S256 obrigatório, `redirect_uri` por igualdade exata (só
  a porta muda em loopback), código de 60 s e uso único, acesso de 1 h, refresh rotativo. Refresh ou
  código usado de novo apaga a autorização inteira (`oauth_grants`) e, com ela, os tokens.
- **O consentimento não guarda estado**: a página `/autorizar` do app manda de novo os parâmetros e
  o servidor confere tudo outra vez na decisão. Erro nunca redireciona sozinho: a pessoa clica.
- **Quem pede** entra por Client ID Metadata Document (buscado com o `SafeClient`, sem seguir
  redirecionamento) ou por registro dinâmico (limite por IP, teto e faxina).
- **Esquemas de `redirect_uri`**: `https`, `http` só em loopback e, para programa instalado, uma lista
  curta de esquemas conhecidos ou um com ponto (RFC 8252).
- **Conteúdo de terceiros** sai dentro de uma marca com aviso; o JSON escapa `<`, então o texto não
  consegue fechar a marca. Ferramenta que apaga, expulsa ou bane leva `destructiveHint`.
- **Limite por conta**, e não por token: cada renovação daria um limite novo. No `/mcp`, poucas chamadas
  ao mesmo tempo por pessoa e uma imagem por vez (até 10 MB na memória).
- **Ligar um plugin para si fica fora da API**: aceitar o que ele pode ler é ato da pessoa no app, e um
  texto malicioso faria a IA aceitar por ela.

## Consequências

- Mudança na especificação é trabalho nosso; os testes têm um bloco por era.
- Ferramenta nova é uma linha na tabela; a que aponta para rota que não existe some da lista.
- Token de OAuth também vale direto na API, com os mesmos escopos: é o mesmo servidor e a mesma
  porta. A audiência conferida é a deste servidor (`/mcp` ou `/api/mcp`).
- A marca de conteúdo de terceiros ajuda, mas não impede uma IA de ser enganada; por isso há escopos
  marcáveis e as rotas sem volta ficam fora da API.
- Bot (`sb_`) não entra no MCP: ele tem a API e o gateway.

## Fontes

- [MCP 2026-07-28: Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http)
- [MCP 2026-07-28: versões e compatibilidade](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)
- [MCP 2026-07-28: segurança da autorização](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations)
- [OAuth 2.1, rascunho 13](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-13)
- [Client ID Metadata Document](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-00)
- [RFC 8252: OAuth para programas instalados](https://datatracker.ietf.org/doc/html/rfc8252)
