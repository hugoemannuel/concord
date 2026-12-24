# 0125. Retrospectiva do ano contada na hora, em telas cheias desenhadas pelo próprio app

- Status: aceito
- Data: 2026-12-23

## Contexto

O dono pediu a Retrospectiva 2026: a história do ano de cada pessoa, uma tela por vez, para ver e
compartilhar. As forças:

- **Pouca gente e pouco dado**: ~380 contas, ~8 mil mensagens, ~3 mil participações em call. Muita
  gente entrou há poucos dias, e a história precisa ser boa para ela também.
- **Privacidade**: os números são da pessoa, mas falam de canais, servidores e de quem esteve com ela.
- **Visual é a razão de ser**: não pode parecer painel de estatística.
- **Dados com furos**: a telemetria das lives só guarda 14 dias (ADR 0032), e os contadores dos badges
  e do nível somam desde sempre, sem histórico por dia.

## Opções consideradas

1. **Fechar os números num processo** (como as estatísticas do servidor, ADR 0120). Leitura barata, mas
   uma tabela e um processo para algo que cada pessoa abre poucas vezes, durante 19 dias.
2. **Contar na hora, com o resultado em memória.** Sem estado novo. Com o volume de hoje, uma pessoa
   custa uns 5 ms, e a única consulta que olha todo mundo (as posições), uns 7 ms.
3. **Contar no app.** O app não tem o histórico, e a regra se repetiria no Android.

Para as telas: biblioteca de animação ou de "stories" (dependência nova), vídeo gerado no servidor
(FFmpeg por pessoa) ou **CSS, SVG e canvas do projeto**.

## Decisão

Opção 2 em `internal/retrospectiva`, com as telas em CSS e o cartão em canvas.

- **Rotas**: `GET /api/retrospectiva` devolve a janela e os números de quem pede (não há id na rota);
  `GET /api/retrospectiva/janela` só diz se está aberta, para o app perguntar ao abrir sem contar nada.
  Visitante e bot recebem 403.
- **Janela**: de 28/12/2026 a 15/01/2027, Brasília. Antes, só o time (`TECH_TEAM_USER_IDS`) vê, com
  `preview: true` e sem o anúncio. O ano contado para em 31/12.
- **Bloco nulo não vira tela**: quem decide o que é interessante é o servidor, e o Android herda a regra.
  O app monta de 6 a 10 telas com o que vier.
- **Contadores na virada**: tempo de call do nível, call mais longa, tempo ao vivo e presentes são
  copiados uma vez, à meia-noite de 1º de janeiro, para `retrospectiva_contadores`. Sem isso, as horas de
  janeiro entrariam em 2026.
- **Tempo em call** é o maior entre a soma das participações (perde o começo de quem saiu e voltou à
  mesma call) e o contador do nível (não conta quem estava sozinho). Os dois ficam abaixo do real.
- **Lives**: as horas são do ano; a quantidade é só das duas últimas semanas, e a tela diz isso.
- **Título do ano**: dez regras em `titles.go`, cada uma com uma nota; ganha a maior. "Gente da casa"
  serve para qualquer um. O texto vem do servidor; o app escolhe a arte pela chave.
- **Posições** ("entre os 6% que mais…") só na metade de cima e com dez pessoas ou mais para comparar.

### Privacidade

| O quê | Regra |
|---|---|
| Mensagens de DM e de grupo | só entram na contagem |
| Canal em que mais escreveu | só com a pessoa ainda no servidor, vendo o canal, e sem ser servidor privado nem canal 18+; senão o nome não sai |
| Companhia na call | só canais de voz (call de DM e de grupo fica de fora); não cita quem se ocultou dos ranks, quem bloqueou ou foi bloqueado, bot, visitante nem conta desativada |
| Posições | quem se ocultou dos ranks não recebe |
| Cartão compartilhado | nenhum nome de outra pessoa, de canal nem de servidor |

### Visual: "a luz acesa"

A marca é uma luminária iluminando um quarto. Cada tela é uma parede de uma cor chapada, e a luz é a
forma principal: o facho que troca a cor do texto, a janela acesa em cada dia de casa, o farol que aponta
a hora preferida, dois fachos que se cruzam. É um visual fixo, que não segue o tema (como as telas de
conta). Números em Chango e bilhetes em Caveat, que o app já empacota. Os dez bichos dos títulos são
ilustrações em `assets/retrospectiva`.

As telas, o CSS e as fontes ficam num pedaço à parte do bundle, baixado só ao abrir. Para ver em
desenvolvimento com pessoas de mentira: `yarn dev:web` e `/retrospectiva-previa.html` (não é entrada de
nenhum build).

## Consequências

- Mensagem apagada (também a temporária que venceu) não entra: não está mais no banco.
- Se o servidor ficar fora do ar na virada, os contadores são copiados quando ele voltar e podem levar um
  pouco de janeiro.
- O cache é de memória e por processo: os números andam a cada 10 minutos, e uma mudança de privacidade
  (bloqueio, ocultar dos ranks) pode levar esse tempo para valer aqui.
- Com dezenas de vezes mais mensagens, a consulta das posições passa a pesar; aí vale a opção 1.
- Para 2027: trocar o ano em `season.go`, usar um id novo no anúncio e rever as datas escritas nos textos.

## Fontes

- Padrão do repo: ADR 0120 (agregados, privacidade), 0108 (temporada no servidor), 0092 (anúncio único),
  0094 (telas com a cara da marca)
- [`prefers-reduced-motion`, MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)
- [WCAG 2.2, 2.2.2 Pausar, parar, ocultar](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)
