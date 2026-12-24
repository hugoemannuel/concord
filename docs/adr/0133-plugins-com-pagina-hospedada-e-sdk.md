# 0133. Guardar a página do plugin na Salinha, em origem opaca, com um SDK por mensagens

- Status: aceito
- Data: 2026-12-23
- Substitui em parte o [0056](0056-plugins-em-iframe-isolado.md): o iframe isolado no painel
  continua; mudam a hospedagem, a aprovação obrigatória e o "painel não recebe nada".

## Contexto

O 0056 pedia que o autor hospedasse a página, cadastrasse por `curl` e esperasse o time aprovar por
`curl`. O dono decidiu que qualquer pessoa cria um plugin (à mão ou com IA) e usa na hora. As forças:

- **Código de qualquer um, sem revisão**, passa a sair do nosso endereço e a rodar dentro do app.
- **Útil de verdade**: uma enquete precisa saber quem vota e guardar o voto. Isso abre dados da pessoa.
- **Desktop (`file://`) e web** com o mesmo código, e **servidor próprio** sem DNS nem certificado a mais.
- **VPS pequena** e nenhuma dependência nova.

## Opções consideradas

1. **Página servida pelo backend com CSP `sandbox`**, no mesmo endereço do app. O cabeçalho dá origem
   opaca ao documento mesmo sem o atributo do iframe. Prós: nada de infraestrutura. Contras: a proteção
   é um cabeçalho, que precisa de teste para nunca sumir.
2. **Domínio separado** (o `figma.site`, o `discordsays.com`): o isolamento mais forte. Contras: DNS e
   certificado curinga em toda instalação, inclusive nos servidores próprios (já descartado no 0056).
3. **Sem página: interpretar o código do plugin num motor nosso** (o modelo final do Figma). Controle
   total. Contras: um motor de JavaScript a mais no app e uma API de interface inteira para desenhar.

Para a conversa com o app: `postMessage` direto na janela, ou um aperto de mão por `postMessage` que
entrega um `MessagePort`.

## Decisão

**Opção 1**, com o aperto de mão que entrega um `MessagePort`.

- **Página**: `GET /api/plugin-pages/:id`, sempre com `sandbox` sem `allow-same-origin`. Pedida para uma
  aba inteira (`Sec-Fetch-Dest: document`), responde um aviso no lugar da página: o endereço seria o da
  Salinha, o melhor disfarce para um login falso. Rascunho e revisão abrem por uma prévia em memória (10
  min, uma por pessoa), nunca pela rota pública.
- **Sem rede por padrão** (`connect-src 'none'`, sem janelas nem formulários para fora). Só a permissão
  `internet` libera. Assim o plugin que lê mensagens não tem, de fábrica, para onde mandá-las, e quem
  abre não entrega o IP.
- **Versões**: editar é publicar uma versão com ficha, permissões e HTML juntos. Fora da vitrine ela vale
  na hora. Num plugin aprovado, os servidores continuam na versão que o time viu até ele aprovar a nova;
  a decisão leva o número da versão, e o servidor recusa se ela mudou no meio.
- **"Não verificado"**: o autor instala o que é seu em servidor que gerencia; com o link ligado, qualquer
  pessoa instala no dela. O selo aparece no menu, no painel e ao ligar. O time tira do ar
  (`status = removed`) para todos na hora: a página sai com `no-store` e os servidores são avisados.
- **SDK** (`site/dev/salinha-plugin.js`, embutido na página hospedada): só pede. A ponte
  (`features/plugins/lib/bridge/`) atende o primeiro "pronto" da janela daquele iframe, de origem `null`,
  e entrega a porta e a instância. A porta morre com o documento: página para onde o iframe for levado
  não herda a conversa. Cada método está numa tabela com permissão, limite de taxa e validação.
- **Consentimento** ao ligar, e de novo se a versão pedir mais. Mandar mensagem mostra o texto e pergunta;
  "sempre permitir" vale por conta, aparelho e versão, e nunca para `@all`.
- **App antigo** só recebe os plugins por URL (`?hosted=1` traz os outros): ele não sabe mostrar o selo.
- **Oficiais embutidos**: um registro no app (`lib/officialPlugins.ts`), com componente nosso, sem iframe.

## Consequências

- O isolamento depende do cabeçalho: `page_test.go` confere todos os caminhos da rota, e o
  `X-Frame-Options: DENY` do Caddy sai só dela (`scripts/caddyfile-plugins.test.mjs`). O deploy não envia
  o Caddyfile: sem aplicá-lo na VPS, o painel fica em branco no app web.
- **Risco que fica**: a página pode levar o próprio iframe a outro endereço com dados na URL (nenhuma CSP
  impede), e há canais como DNS. O app percebe a segunda carga, fecha e avisa. Por isso o texto do
  consentimento não promete que o plugin sem internet nunca vaza nada.
- O que é guardado para o servidor pode ser mudado por qualquer membro com o plugin ligado: bom para
  brincadeira e organização, não para nada que precise ser à prova de trapaça.
- Limites: 10 plugins por conta, 512 KB por página, 10 versões; armazenamento de 64 KB por chave, 1 MB por
  servidor, 128 KB por pessoa e 20 MB por plugin.
- Plugin por URL segue como antes (cadastro pela API, aprovação obrigatória), agora com revisão pela tela.
- O app Android continua sem plugins.

## Fontes

- MDN, diretiva `sandbox` da CSP: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/sandbox
- Figma, como o sistema de plugins foi feito: https://www.figma.com/blog/how-we-built-the-figma-plugin-system/
- VS Code, Webview API (mensagens e CSP restritiva): https://code.visualstudio.com/api/extension-guides/webview
- Trail of Bits, vazamento por DNS apesar da CSP em webviews: https://blog.trailofbits.com/2023/02/23/escaping-well-configured-vscode-extensions-for-profit/
