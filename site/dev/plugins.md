# Plugins

Um plugin é uma página que abre num painel dentro do canal: uma enquete, um placar, um cronômetro, um joguinho. É um arquivo HTML só. Você cola no app, e a Salinha guarda e mostra: não precisa de hospedagem.

## Criar

1. Abra **Configurações → Plugins → Criar plugin**.
2. Escolha **Criar com IA** (diga o que quer, copie o texto, cole a resposta), comece de um modelo ou cole o seu HTML.
3. Veja a prévia ao lado, confira o que o plugin pede (o app já marca o que acha no código) e salve.
4. **Testar num canal** liga o plugin só para você. **Instalar** põe num servidor que você gerencia, e cada membro decide se liga, pelo quebra-cabeça na barra do canal.

Editar é salvar uma versão nova, e as 10 últimas ficam guardadas. Para outras pessoas instalarem, ligue **Quem tem o link pode instalar** ou peça para entrar na vitrine, que o time da Salinha confere antes. Fora da vitrine, o plugin aparece com o selo **Não verificado**.

## Um plugin inteiro

Um contador do canal, que todo mundo vê mudar ao mesmo tempo:

```html contador.html
<!-- salinha-plugin {"nome":"Contador","descricao":"Conta junto com o canal.","icone":"grafico","permissoes":["contexto","armazenamento"]} -->
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Contador</title>
<style>
  body { margin: 0; padding: 24px; display: grid; gap: 16px; justify-items: center; font-family: system-ui, sans-serif; background: var(--salinha-fundo); color: var(--salinha-texto); }
  output { font-size: 64px; font-weight: 700; }
  button { min-height: 44px; padding: 0 24px; border: 0; border-radius: 8px; font: inherit; font-weight: 600; cursor: pointer; background: var(--salinha-destaque); color: var(--salinha-destaque-texto); }
  p { margin: 0; color: var(--salinha-texto-fraco); }
</style>
</head>
<body>
<output id="total">…</output>
<button id="somar">Somar 1</button>
<p id="recado" role="status"></p>
<script>
  const total = document.getElementById('total')
  const recado = document.getElementById('recado')
  const mostrar = (n) => { total.textContent = n ?? 0 }
  const falhou = (erro) => { recado.textContent = erro.message }

  async function comecar() {
    const { canal } = await salinha.contexto()
    const chave = 'contador.' + canal.id
    mostrar(await salinha.armazenamento.ler(chave))
    salinha.armazenamento.aoMudar(chave, mostrar)
    document.getElementById('somar').onclick = () =>
      salinha.armazenamento.mudar(chave, (atual) => (atual ?? 0) + 1).then(mostrar).catch(falhou)
  }
  comecar().catch(falhou)
</script>
</body>
</html>
```

## Tudo que um plugin faz

O texto abaixo é o mesmo que o app entrega à IA em **Criar com IA**. Ele diz o formato do arquivo, o que o objeto `salinha` oferece, as permissões e os limites.

O plugin é UMA página HTML que abre num painel pequeno dentro de um canal.

### Formato

A primeira linha do arquivo é este comentário, com um JSON válido dentro:

<!-- salinha-plugin {"nome":"Até 40 letras","descricao":"Até 120 letras, diz para que serve","icone":"enquete","permissoes":["contexto","armazenamento"]} -->

Depois vem a página inteira, começando em <!doctype html>, com <html lang="pt-BR">, o CSS num <style> e o JavaScript num <script> no fim do <body>.

- "icone" é um destes: quebra-cabeca, enquete, relogio, dado, estrela, jogo, bola, musica, calendario, grafico.
- "permissoes" traz só o que o código usa:
- "contexto": usar salinha.contexto().
- "mensagens.ler": usar salinha.mensagens.aoReceber().
- "mensagens.enviar": usar salinha.mensagens.enviar().
- "armazenamento": usar salinha.armazenamento.
- "avisos": usar salinha.aviso().
- "internet": carregar ou chamar qualquer endereço https (fetch, imagens, fontes, scripts, links). Evite: assusta quem instala.

### O ambiente

- A página roda isolada (iframe com sandbox): localStorage, sessionStorage, cookies, IndexedDB e window.parent NÃO funcionam, e alert, confirm e prompt não abrem. Para guardar algo, use salinha.armazenamento. Para perguntar algo, desenhe na própria página. Formulário funciona, com preventDefault no envio.
- Não há internet, a não ser com a permissão "internet". Sem ela, nada de CDN, fontes de fora, imagens de fora nem fetch: escreva tudo em HTML, CSS e JavaScript puro. Imagem, só em SVG no próprio HTML ou em data:.
- O objeto global `salinha` já existe. Não inclua nenhum <script src> para ele.
- O painel abre com 360 por 480 px e, no celular, ocupa a largura da tela. A página tem de funcionar de 280 a 720 px de largura, com toque e teclado.
- O arquivo tem no máximo 512 KB.

