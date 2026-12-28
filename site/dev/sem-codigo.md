# Bot sem código

Você diz "quando isto acontecer, faça aquilo" e a Salinha faz. Não há programa, servidor nem token: o bot fica ligado sempre.

## Do zero, em um minuto

1. Abra **Configurações → Bots e API** e toque em **Criar bot**.
2. Em **Começar**, escolha o servidor em que ele vai ficar.
3. Escolha **Sem código** e monte a primeira regra. Se preferir, escolha **Com IA**, diga o que quer, leve o texto à sua IA e cole a resposta dela em **Sem código → Colar da IA**. Antes de salvar, o app mostra em frases o que vai mudar.
4. Salve. A regra já vale. Os **Modelos prontos** dão uma regra feita para você só ajustar.

O bot só faz o que o cargo dele deixa. Se uma regra não funciona, a ficha dela mostra o motivo da última falha.

> **Vai dar um cargo?** O bot só entrega cargos que estão abaixo do dele, e o cargo do bot nasce no fim da lista. Em **Configurações do servidor → Cargos**, arraste o cargo do bot para cima do que ele vai dar, e deixe **Gerenciar cargos** ligado.

## Uma regra por dentro

As regras são uma lista em JSON. **Copiar as regras** leva a lista para guardar ou para outro bot, e **Colar da IA** a recebe. É também o que uma IA devolve.

```json regras.json
[
  {
    "name": "Boas-vindas",
    "enabled": true,
    "trigger": { "type": "member_join" },
    "conditions": { "channel_ids": [], "role_ids": [], "cooldown_seconds": 0 },
    "actions": [
      {
        "type": "send_message",
        "channel_id": "00000000-0000-4000-8000-000000000001",
        "content": "Oi, {usuario}! Que bom ter você em {servidor}.",
        "components": [
          { "type": 1, "components": [{ "type": 2, "style": 3, "label": "Quero jogar", "custom_id": "quero-jogar" }] }
        ]
      }
    ]
  },
  {
    "name": "Cargo de quem joga",
    "trigger": { "type": "button", "custom_id": "quero-jogar" },
    "actions": [
      { "type": "toggle_role", "role_id": "00000000-0000-4000-8000-000000000002" },
      { "type": "reply", "content": "Feito! Toque de novo para desfazer.", "ephemeral": true }
    ]
  },
  {
    "name": "Regras da casa",
    "trigger": { "type": "command", "name": "regras", "description": "Mostra as regras" },
    "actions": [
      { "type": "reply", "embeds": [{ "title": "Regras da casa", "description": "1. Respeito.\n2. Sem spoiler.", "color": "#9b6aff" }] }
    ]
  },
  {
    "name": "Futebol de quinta",
    "trigger": { "type": "schedule", "daily_at": "18:00", "weekdays": [4] },
    "actions": [{ "type": "send_message", "channel_id": "00000000-0000-4000-8000-000000000001", "content": "Hoje tem futebol! Quem vai?" }]
  }
]
```

