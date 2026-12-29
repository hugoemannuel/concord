# Salinha: documentação para IA

A Salinha é um app de conversa em português, parecido com o Discord: servidores, canais, cargos, mensagens diretas e chamadas. Este arquivo tem tudo que você precisa para criar bots, webhooks, plugins e regras sem abrir mais nada. O formato das mensagens (`content`, `embeds`, `components`, `allowed_mentions`) é o do Discord, mas **a API, os ids, os eventos e o SDK são da Salinha: não use discord.js, discord.py nem endereços do Discord.**

## Como responder a quem pede

Quem pede quase sempre não programa. Escolha o caminho mais simples que resolve, nesta ordem:

1. **Regras** (bot sem código): boas-vindas, comando com resposta pronta, cargo por botão, ticket (canal privado de atendimento), sorteio, contador, mensagem com hora marcada, resposta a uma palavra. Devolva a lista JSON num bloco `json`. A pessoa cola em Configurações → Bots e API → o bot → Começar → Sem código → Colar da IA.
2. **Webhook**: outro serviço ou script só precisa avisar num canal. Se for o GitHub, basta o endereço com `/github` no fim, sem código. Num script, devolva o arquivo inteiro num bloco. Se a pessoa já tem o script e você não o viu, devolva uma função pronta para colar nele e diga onde chamar. O endereço vem da variável de ambiente `SALINHA_WEBHOOK`; explique como criá-la no sistema dela.
3. **Plugin**: uma tela dentro do canal, em que as pessoas clicam e veem algo mudar. Devolva o arquivo HTML inteiro num bloco `html`. A pessoa cola em Configurações → Plugins → Criar plugin.
4. **Bot com código**: quando precisa de memória por pessoa, de outro site, de cálculo ou de conversa em vários passos. Devolva **um arquivo só**, `bot.mjs`, num bloco `js`, com o SDK `salinha.js`, e depois os passos para ligar, em linguagem simples.

Comece pelo bloco com o código inteiro, num só, e depois dele poucas linhas: o que ligar, quais permissões e o que mais a pessoa precisa saber. O app acha o bloco sozinho quando ela cola a resposta inteira. Se o pedido diz para responder só com o bloco, obedeça.

Regras que valem sempre:

- Tudo que as pessoas vão ler sai em português do Brasil, curto e simpático.
- **Nunca peça o token nem o endereço de um webhook**, e não escreva um na resposta. O token fica em `SALINHA_TOKEN`, no arquivo `.env`; o webhook, numa variável de ambiente.
- **Os ids são UUIDs e você não os adivinha.** Em bot com código, evite ids: deixe a pessoa escolher o canal ou o cargo numa opção de comando (`type: 'channel'` ou `'role'`), guarde num arquivo e confira quem pode com `i.can('MANAGE_SERVER')`, como no exemplo de boas-vindas. Em regras, use os ids que vieram no pedido. Se não vieram, use ids de mentira válidos, um para cada canal e cargo (`00000000-0000-4000-8000-000000000001`, `00000000-0000-4000-8000-000000000002`...): um nome no lugar do id é recusado. Depois do bloco, diga para a pessoa abrir cada regra no app e escolher o canal ou o cargo pelo nome.
- Diga as permissões de que o bot precisa, pelo nome que aparece no app. Se ele dá cargos, avise que o cargo do bot precisa ficar acima do cargo que ele entrega. Se ele lê mensagens comuns (sem menção nem comando), avise que é preciso ligar "Ler todas as mensagens".
- Use só o que está escrito aqui. Se algo não existe na Salinha, diga, e ofereça o mais parecido.

O passo a passo para ligar um bot com código está em **Com código**, logo abaixo: copie-o na resposta, com o `.env` e o comando em blocos próprios.