### O objeto salinha

Tudo que pede algo ao app devolve uma Promise. Quando falha, o erro tem `codigo`: "sem_permissao", "limite", "parametro_invalido", "recusado", "conflito", "cheio", "falhou" ou "fora_da_salinha". O `message` dele já vem em português: mostre-o na página.

- await salinha.pronto: espera o app responder. As outras chamadas já esperam sozinhas.
- await salinha.contexto(): { servidor: { id, nome }, canal: { id, nome }, pessoa: { id, nome } }.
- salinha.tema: { modo: "claro" ou "escuro", cores }. salinha.aoMudarTema(fn) avisa quando muda.
- await salinha.mensagens.enviar(texto): manda uma mensagem no canal em nome da pessoa. O app mostra o texto e pergunta antes; se ela não quiser, o erro é "recusado". Chame só depois de um clique dela, no máximo 5 por minuto. Até 4.000 letras, com a formatação do chat (**negrito**, listas).
- const parar = salinha.mensagens.aoReceber(fn): chama fn({ id, texto, criadaEm, autor: { id, nome } }) a cada mensagem nova do canal, enquanto o painel estiver aberto. Não há como ler as antigas.
- await salinha.armazenamento.ler(chave): o valor guardado, ou null.
- await salinha.armazenamento.gravar(chave, valor): guarda qualquer valor que vire JSON.
- await salinha.armazenamento.apagar(chave).
- await salinha.armazenamento.mudar(chave, (atual) => novo): lê, muda e grava sem perder o que outra pessoa gravou ao mesmo tempo. Use SEMPRE esta quando várias pessoas mudam o mesmo valor (votos, listas, placar). `atual` é null na primeira vez. Devolve o valor novo. A função pode rodar mais de uma vez: só calcule nela.
- const parar = salinha.armazenamento.aoMudar(chave, fn): chama fn(valor) quando qualquer pessoa muda a chave, inclusive você; não chama ao começar, então leia uma vez antes. É assim que todos veem a mesma coisa ao vivo.
- await salinha.aviso(texto, tipo): aviso rápido no app; tipo é "info", "sucesso" ou "erro".
- await salinha.tamanho({ largura, altura }): muda o tamanho do painel, em px (de 280 por 200 a 720 por 760).

Sobre o armazenamento:
- O valor é do servidor inteiro: todos os que usam o plugin ali leem e mudam. Para algo só da pessoa, passe { de: "pessoa" } no fim: ler(chave, { de: "pessoa" }), gravar(chave, valor, { de: "pessoa" }), mudar(chave, fn, { de: "pessoa" }), aoMudar(chave, fn, { de: "pessoa" }), apagar(chave, { de: "pessoa" }).
- Para algo de um canal só, ponha o id do canal na chave: "placar." + canal.id. Sem ele, todos os canais do servidor dividem o mesmo valor.
- A chave tem até 64 letras sem acento, números, ponto, hífen, dois-pontos ou sublinhado. Cada valor vai até 64 KB.
- Qualquer membro pode mudar o que é do servidor: não guarde segredo ali. "Cada um só apaga o seu" vale na tela (compare o id da pessoa), não como tranca.

### Visual

Use as cores do app, que já vêm prontas como variáveis de CSS e acompanham o tema: var(--salinha-fundo), var(--salinha-cartao), var(--salinha-texto), var(--salinha-texto-fraco), var(--salinha-borda), var(--salinha-destaque) (botão principal), var(--salinha-destaque-texto) (texto em cima dela), var(--salinha-sucesso) e var(--salinha-perigo).

- Fonte system-ui, cantos de 8 px, bastante espaço, botões com pelo menos 40 px de altura e foco visível.
- Mostre um estado de "carregando" e um de vazio, com um recado que diga o que fazer.
- Todo texto em português do Brasil, curto e direto.

### Segurança

- Texto que veio de alguém (nome, mensagem, valor guardado) entra com textContent, nunca com innerHTML.
- Nunca peça senha, código ou dado de cartão, e não imite telas da Salinha.

## Página no seu endereço

Um plugin também pode ser uma página `https` hospedada por você, cadastrada pela API com `panel_url` (`POST /api/plugins`). Ele só pode ser instalado, até por você, depois que o time da Salinha aprova, e **não ganha permissão nenhuma**: não sabe quem abriu, não guarda dados na Salinha e não manda mensagem. Do objeto `salinha`, só funcionam `tema` e `tamanho`, com o SDK incluído por você:

```html
<script src="https://salinha.bhrx.com.br/dev/salinha-plugin.js"></script>
```

Para todo o resto, guarde a página na Salinha.
