# 0152. Servidor grande leve: foto pequena feita no servidor e animação só na placa de vídeo

- Status: aceito
- Data: 2026-12-28
- Relacionado: [0101](0101-tema-sazonal-de-natal.md), [0112](0112-cor-em-degrade-e-icone-do-cargo.md),
  [0143](0143-observabilidade-de-queries-e-render.md), [0144](0144-servidor-oficial.md)

## Contexto

O servidor oficial é o primeiro com centenas de pessoas, e o app ficou pesado nele. O medidor novo
(`scripts/perf-big-server.mjs`, números em [PERFORMANCE.md § Servidor grande](../PERFORMANCE.md#servidor-grande)) mostrou
que quase nada disso era o servidor nem o nosso JavaScript:

- **As fotos vinham no tamanho original** (até vários MB) para aparecer com 32 px.
- **Animação sem fim que a placa de vídeo não faz sozinha.** Mexer a posição do fundo, o `clip-path` ou a `visibility`
  redesenha a página a cada quadro. Um nome animado parece barato, mas uma lista grande tem dezenas à vista.
- **Um aviso por pessoa.** Quem entra e sai mudava a tela inteira a cada vez, e a presença de todos vinha em vários pedidos.

## Opções consideradas

**Fotos pequenas**

1. Fazer várias versões no envio. As fotos que já existem ficariam de fora ou pediriam uma tarefa à parte.
2. Um serviço de imagem à parte (imgproxy). Mais uma peça para quem hospeda o próprio servidor.
3. **Fazer no primeiro pedido, no próprio backend, e guardar em disco** (escolhida).

**Nomes animados**

1. Menos quadros por segundo (`steps()`). Medido: não muda nada, porque cada nome acorda a página num momento diferente.
2. Parados, andando só com o mouse em cima, como a cor de cargo. É o mais leve, mas tira da lista o que a pessoa escolheu.
3. **Trocar o jeito de mexer** (escolhida): uma cópia do nome com o degradê adiantado aparece e some por cima. Só muda a
   opacidade, que a placa de vídeo faz sozinha. Medido: custa o mesmo que os nomes parados.

## Decisão

- **`?size=96` na mesma URL da foto** (`internal/user/small_media.go`, `platform/media/thumbnail.go`). Uma de cada vez,
  para não disputar processador com a voz; quem espera demais leva a original. GIF em lista vira imagem parada, e o
  original só é baixado com o mouse em cima.
- **Dependência nova: `golang.org/x/image`.** A biblioteca padrão não abre WebP nem reduz imagem com qualidade. É do
  próprio time do Go, sem C e sem outras dependências.
- **Animação sem fim só mexe em `opacity` e `transform`.** O teste `assets/endlessAnimations.test.ts` reprova as outras.
  A lista de exceções do teste é do que aparece sozinho na tela ou só com o mouse em cima.
- **Nomes animados** (`assets/nameStyle.css`): o efeito leve vale em todo lugar; o degradê que corre de verdade fica no
  cartão de perfil (`.name-full`), no mouse e no foco.
- **A página não acorda a cada volta de animação** (`shared/lib/quietAnimations.ts`): o React escuta `animationiteration`
  na raiz mesmo sem ninguém usar, e cada volta recalculava os estilos.
- **Presença em um pedido** (`POST /api/presence` e `/api/presence/activities`, com os ids no corpo) e avisos em rajada
  juntados a cada 250 ms. O primeiro aviso sai na hora.
- **Releitura espalhada**: depois de reconectar, as listas são relidas entre 3 e 6 s, sorteado por pessoa, para um
  reinício do servidor não trazer todo mundo no mesmo segundo.

## Consequências

- A primeira pessoa a ver uma foto grande espera a redução; as seguintes recebem do disco.
- Um servidor antigo ignora o `size` e não conhece o POST: o app aceita a foto original e volta aos pedidos em pedaços.
- Efeito de nome novo precisa de um jeito de se mexer só com `opacity` ou `transform`, ou entrar no `--name-run`.
- A neve passou de 36 elementos animados para 6 faixas; a quantidade de flocos é a mesma.
