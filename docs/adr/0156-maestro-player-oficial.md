# 0156. Música que o servidor não consegue baixar toca no player oficial do YouTube, no app de cada pessoa

- Status: aceito
- Data: 2026-12-28

## Contexto
O YouTube recusa entregar o áudio à VPS e a segunda fonte ([ADR 0153](0153-maestro-segunda-fonte.md))
acha cerca de metade dos pedidos. O resto era pulado com aviso. O player incorporado do YouTube
toca no endereço de cada pessoa, que não é recusado, e é o jeito que ele mesmo oferece.

## Opções consideradas
1. **Tudo pelo player do YouTube**: um caminho só, mas todo mundo passaria a ver anúncio, a ter um
   vídeo na tela e a perder a música no celular em segundo plano, mesmo quando o servidor toca. Descartada.
2. **Um navegador no servidor, capturando o som do player**: as regras do player proíbem separar o
   áudio do vídeo, e o endereço continuaria sendo o da VPS. Descartada.
3. **O servidor toca quando consegue; quando não, cada app abre o player oficial** (escolhida).

## Decisão
- **Servidor** (`embed.go`): sem áudio, pergunta ao oEmbed se o vídeo pode ser incorporado. Se
  pode, o Maestro "toca" silêncio pela duração da música e manda `embed: true` no `music:state`.
  Fila, votos, tempos e retomada não mudam. O começo atrasa 3 s, para os players carregarem.
- **Apps** (`youtubeController.ts`, `youtubeSync.ts`): o player começa parado, recebe o play 1 s antes
  da hora e só é corrigido se passar de 1,5 s de diferença, com 5 s entre ajustes. Quem pausou
  continua pausado, e durante o anúncio nada é mexido.
- **Regras do player**: sempre à vista, com 200 px ou mais de altura, um por vez, sem nada nosso por
  cima, com os controles dele e identificando o site (`Referer`). No computador é um cartão que se
  arrasta; no celular fica fixo no topo e as telas encolhem. Fora do app, no celular, ele pausa e
  volta no ponto dos outros.

## Medição
- As 64 músicas da amostra que o servidor não tocava abriram e tocaram no player, todas.
- Três apps na mesma música ficaram a 0,04 s um do outro; quem entrou no meio, também. O som sai
  a menos de 0,6 s do ponto do servidor.
- Num Android emulado, até 1 s atrás; sair do app pausa e voltar retoma no ponto dos outros.

## Consequências
- Pode aparecer anúncio, um para cada pessoa; quem o vê volta para o ponto da música depois.
- O som sai pela saída padrão do sistema, não pela escolhida no app, e não passa de 100%.
- App antigo não conhece `embed`: mostra a música, mas não ouve nada até atualizar.
- O YouTube recusa clipes de grandes gravadoras quando o site é um IP ou `localhost` (erro 150).
  Servidor próprio precisa de um domínio para essas músicas; teste local, também.
- O log diz `toca pelo player do YouTube`, o que dá a proporção em produção.
