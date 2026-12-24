# 0132. Avisar, suspender e banir a partir da denúncia, com `users.suspended_at` como única trava

- Status: aceito
- Data: 2026-12-24
- Relacionado: [0097](0097-painel-admin-do-time-e-suspensao.md) (suspensão pelo painel)

## Contexto

O time via a denúncia de um perfil com alusão a assassinos e só podia arquivar ou resolver. Faltava falar com a pessoa,
ouvi-la e punir. Forças:

- a conta suspensa já tem uma trava (`users.suspended_at`) conferida no login, no refresh e em cada token;
- a pessoa precisa entender o motivo, mas quem não é dono da conta não pode descobri-lo;
- quem denunciou nunca pode ser revelado;
- a prova não pode sumir quando a pessoa troca o avatar;
- banir o dono de um servidor não pode punir, sem querer, quem está dentro dele.

## Opções consideradas

**Onde guardar o banimento**

1. Uma coluna `banned_at` ao lado de `suspended_at`. São duas travas para conferir em todo lugar, e esquecer uma é uma falha
   de segurança.
2. **`suspended_at` continua a única trava, e `account_punishments` guarda tipo, motivo, prazo e servidores (escolhida).**
   Reativar pelo painel encerra a punição na mesma consulta.

**Onde a pessoa se explica**

1. Responder na DM do Salinha Bot. A DM é só leitura, e uma conversa aberta não tem fim nem dono.
2. **Um cartão na DM, a partir do link `/aviso/<id>` (escolhida).** Uma explicação por aviso, que cai no histórico da denúncia.
   App antigo mostra o texto e o link, que abre a página na web.

**O que fazer quando o prazo acaba**

1. Suspender sozinho. Uma denúncia de má-fé e uma pessoa sem acesso viram punição.
2. **Voltar para "Em aberto" com o selo "Prazo vencido" (escolhida).** O time decide.

**Servidores de quem foi banido**

1. Apagar todos, ou passar para o membro mais antigo. Decide pelo time, e apagar não volta.
2. **Escolha por servidor, com "manter" de padrão (escolhida).** Apagar exige uma confirmação à parte.

## Decisão

- `internal/moderacao` cuida do aviso, da explicação, da limpeza e da punição. A posse e a exclusão de servidor, a suspensão,
  a DM e a auditoria continuam com os seus donos; `cmd/wire_moderacao.go` só liga.
- O status da denúncia não ganha valores: `waiting` é um filtro (aberta, avisada, no prazo e sem resposta).
- Punir fecha a denúncia **antes** de mexer na conta: com dois do time ao mesmo tempo, só um pune. Se a punição falhar, a
  denúncia volta para a fila.
- O histórico diz ao time se a pessoa viu o aviso: `seen_at` é a primeira vez que o cartão carregou para ela. Sem essa hora
  (app sem o cartão, aviso mais antigo), vale ter lido a DM do Salinha Bot até a mensagem do aviso, e a tela mostra só "Visto".
- No banimento, tudo é conferido antes. Depois de banir, os servidores são tratados um a um, e o que falhar fica como estava e
  aparece no histórico.
- O login de conta punida leva motivo, prazo e destino dos servidores, só depois da senha certa.
- Banimento também manda e-mail, só para endereço confirmado (um não confirmado pode ser de outra pessoa).
- Suspensão com prazo é liberada por um laço de 1 minuto, que confere se a punição ainda é a mesma.
- Conta do time e de bot não é punida pela denúncia.
- As imagens da denúncia contam como em uso (`user.MediaKeeper`), então trocar o avatar não apaga a prova.

## Consequências

- Boas: nenhum ponto novo de checagem de acesso; o histórico da denúncia conta a história inteira.
- Ruins: o e-mail do banido fica preso à conta, mas nada impede uma conta nova com outro e-mail. Imagem de denúncia não é
  apagada do disco.
- A pessoa banida some da busca e o perfil responde 404, mas o nome continua nas mensagens que ela já mandou e na lista de
  membros dos servidores.
