# 0123. Festas em tela cheia, uma vez por conta, com a data no servidor

- Status: aceito
- Data: 2026-12-23
- Relacionado: [0092](0092-anuncios-unicos-no-aparelho.md), [0101](0101-tema-sazonal-de-natal.md)

## Contexto

O dono quer uma cena bem trabalhada no dia de Natal e na virada do ano. Regras: qualquer
pessoa que abrir o app no dia 25 vê, com qualquer tema, e só uma vez. Na virada, quem está
com o app aberto vê a contagem regressiva e os fogos ao mesmo tempo que os outros.

## Opções consideradas

1. **Domínio próprio, com a data e o visto no servidor (escolhida).** `GET /festas` diz
   quando cada festa começa e a hora do servidor; `POST /festas/:id/vista` diz se foi a
   primeira vez da conta.
2. **Mais um anúncio do ADR 0092.** Já abre uma vez, mas o visto é por aparelho (quem usa
   desktop e celular veria duas vezes) e não tem hora marcada.
3. **Um aviso do ADR 0093.** Chega na hora, mas o molde é um cartão e o visto também é do
   aparelho.

## Decisão

- `internal/festa`: o calendário fica no código (uma linha por edição, id novo a cada ano) e
  o dia é o de Brasília. `festas_vistas` guarda (conta, festa); quem inserir a linha
  primeiro mostra, então dois aparelhos ao mesmo tempo não mostram os dois.
- O app corrige o relógio do aparelho pela hora do servidor. A virada abre 10 s antes, com
  a contagem; quem chega depois vê a festa sem ela, em qualquer hora do dia 1º.
- Espera a pessoa estar olhando: janela em foco, sem chamada tocando, sem atualização
  obrigatória e sem estar digitando. A contagem não espera a digitação. O visto só é
  gravado quando a festa abre.
- A cena (`features/festas/lib/cena`) é TypeScript puro sobre um pedaço do canvas 2D: a
  mesma roda no app Android sobre o Skia. Ilustrações, trenó e letreiro são imagens; fogos,
  neve e o ano escrito com faíscas são partículas. Sem dependência nova, e tudo carrega só
  no dia.
- Músicas de caixinha sintetizadas de obras em domínio público ("Noite Feliz", de Gruber,
  1818, e "Auld Lang Syne"), no volume dos sons do app, mais baixas em chamada.
- "Reduzir movimento" mostra a cena já pronta, sem canvas. O visitante de call não tem
  conta para guardar o visto e fica de fora.

## Consequências

- Outra festa é uma linha no calendário e um roteiro no app. App que não conhece o tipo
  ignora a festa.
- O ano escrito com faíscas só tem os traços de 0, 2 e 7: 2028 pede o do 8.
- Quem fecha a cena no meio não vê de novo.
