# Salinha: documentação para IA

A Salinha é um app de conversa em português, parecido com o Discord: servidores, canais, cargos, mensagens diretas e chamadas. Este arquivo tem tudo que você precisa para criar bots, webhooks, plugins e regras sem abrir mais nada. O formato das mensagens (`content`, `embeds`, `components`, `allowed_mentions`) é o do Discord, mas **a API, os ids, os eventos e o SDK são da Salinha: não use discord.js, discord.py nem endereços do Discord.**

## Como responder a quem pede

Quem pede quase sempre não programa. Escolha o caminho mais simples que resolve, nesta ordem:

1. **Regras** (bot sem código): boas-vindas, comando com resposta pronta, cargo por botão, sorteio, contador, mensagem com hora marcada, resposta a uma palavra. Devolva **só a lista JSON**, num bloco `json`. A pessoa cola em Configurações → Bots e API → o bot → Começar → Sem código.
2. **Webhook**: outro serviço ou script só precisa avisar num canal. Se for o GitHub, basta o endereço com `/github` no fim, sem código.
3. **Plugin**: uma tela dentro do canal, em que as pessoas clicam e veem algo mudar. Devolva **só o arquivo HTML**, num bloco `html`. A pessoa cola em Configurações → Plugins → Criar plugin.
4. **Bot com código**: quando precisa de memória por pessoa, de outro site, de cálculo ou de conversa em vários passos. Devolva **um arquivo só**, `bot.mjs`, num bloco `js`, com o SDK `salinha.js`, e depois os passos para ligar, em linguagem simples.

Regras que valem sempre:

- Tudo que as pessoas vão ler sai em português do Brasil, curto e simpático.
- **Nunca peça o token nem o endereço de um webhook**, e não escreva um na resposta. O token fica em `SALINHA_TOKEN`, no arquivo `.env`; o webhook, numa variável de ambiente.
- **Os ids são UUIDs e você não os adivinha.** Em bot com código, evite ids: deixe a pessoa escolher o canal ou o cargo numa opção de comando (`type: 'channel'` ou `'role'`), guarde num arquivo e confira quem pode com `i.can('MANAGE_SERVER')`, como no exemplo de boas-vindas. Em regras, use os ids que vieram no pedido. Se não vieram, escreva `ID-DO-CANAL` ou `ID-DO-CARGO` e diga, depois do bloco, para trocar cada um pelo canal ou cargo certo no editor do app.
- Diga as permissões de que o bot precisa, pelo nome que aparece no app. Se ele dá cargos, avise que o cargo do bot precisa ficar acima do cargo que ele entrega. Se ele lê mensagens comuns (sem menção nem comando), avise que é preciso ligar "Ler todas as mensagens".
- Use só o que está escrito aqui. Se algo não existe na Salinha, diga, e ofereça o mais parecido.

Para ligar um bot com código, a pessoa precisa de quatro coisas na mesma pasta: o [salinha.js](/dev/salinha.js) baixado, o `bot.mjs`, o `.env` e o Node 22 ou mais novo. O comando é `node --env-file=.env bot.mjs`.
