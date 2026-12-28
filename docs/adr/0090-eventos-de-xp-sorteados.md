# 0090. Sortear os eventos de XP antes e gravar no banco

- Status: aceito
- Data: 2026-12-07

## Contexto

Issue #728 (proposta da comunidade "Double XP"): janelas em que o XP de voz
vale mais, para puxar gente para as salas. Seis tipos: Weekend XP, Happy Hour
(19–22h), Madrugada Premiada (0–4h), Maratona Salinha (24 h), Evento Surpresa
(horário e duração aleatórios, curtos), todos 2x, e Feriado Especial, 3x.

Forças:

- O feriado é fixo: feriados nacionais (fixos e os móveis pela Páscoa:
  Carnaval, Sexta-feira Santa, Corpus Christi), o dia todo em Brasília.
- Os outros são **raros e aleatórios**: uns 2 por mês, no mínimo 10 dias entre
  eles, nunca dois ao mesmo tempo, nunca em cima de feriado.
- Tem de sobreviver a reinício (deploy) sem sortear de novo nem perder o que
  estava valendo, e o cliente não pode saber dos sorteados futuros.
- O XP de voz é global por usuário (`level`, tick de 10 s): o evento vale para a
  instância toda e multiplica o buff de call cheia (200% × 2x = 400%).
- Testável sem banco nem relógio de verdade (relógio e RNG injetados).

## Opções consideradas

1. **Regra fixa de calendário** (todo sábado, todo dia 19h): trivial e sem
   estado, mas o dono do produto quer eventos raros e surpresa. Descartada.
2. **Sorteio determinístico por semente** (hash da semana/mês decide se há
   evento e quando): sem tabela e reinício-seguro, mas a regra de intervalo
   mínimo entre eventos de períodos vizinhos fica difícil (cada período decide
   sozinho), disparo/cancelamento manual precisaria de estado à parte e
   qualquer ajuste no algoritmo muda o passado e o futuro de uma vez.
3. **Sortear o próximo antes e gravar** (tabela `xp_events`): um ticker de 30 s
   garante que sempre exista o próximo sorteado gravado; o sorteio parte do fim
   do último (+10 dias + até 10 dias aleatórios) e anda de dia em dia até a
   janela do tipo não tocar feriado. O feriado é calculado na hora, sem tabela.
   Disparo e cancelamento do time tech são linhas `manual` na mesma tabela.

O repo já tem o padrão de ticker com estado no banco (`event/scheduler.go`,
`namevote.CloseDue`), e os guias de live ops recomendam o calendário mantido e
decidido no servidor, com a hora do servidor como autoridade e o cliente
sabendo só do evento ativo.

## Decisão

Opção 3. É o padrão de ticker que o repo já usa, guarda o agendamento de forma
auditável (dá para ver e cancelar uma linha), deixa a regra de frequência
simples e testável (`Draw` puro com RNG e fuso injetados) e o cliente recebe só
o ativo (`GET /api/xp-events/active` e o WS `xp:event` para todos quando um
evento começa ou acaba). O `level` lê o multiplicador por uma interface de um
método (`EventMultiplier`), sem conhecer o pacote `xpevent`.

Prioridade quando duas janelas se cruzam: manual > feriado > sorteado (quem vê
só enxerga um). O primeiro tick depois do boot não avisa: quem reconecta busca
pelo GET, e o aviso (toast) não se repete a cada deploy.

## Consequências

- Uma tabela nova (migration 000241) e um ticker a mais no boot.
- O time tech (`TECH_TEAM_USER_IDS`) pode disparar (`POST /api/xp-events`
  `{kind, minutes}`, até 24 h) e cancelar (`DELETE /api/xp-events/active`) pela
  API; não há tela para isso. Feriado não se cancela.
- Mudar a frequência é mexer em duas constantes (`minGap`, `spreadHours`); o
  que já foi sorteado continua valendo.
- Feriados estaduais e municipais ficam de fora (o evento é da instância).

## Fontes

- Metaplay, "Introduction to game events" (eventos mantidos no servidor, cliente
  recebe só o ativo): https://docs.metaplay.io/feature-cookbooks/in-game-events/introduction-to-game-events
- Bugnet, "How to build a live ops calendar backend" (hora do servidor como
  autoridade): https://bugnet.io/blog/how-to-build-a-live-ops-calendar-backend
- Algoritmo de Meeus/Jones/Butcher para a Páscoa: https://en.wikipedia.org/wiki/Date_of_Easter

## Adendo (2026-12-10): o cliente vê o próximo

O dono do produto quer que todo mundo saiba dia, hora e tipo do **próximo**
evento, para se organizar e estar na call. Muda o "cliente sabe só do ativo":

- `GET /api/xp-events/active` e o WS `xp:event` passam a mandar
  `{ active, next }`. `next` é o que começa primeiro depois de agora, entre o
  sorteado agendado e o próximo feriado; nunca a lista dos futuros.
- O próximo sorteado é sorteado assim que o último **começa** (antes: quando
  acabava), para existir um próximo durante o evento. A regra de intervalo não
  muda.
- O `xp:event` sai também quando só o `next` muda; o toast de início continua
  só quando o ativo muda.
- O Evento Surpresa aparece com tipo e horário como os outros (decisão do dono).

## Adendo (2026-12-27): gestão no Painel do time

O time tech (`TECH_TEAM_USER_IDS`) ganhou a aba `Eventos de XP` (`/admin/eventos-xp`)
com rotas próprias em `/api/admin/xp-events` (`GET`, `POST`, `PATCH /:id`,
`DELETE /:id`), protegidas por `admin.RequireTeam` (404 para fora do time). As
rotas legadas `/api/xp-events` continuam funcionando com as mesmas regras:

- **Agendar e alterar:** criação manual (agora ou futura) aceita até 24 h;
  edição de evento futuro (manual ou sorteado) aceita até 48 h para `weekend`
  sorteado e 24 h nos demais, sem exigir `minGap` de 10 dias (o `minGap` segue
  valendo para o próximo sorteio automático depois dele).
- **Colisões:** criação e edição recusam (`409`) sobreposição com feriado
  nacional ou outro evento não cancelado; o sorteio automático (`DrawAvoiding`)
  também evita manuais futuros agendados.
- **Cancelamento e re-sorteio:** cancelar um sorteado futuro aciona
  imediatamente um novo sorteio ancorado no último sorteado já iniciado.
- **Banner e WS:** `next` passa a incluir manuais agendados no futuro, e
  `eventKey` inclui `EndsAt.Unix()` para avisar quando só a duração muda.
- **Auditoria:** toda ação do time grava em `admin_audit_log`
  (`xp_event.agendar`, `xp_event.alterar`, `xp_event.cancelar`, alvo
  `evento_xp`).
