# Webhooks

Um webhook é um endereço que escreve num canal. Não precisa de bot, de login nem de programa ligado: qualquer serviço que saiba chamar um endereço consegue mandar avisos.

## Criar

Em **Configurações do servidor → Webhooks**, crie um, escolha o canal e copie o endereço. Precisa da permissão **Gerenciar servidor**, e vale em canal de texto comum (até 15 em cada).

> **O endereço é uma senha.** Quem o tem escreve no canal. Vazou? Use **Gerar endereço novo**: o antigo para na hora.

## GitHub

1. No repositório, abra **Settings → Webhooks → Add webhook**.
2. Em **Payload URL**, cole o endereço do webhook **com `/github` no fim**.
3. Em **Content type**, escolha `application/json`. Escolha os eventos e salve.

Viram cartões no canal: push, branch e tag, pull request, issue, comentário, revisão, versão publicada e resultado de workflow. O resto é aceito e ignorado.

Para escolher o texto do aviso, use o [script pronto para GitHub Actions](https://salinha.bhrx.com.br/dev/exemplos/#aviso-do-github-por-webhook).

## Grafana, Uptime Kuma e outros

O formato é o do Discord. Onde o serviço pedir um webhook do Discord, cole o endereço da Salinha.

## Mandar você mesmo

```sh
curl -H "Content-Type: application/json" -d "{\"content\": \"Oi, turma!\"}" "https://app-salinha.bhrx.com.br/api/webhooks/ID/TOKEN"
```

Em JavaScript, com um cartão e um botão de link:

```js avisar.mjs
const resposta = await fetch(process.env.SALINHA_WEBHOOK, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    username: 'Loja',
    embeds: [{ title: 'Venda nova', description: 'R$ 120', color: '#2da44e', fields: [{ name: 'Produto', value: 'Caneca', inline: true }] }],
    components: [{ type: 1, components: [{ type: 2, style: 5, label: 'Ver pedido', url: 'https://exemplo.com' }] }]
  })
})
if (!resposta.ok) throw new Error(await resposta.text())
```

Em Python, sem instalar nada:

```python avisar.py
import json, os, urllib.request

corpo = json.dumps({"content": "Backup terminou"}).encode()
cabecalhos = {"Content-Type": "application/json"}
urllib.request.urlopen(urllib.request.Request(os.environ["SALINHA_WEBHOOK"], corpo, cabecalhos))
```

Os dois leem o endereço da variável `SALINHA_WEBHOOK`. No Linux e no Mac: `export SALINHA_WEBHOOK="ENDEREÇO"` antes de rodar, ou uma linha `SALINHA_WEBHOOK=ENDEREÇO` no topo do `crontab -e`. No Windows: `setx SALINHA_WEBHOOK "ENDEREÇO"`, e abra outro terminal.

| Campo | Para quê |
|---|---|
| `content` | O texto, até 4.000 letras |
| `embeds` | Cartões, no [mesmo formato dos bots](https://salinha.bhrx.com.br/dev/bots/#cartoes-embeds) |
| `components` | Só botões de link (`style: 5`): não há quem responda aos outros |
| `username`, `avatar_url` | Nome e foto só desta mensagem |
| `allowed_mentions` | Quem o texto pode avisar. Texto que vem de fora: mande `{ "parse": [] }` |

Precisa de `content`, `embeds` ou um arquivo.

- **A resposta** é 204, sem corpo. Com `?wait=true` no fim do endereço, é 200 com a mensagem.
- **Num tópico:** `?thread_id=ID`.
- **Editar e apagar:** `PATCH` e `DELETE` em `ENDEREÇO/messages/ID-DA-MENSAGEM`.
- **Arquivos:** `multipart/form-data`, com o JSON em `payload_json` e até 10 arquivos de 25 MB (30 MB somados), 60 envios com arquivo por hora. Num cartão, `"image": { "url": "attachment://grafico.png" }` usa o arquivo enviado com esse nome.

```sh
curl -F 'payload_json={"content":"Relatório","embeds":[{"title":"Gráfico","image":{"url":"attachment://grafico.png"}}]}' -F 'files[0]=@grafico.png' "$SALINHA_WEBHOOK"
```

## Quando dá errado

| Resposta | O que houve |
|---|---|
| 400 `invalid_message` | Algum campo está errado. `errors` traz o caminho de cada um e como corrigir |
| 404 `webhook_not_found` | O endereço está incompleto, foi trocado ou o webhook foi apagado |
| 429 `rate_limited` | Mensagens demais: 5 a cada 2 segundos e 30 por minuto. Espere `retry_after` segundos |
