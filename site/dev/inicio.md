# Crie para a Salinha

Um bot que recebe quem chega, um aviso do GitHub no canal, uma enquete no painel do lado. Escolha como você quer começar.

### [Não sei programar](https://salinha.bhrx.com.br/dev/sem-codigo/)
Monte um bot com regras prontas, como "quando alguém entrar, mande isto". Ele fica ligado sempre, sem nada no seu computador.
### [Quero que a IA faça](https://salinha.bhrx.com.br/dev/#com-a-sua-ia)
Diga o que quer em português. O Claude, o ChatGPT ou outra IA escreve, e você só cola.
### [Sei programar](https://salinha.bhrx.com.br/dev/#com-codigo)
Um arquivo de SDK, sem instalar nada. Bot no ar em três passos.

## Com a sua IA

1. Na Salinha, abra **Configurações → Bots e API** e crie o bot. Só precisa de um nome.
2. Em **Começar**, escolha **Com IA** e escreva o que ele deve fazer. Exemplo: "dê boas-vindas em #geral e responda /regras com as regras".
3. Toque em **Copiar e abrir o Claude** (ou o ChatGPT) e cole. O texto já leva o que a IA precisa saber, com os ids dos canais do seu servidor.
4. Cole a resposta onde o app pedir. Pronto.

Para um **plugin**, que é um painel dentro do canal, o caminho é o mesmo em **Configurações → Plugins → Criar plugin → Criar com IA**.

Quer pedir por fora do app? Dê à sua IA este endereço, que tem a documentação inteira em um arquivo só:

```texto
https://salinha.bhrx.com.br/dev/llms-full.txt
```

> **Nunca cole o token do bot na conversa com a IA.** Ela não precisa dele. O token vai só no arquivo `.env`, no seu computador.

## Com código

Você precisa do [Node](https://nodejs.org/pt) 22.7 ou mais novo (a versão recomendada no site serve) e de um bot criado em **Configurações → Bots e API**, já adicionado ao seu servidor.

1. Crie uma pasta e baixe nela o [salinha.js](https://salinha.bhrx.com.br/dev/salinha.js) (botão direito, **Salvar link como**).
2. Salve estes dois arquivos na mesma pasta, com estes nomes exatos (`.env` começa com ponto e não tem `.txt` no fim):

```js bot.mjs
import { Bot } from './salinha.js'

const bot = new Bot({ token: process.env.SALINHA_TOKEN, url: process.env.SALINHA_URL })

// Escreva /ola num canal do servidor e ele responde.
bot.command('ola', 'Diz oi', (i) => i.reply(`Oi, ${i.user.display_name}!`))

bot.start()
```

```texto .env
SALINHA_TOKEN=cole-o-token-aqui
SALINHA_URL=https://app-salinha.bhrx.com.br
```

3. Abra o terminal nessa pasta (no Windows, escreva `cmd` na barra de endereço da pasta e aperte Enter) e ligue o bot:

```sh
node --env-file=.env bot.mjs
```

Apareceu "está no ar"? Escreva `/ola` num canal. O bot funciona enquanto esse programa estiver rodando.

## Qual ferramenta usar

| Você quer | Use |
|---|---|
| Boas-vindas, respostas prontas, cargo por botão, aviso com hora marcada | [Bot sem código](https://salinha.bhrx.com.br/dev/sem-codigo/) |
| Consultar outro site, guardar dados, jogos, regras do seu jeito | [Bot com código](https://salinha.bhrx.com.br/dev/bots/) |
| Só mandar avisos para um canal (GitHub, Grafana, um script) | [Webhook](https://salinha.bhrx.com.br/dev/webhooks/) |
| Uma tela dentro do canal: enquete, placar, cronômetro | [Plugin](https://salinha.bhrx.com.br/dev/plugins/) |
| Que a sua IA use a Salinha por você | [MCP](https://salinha.bhrx.com.br/dev/mcp/) |

## Limites

| O quê | Quanto |
|---|---|
| Bots por conta | 10 |
| Bots por servidor | 25 |
| Pedidos à API | 20 por segundo e 600 por minuto, por bot ou pessoa |
| Mensagens | 5 a cada 5 segundos em cada canal |
| Mensagens por webhook | 5 a cada 2 segundos e 30 por minuto |
| Texto da mensagem | 4.000 letras |
| Plugins por conta | 10, de até 512 KB cada |

Criar bot e plugin pede o e-mail confirmado.
