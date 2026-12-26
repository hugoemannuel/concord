# 0138. Quando o app relê as listas que o WebSocket mantém em dia

- Status: aceito
- Data: 2026-12-26

## Contexto
Em 24 h (26/12) a API atendeu cerca de 158 mil pedidos. 12% eram do foco: cada
volta para a janela do desktop relia amigos, pedidos e bloqueados (3 pedidos) e a
lista de servidores, que por ser um array novo relia também canais, cargos e
pedidos de entrada de todos os servidores e refazia a escuta de cada um. As telas
de amigos, DM, grupo, servidor e privacidade pediam as três listas de novo ao
abrir, e duas delas abrem juntas. Quase sempre a resposta era igual: o WebSocket já
avisa cada mudança.

O recarregamento por foco cobria, sem ninguém dizer, dois buracos: os eventos de
amizade só iam para a **outra** pessoa e a entrada num servidor só ia para a sala
dele. Os outros aparelhos de quem agiu só descobriam no foco.

## Opções consideradas
1. **Tirar o recarregamento por foco**: some a rede de segurança. Descartada.
2. **Biblioteca de cache (TanStack Query, SWR)**: dependência nova e um segundo
   lugar para o estado que os stores já guardam. Descartada.
3. **Regra de frescor própria, apoiada na conexão** (o `staleTime` dessas
   bibliotecas, mais "a conexão está aberta desde antes da leitura"). **Escolhida.**

## Decisão
- `shared/lib/listLoader.ts`: `load()` (algo mudou: evento, ação, reconexão) relê
  sempre, e com uma leitura no ar relê uma vez depois dela, porque a do ar pode ser
  anterior à mudança. `refresh()` (foco, tela abrindo) espera a leitura no ar ou não
  faz nada se a lista é recente: leitura completa, há menos de 5 min, com o
  WebSocket aberto desde antes dela (`openedAt` no `connectionStore`). Conexão fora,
  conexão refeita ou falha: relê, como antes.
- Usam a regra as três listas de amigos (`friendStore`) e a de servidores
  (`serverListLoad.ts`). O nome do canal da call (`channelNameStore`) usa a mesma
  ideia: 5 min com os avisos garantidos, 1 min sem.
- `serverRailSync.ts`: canais, cargos e pedidos de entrada são relidos quando a
  lista **chega** de novo ou quando um servidor entra ou sai, não quando um é
  editado (o evento já trouxe tudo).
- Eventos novos para os outros aparelhos de quem agiu: `friend:sync` (pediu,
  aceitou, recusou, cancelou) e `server:joined` (entrou ou criou). App antigo ignora
  o tipo desconhecido; o Android já instalado relê as listas com qualquer `friend:*`.
- Android: a lista de quem está na voz (`useVoiceRoster`, de 20 em 20 s) só é
  consultada com ela na tela.

## Consequências
- Simulando a regra no log de 24 h: 3,7 mil das 5,8 mil cargas de amigos (3 pedidos
  cada) e 2,3 mil das 4,6 mil da barra (4,5 pedidos cada) deixam de existir, cerca
  de 21 mil pedidos por dia (13%), à medida que as pessoas atualizam o app.
- App novo com servidor antigo: sem `friend:sync` e `server:joined`, uma ação feita
  em outro aparelho pode levar até 5 min para aparecer no foco.
- Lista nova que o WebSocket mantém em dia: use o `createListLoader`, não um
  `addEventListener('focus')`.

## Fora desta decisão
- **Telemetria da live** (15% dos pedidos): cada pedido leva uma leitura de 20 s
  diferente, não há repetição. Juntar três por envio tiraria uns 9,8 mil por dia,
  mas uma queda do app perderia até 40 s de leituras, as que mais interessam, e a
  amostra é gravada com a hora da chegada.
- **Voz no Android de 20 s para 5 min**: o WebSocket do Android não tem o batimento
  do ADR 0037; numa troca de rede ele parece aberto e só a consulta corrige a lista.
  Primeiro o batimento, depois o intervalo.
- **`calls/active` por servidor** a cada abertura do WebSocket: pede uma rota em
  lote e reserva para servidor antigo.
