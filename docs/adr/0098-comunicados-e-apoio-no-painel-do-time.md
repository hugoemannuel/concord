# 0098. Comunicados e apoio no painel do time, com a sessão do time tech

- Status: aceito
- Data: 2026-12-14
- Complementa: [ADR 0096](0096-comunicado-pela-dm-do-salinha-bot.md) (a rota interna
  continua), [ADR 0093](0093-avisos-enviados-a-qualquer-momento.md) e
  [ADR 0078](0078-pagamento-pix-abacatepay.md). Painel: ADR 0097.

## Contexto

O ADR 0096 entregou o comunicado do Salinha Bot só pela rota `POST /internal/comunicados`,
de dentro da VPS, e descartou a rota com sessão "para aquela entrega": é uma porta de DM
em massa aberta à internet atrás só de uma sessão. Na prática o envio para 142 contas saiu
por `ssh` + `curl`, com o id da própria conta buscado em SQL para testar antes. O mesmo vale
para a lista de apoiadores da campanha (ADR 0078), que só saía por SQL na VPS.

Agora existe o painel do time em `/admin` (ADR 0097) e o dono pediu que enviar avisos e ver
o que o time precisa fique numa tela só, sem entrar na VPS.

Forças: o envio em massa sai em nome do bot oficial e não dá para desfazer; o time é de 2 a
3 pessoas; o envio leva segundos (uma DM por conta, um envio por vez); a VPS é pequena.

## Opções consideradas

Para a porta:

1. **Rota em `/api/admin/comunicados` com a sessão, só para `TECH_TEAM_USER_IDS`, com travas
   no servidor** (abaixo). Mesmo padrão do `internal/aviso` (o time manda o cartão para todo
   mundo pela sessão desde o ADR 0093).
2. **Tela que chama a rota interna** (túnel SSH ou token no navegador). Mantém o token fora
   da sessão, mas o token no app vira segredo exposto, e o túnel não serve no celular.
3. **Continuar só com `curl`.** Sem risco novo, mas o dia a dia segue na VPS.

Para o andamento: o `POST` síncrono de hoje com um `GET /andamento` consultado a cada
segundo pela tela ("status endpoint"), contra fila com `202` + recurso de tarefa, ou
Server-Sent Events/WebSocket. Para um envio de segundos, um por vez, o `GET` leve basta e
não muda a rota interna.

## Decisão

Opção 1, por cima do mesmo `comunicado.Service` (as mesmas validações, um envio por vez, a
parada limpa no desligamento). As travas que compensam a porta aberta:

- **Time tech conferido no servidor** em toda rota, pela mesma trava do painel
  (`admin.RequireTeam`, ADR 0097: 404 para o resto, o painel nem existe para quem não é do
  time). A sessão é a mesma de qualquer ação do app.
- **Teste para si antes, conferido no servidor**: `POST /teste` manda o texto só para quem
  está logado e fica no histórico; o envio de verdade (todas as contas ou uma lista) é
  recusado com `428 not_tested` se a mesma pessoa não mandou esse mesmo texto para si, e ele
  chegou, nas últimas 24 h. A tela também não deixa pular, mas a regra não depende dela.
- **Confirmação com o número**: para todas as contas, a tela pede para digitar o número de
  contas que vão receber (o padrão "digite para confirmar" do GitHub e dos design systems,
  com o número no lugar do nome: o erro que se quer evitar é não perceber o tamanho do envio).
  O número vai no pedido (`expected`) e o servidor recusa com `409 count_changed` se as
  contas mudaram desde que a aba abriu.
- **Trava do repetido** (o ponto que o 0096 deixou em aberto): o mesmo texto para todas as
  contas há menos de 10 minutos, por qualquer pessoa ou pela VPS, volta `409 repeated`; a
  tela explica e só manda com `confirm_repeat`, numa segunda confirmação.
- **Limite de frequência**: 10 envios (teste ou de verdade) por minuto por pessoa.
- **Histórico**: tabela `comunicado_envios` (migration 000257), aberta antes do primeiro
  destinatário e fechada com o resultado (enviados e os ids que ficaram sem receber). Sem
  conseguir abrir a linha, nada sai. A rota interna também grava (autor "VPS"). Cada envio
  pelo painel também entra na auditoria do painel (`admin_audit_log`, ações
  `comunicado.testar` e `comunicado.enviar`, com o número de contas e o resultado, sem o
  texto).

A rota interna fica como está (plano B, com SSH): sem as travas do painel, porque quem a usa
já passou por SSH e token e o pedido é montado à mão. Ela ganha só o histórico.

A aba Apoio é só leitura, num tipo próprio do `internal/apoio` (`Team`), em
`GET /api/admin/apoio`: nome, valor somado, quantidade de Pix, datas e posição (pela mesma
regra do ranking), o total e quem desligou "aparecer nos ranks", marcado. É a única saída de
valores de outras pessoas e só para o time; a tela pública continua sem valores e escondendo
quem pediu. A campanha não tem meta de valor, então a aba não mostra meta.

A aba Avisos reaproveita a tela de `/melhorias/avisos` (o componente `AvisosAdmin`).

## Consequências

- O dia a dia do comunicado e da lista de apoiadores sai da VPS. O `curl` fica para quando o
  painel estiver fora.
- Quem tem uma sessão do time pode mandar DM a todas as contas. O risco de sessão roubada
  passa a incluir isso; as travas acima reduzem o engano, não o abuso deliberado. Se isso
  mudar, o passo seguinte é pedir a senha de novo no envio para todas as contas.
- O teste fica gravado e conta para o "liberado"; trocar uma vírgula pede outro teste.
- O histórico guarda o texto de cada comunicado e quem do time mandou. Não guarda o
  conteúdo de nenhuma DM de pessoa.
- Ainda é uma mensagem por conta: com muito mais contas, vai pedir fila e ritmo (como o 0096
  já dizia).

## Fontes

- [Primer, padrão de exclusão](https://primer.style/product/scenario-patterns/delete) e
  [Vercel Geist, Destructive Action Modal](https://vercel.com/geist/destructive-action-modal)
  ("digite para confirmar").
- [Wisetail, Community Broadcasts](https://support.wisetail.com/hc/en-us/articles/52682683602580-Community-Broadcasts)
  e [Infobip, Create a broadcast](https://infobip.com/docs/broadcast/create) (teste para si
  antes do envio em massa).
- [IETF draft-wright-http-progress](https://datatracker.ietf.org/doc/html/draft-wright-http-progress-02)
  e [Restalk, long-running operation polling](https://github.com/restalk/restalk-patterns/blob/gh-pages/long-running-operation-polling.md)
  (andamento por consulta).
- ADR 0093 e 0096 deste repo.
