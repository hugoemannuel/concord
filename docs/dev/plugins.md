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

{{plugin-ia}}

## Página no seu endereço

Um plugin também pode ser uma página `https` hospedada por você, cadastrada pela API com `panel_url` (`POST /api/plugins`). Ele só pode ser instalado, até por você, depois que o time da Salinha aprova, e **não ganha permissão nenhuma**: não sabe quem abriu, não guarda dados na Salinha e não manda mensagem. Do objeto `salinha`, só funcionam `tema` e `tamanho`, com o SDK incluído por você:

```html
<script src="https://salinha.bhrx.com.br/dev/salinha-plugin.js"></script>
```

Para todo o resto, guarde a página na Salinha.
