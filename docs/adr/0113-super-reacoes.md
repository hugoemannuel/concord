# 0113. Guardar a super reação na própria linha da reação e animar só pelo evento ao vivo

- Status: aceito
- Data: 2026-12-21
- Complementa: [0028](0028-emojis-personalizados.md) e [0054](0054-emojis-de-outros-servidores.md)

## Contexto

A super reação é a mesma reação, com uma animação que estoura na tela de quem está vendo e um brilho no
chip. Forças: uma pessoa tem uma reação por emoji, normal ou super, e a contagem é uma só; o badge de
reações, o limite de 20 emojis por mensagem e a permissão não podem mudar; apps antigos continuam em uso e
têm de ver uma reação comum; a animação toca uma vez, ao vivo, e nunca ao abrir a conversa depois.

## Opções consideradas

1. **Coluna `super` em `message_reactions`.** A chave `(mensagem, pessoa, emoji)` já garante uma reação por
   emoji; trocar de forma é um `UPDATE` da linha.
2. **Tabela própria de super reações.** Isola a novidade, mas a mesma pessoa poderia ter as duas, e cada
   leitura (chip, badge, limite) teria de juntar e descontar.
3. **Contagens separadas por tipo**, como a API do Discord (`count_details.normal` e `.burst`, `me_burst`).
   O app antigo leria um total que não bate com a lista de pessoas, e aqui a contagem é uma só.

Para a animação: (a) um evento novo do WS só para ela; (b) o `message:reaction:add` que já existe, com um
campo a mais.

## Decisão

Opção 1 com (b).

- `POST .../reactions` aceita `super` (opcional). Com `true` ou `false`, põe ou troca a forma; **sem o
  campo** (app antigo), põe a normal e não mexe na forma de quem já reagiu.
- Cada reação sai com `emoji`, `count` e `user_ids` como antes, mais `super_user_ids` quando há alguém.
- Trocar de forma sai como `message:reaction:add` com `super`. O app antigo já ignora a reação repetida.
- O cliente anima só na passagem de "não era super" para "é super", no meu clique ou no evento. A repetida e
  o histórico não passam por aí. No máximo 6 animações ao mesmo tempo; nada com a janela escondida, com
  "reduzir movimento" ou com o chip fora da área visível.
- Sem limite novo de abuso: valem a permissão, o limite de emojis distintos e o teto de animações.

## Consequências

- Badge, contadores e permissões não mudaram uma linha: a super é uma linha comum de `message_reactions`.
- As reações dos comentários de Melhorias ficam só na normal (tabela própria, fora do pedido).
- O Android mostra o brilho e a contagem; mandar super e a animação ficam para depois.

## Fontes

- Tipos da API do Discord, reação com `count_details`, `me_burst` e `burst_colors`:
  https://discord.js.org/docs/packages/discord-api-types/0.38.43/v10/APIReaction:Interface
- PostgreSQL, `INSERT ... ON CONFLICT DO UPDATE ... WHERE`: https://www.postgresql.org/docs/current/sql-insert.html
- MDN, `prefers-reduced-motion`: https://developer.mozilla.org/docs/Web/CSS/@media/prefers-reduced-motion