Até 50 regras por bot (10 delas de `schedule`), cada uma com um gatilho e de 1 a 5 ações, feitas na ordem. A resposta (`reply` ou `random_reply`) sai por último, e só se as outras deram certo: "Cargo dado!" nunca mente. Se algo falha num comando ou botão, a pessoa é avisada. O formato completo, para o editor ou a IA conferir, está em [regras.schema.json](https://salinha.bhrx.com.br/dev/regras.schema.json). Campo desconhecido é erro.

`channel_id` e `role_id` são UUIDs, não nomes. O texto pronto do app (**Com IA**) já leva os do seu servidor. Os do exemplo (`00000000-0000-4000-8000-000000000001` e `00000000-0000-4000-8000-000000000002`) são de mentira: cole, salve no bot e depois abra cada regra e escolha o canal e o cargo pelo nome. Até lá, a regra não faz nada.

## Gatilhos

| `type` | Quando | Campos |
|---|---|---|
| `command` | Alguém usa `/nome` | `name`, `description`, `options` (como em [Comandos](https://salinha.bhrx.com.br/dev/comandos/#comandos-com-barra)) |
| `message` | Alguém escreve um texto | `match` (`contains`, `equals` ou `starts_with`) e `text` |
| `mention` | Alguém menciona o bot, responde a ele ou escreve no privado dele | nenhum |
| `member_join`, `member_leave` | Alguém entra ou sai | nenhum |
| `reaction` | Alguém reage | `emoji` e, se for numa mensagem só, `message_id` |
| `button` | Alguém toca num botão que o bot mandou | `custom_id`, igual ao do botão |
| `schedule` | De tempos em tempos | `every_minutes` (de 5 a 10080), ou `daily_at` ("HH:MM", horário de Brasília) com `weekdays` se quiser (0 é domingo, 6 é sábado) |

- `message` não liga para maiúsculas nem acentos, e `contains` acha a palavra ou a frase inteira: "bom dia" é achado em "Bom dia, gente!", e "oi" não acha "foi". Ele só funciona se o bot puder **ler as mensagens**: ligue na aba **Acesso** e aceite ao adicionar o bot.
- Cada comando e cada `custom_id` aparece em uma regra só.
- Bots e webhooks não disparam regra.

## Ações

| `type` | Faz | Campos | Vale em |
|---|---|---|---|
| `reply` | Responde a quem disparou | `content`, `embeds`, `components`, `ephemeral` | `command`, `message`, `mention`, `reaction`, `button` |
| `random_reply` | Sorteia uma resposta | `options` (até 25 textos), `ephemeral` | os mesmos de `reply` |
| `send_message` | Manda num canal | `channel_id`, `content`, `embeds`, `components` | todos |
| `dm` | Manda no privado de quem disparou | `content`, `embeds`, `components` | todos, menos `schedule` e `member_leave` |
| `react` | Reage à mensagem | `emoji` | `message`, `mention`, `reaction` |
| `add_role`, `remove_role`, `toggle_role` | Dá, tira ou alterna um cargo | `role_id` | todos, menos `schedule` e `member_leave` |
| `delete_message` | Apaga a mensagem que disparou | nenhum | `message`, `mention` |
| `open_ticket` | Cria um canal privado para quem usou e a equipe, e manda nele a primeira mensagem | `content`, `embeds`, `components` e, se quiser, `role_ids` | `command`, `button` |
| `close_ticket` | Apaga o canal do ticket, com as mensagens | nenhum | `command`, `button` |

- No máximo uma resposta (`reply` ou `random_reply`) por regra.
- `ephemeral: true` (só a pessoa vê) vale em `command` e `button`.
- Botão ou comando que só mexe em cargo não precisa de `reply`: o bot diz sozinho, só para a pessoa, "Agora você tem o cargo X" ou "Você não tem mais o cargo X". Dar um cargo a quem já o tem não é erro.
- `embeds` segue o formato dos [cartões](https://salinha.bhrx.com.br/dev/bots/#cartoes-embeds). `components` aceita botões, mas não listas. Todo botão com `custom_id` precisa de uma regra com o gatilho `button`.

## Tickets

O modelo pronto **Ticket** monta o atendimento inteiro: `/painel` põe o botão no canal, o botão abre o ticket, e dentro dele há outro para fechar. Na [vitrine](https://salinha.bhrx.com.br/dev/bots/) há um bot de ticket pronto, para só adicionar.

- O canal se chama `ticket-` mais o @ da pessoa e nasce na mesma categoria do canal em que o botão está (ou fora dela, se a equipe não vê a categoria). Só ela, a equipe, o bot e quem é dono ou administrador do servidor entram.
- A equipe são os cargos de `role_ids`. Sem o campo, são os cargos que moderam: os que têm **Gerenciar mensagens**, **Gerenciar canais** ou **Administrador**. Assim a mesma regra serve em qualquer servidor.
- O bot precisa de **Ver canais**, **Enviar mensagens**, **Gerenciar canais** e **Gerenciar cargos**. Com **Mencionar @all, @here e cargos**, ele chama a equipe na primeira mensagem.
- Cada pessoa tem um ticket aberto por vez e abre até 5 por hora. São até 100 abertos por bot em cada servidor.
- `close_ticket` só funciona dentro de um ticket deste bot e não tem volta: pergunte antes, com um botão numa resposta `ephemeral`, como o modelo faz.

## Condições

Todas são opcionais, e `conditions` também.

| Campo | Faz | Não vale em |
|---|---|---|
| `channel_ids` | Só nestes canais (vazio: todos) | `member_join`, `member_leave`, `schedule` |
| `role_ids` | Só para quem tem um destes cargos (vazio: todo mundo) | `member_join`, `member_leave`, `schedule` |
| `managers_only` | `true`: só para quem tem **Gerenciar servidor** | `member_join`, `member_leave`, `schedule` |
| `cooldown_seconds` | Espera entre um uso e outro no servidor, até 86400 | |

## Variáveis

Valem nos textos das mensagens, dos cartões e das respostas sorteadas.

| Escreva | Vira |
|---|---|
| `{usuario}` | A menção a quem disparou (menos em `schedule`) |
| `{usuario.nome}` | O nome dela, sem avisar (vale até para quem saiu; menos em `schedule`) |
| `{servidor}`, `{servidor.membros}` | O nome do servidor e quantas pessoas ele tem |
| `{canal}` | O canal |
| `{mensagem}` | O que a pessoa escreveu (em `message` e `mention`) |
| `{opcao.NOME}` | O que ela preencheu no comando |
| `{membro.aleatorio}` | A menção a uma pessoa sorteada que vê o canal (nunca um bot) |
| `{aleatorio:cara\|coroa}` | Um dos textos |
| `{numero:1-100}` | Um número sorteado |
| `{contador:NOME}` | Soma 1 e mostra o total. Cada servidor tem o seu |

Outra palavra entre chaves é erro. O que as pessoas escrevem nunca avisa ninguém. Já `@all` ou `@cargo` escritos **na regra** avisam, se o bot tiver a permissão **Mencionar @all, @here e cargos**.

## Limites

60 ações por minuto em cada servidor e 5 mensagens por minuto no privado de cada pessoa. O que as regras não fazem (consultar outro site, somar pontos por pessoa, conversar em vários passos) pede um [bot com código](https://salinha.bhrx.com.br/dev/bots/). Os dois jeitos convivem no mesmo bot: no comando de mesmo nome, vale a regra.

## Pela API

Com um token pessoal que tenha `bots.gerenciar`:

- `GET /api/bots/{id}/rules` mostra as regras, com o motivo da última falha em `status`.
- `POST /api/bots/{id}/rules/validate` confere sem salvar e diz cada erro, com o caminho do campo.
- `PUT /api/bots/{id}/rules` troca a lista inteira. Mande o `id` das que continuam.

As três recebem ou devolvem `{ "rules": [...] }`; `validate` responde `{ "valid", "errors", "warnings" }`.
