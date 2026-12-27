# 0143. E-mail não confirmado não bloqueia nada, só não conta para o badge dos outros

- Status: aceito
- Data: 2026-12-27
- Relacionado: [0010](0010-afk-em-call.md), [0016](0016-nivel-do-servidor.md), [0108](0108-presentes-de-natal-sorteados-e-contados-no-servidor.md), [0142](0142-servidor-oficial.md)

## Contexto

Confirmar o e-mail era exigido para entrar e convidar em servidores, criar bot e plugin, usar propostas, denunciar, marcar
partidas e ganhar presentes de Natal, e a conta sem confirmação não somava no nível do servidor. Em 27/12/2026, 351 das 728
contas não tinham confirmado, em parte porque o e-mail não chega. A exigência barrava gente de verdade.

## Opções consideradas

1. **Tirar a exigência de tudo e manter só o anti-farm dos badges.**
2. **Tirar só do que é participar de servidor.** Continuaria barrando quem não recebe o e-mail no resto do app.
3. **Trocar por outra prova (celular, CAPTCHA).** Mais atrito e um serviço novo, sem um abuso que justifique hoje.

## Decisão

Opção 1, decidida pelo dono.

- O middleware `RequireVerified` e o código `email_not_verified` deixaram de existir.
- **Badge dos outros**: a conta sem confirmação não conta como amigo, membro, ouvinte ou gente na call para o badge nem para o
  XP de voz de outra pessoa (`contaRealSQL`, `internal/badge`). Para os próprios badges ela conta como qualquer uma; no
  Festeiro, soma as contas confirmadas da call e a si mesma.
- **Nível do servidor, presentes de Natal e apoio por Pix** contam toda pessoa com conta: só bot e visitante ficam de fora
  (`pessoaSQL`, `podeApoiar` e `server_level_real`, migration 000306).
- **Palpites e compra de pontos não mudaram**: seguem na prévia do time (`PREVIA_DO_TIME`) e ainda pedem a confirmação.

## Consequências

- Quem foi banido de um servidor volta com uma conta nova mais facilmente. Ficam os limites por pessoa e por IP que já existem.
- Contas falsas podem somar no nível de um servidor, até o teto diário de cada uma, e votar em propostas.
- Uma trava nova por e-mail não deve voltar sem outra decisão do dono.
