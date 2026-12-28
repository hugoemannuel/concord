# 0153. Segunda fonte do Maestro: só o SoundCloud, e só com prova de que é a mesma música

- Status: aceito
- Data: 2026-12-28

## Contexto
O YouTube passou a recusar o endereço da VPS ("Sign in to confirm you're not a bot"). O
Maestro já procurava a faixa no SoundCloud, mas em produção só um terço dos pedidos tocava,
e a medição mostrou que parte do que tocava era cover ou remix. A busca do YouTube continua
respondendo; só a entrega do áudio é recusada.

## Opções consideradas
1. **Aceitar títulos e durações mais folgados**: acha mais, mas toca cover. Conferindo uma a
   uma, os covers têm o mesmo título e erram a duração por 5 a 15 s. Descartada.
2. **Dailymotion**: tem os clipes das grandes gravadoras e uma busca pública, mas só entrega o
   vídeo a quem se passa por navegador. Driblar proteção contra robô não é opção. Descartada.
3. **Bilibili**: recusa a busca (412). Descartada.
4. **SoundCloud com prova** (escolhida).

## Decisão
- `songmatch.go` separa artista, música e versão do título. Artista e música têm de aparecer;
  a versão (remix, acelerada, cover, piano...) tem de ser a mesma.
- A duração bate em 3 s com o vídeo pedido **ou** com a duração em que mais postagens da mesma
  música concordam na busca do YouTube (o clipe tem abertura que a música não tem). Título
  cheio de outros nomes: 1,5 s, e só contra o vídeo pedido. Postada pelo próprio artista e sem nada a mais no título: 10 s.
- "Ao vivo" pode faltar no título se a duração é a do vídeo pedido (é a mesma gravação). Sem
  ela, vale a de estúdio; o contrário não.
- São 30 candidatas (as oficiais são trechos de 30 s e ocupam o topo) e até 4 tentativas de
  baixar, porque parte é protegida (DRM) e só se descobre na hora.

## Medição
128 pedidos variados, em duas listas (a segunda só depois da regra pronta), conferidos título por
título: a música certa tocava em cerca de 41 e passou a tocar em cerca de 59; a errada, de cerca de
15 para cerca de 4.

## Consequências
- `TestMedeSegundaFonte` (com `MUSIC_SAMPLE`) mede a proporção pelo caminho real e mostra o
  título escolhido. O log diz `veio da outra fonte` ou `falha ao preparar`, o que dá a
  proporção em produção sem ler mensagens.
- O SoundCloud não tem boa parte das músicas das grandes gravadoras inteiras: essas continuam
  sendo puladas com aviso. Para tocar tudo seria preciso outro caminho, como o player oficial
  do YouTube no app de cada pessoa.
- A faixa passa a ter a duração da gravação usada, e a barra do painel acompanha.
