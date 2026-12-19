# 0109. Reset de senha pelo painel do time, com senha provisória fixa

- Status: aceito
- Data: 2026-12-18
- Complementa: [0097](0097-painel-do-time-em-admin.md)

## Contexto

Quem perde o acesso à conta e não recebe o e-mail de "esqueci a senha"
(e-mail errado, caixa cheia, provedor que barra) fica sem saída: o painel do
time (ADR 0097) confirma e-mail, encerra sessões e suspende, mas não mexe em
senha. O dono pediu um botão no painel que resete a senha de qualquer conta
para uma senha fixa, `salinha@2026`, que o time passa para a pessoa.

Forças: tem de ser simples para o time (um clique, uma senha que todos sabem
de cor); o código é aberto (AGPL, ADR 0105), então uma senha fixa no código é
pública; o nome de usuário de qualquer conta é público; o painel já tem travas
e auditoria para as ações sobre contas.

## Opções consideradas

1. **Senha provisória fixa** (o pedido). Um clique, sem nada para copiar. Mas a
   senha é conhecida: quem souber dela entra em qualquer conta resetada até a
   pessoa trocar.
2. **Senha provisória aleatória**, mostrada uma vez no painel para o time
   repassar. É o que as referências pedem (aleatória, de uso curto). Dá mais
   trabalho ao time: copiar e entregar uma senha diferente a cada vez.
3. **O painel dispara o e-mail de recuperação.** Não revela senha nenhuma, mas
   não resolve o caso que motivou o pedido (a pessoa não recebe o e-mail).
4. **Fixa, com troca obrigatória no primeiro acesso ou prazo de validade.**
   Fecha a janela em que a conta fica com a senha conhecida, mas pede telas
   novas no app e no Android, e não impede que outra pessoa chegue primeiro.

## Decisão

Opção 1, por decisão do dono, dentro das travas que o painel já tem.

- `POST /api/admin/usuarios/:id/resetar-senha`, só para o time. A regra mora
  no `auth` (`ProvisionalPasswords`): grava o hash da senha provisória
  (`auth.ProvisionalPassword`) e encerra todas as sessões da conta.
- **Nunca na própria conta** (como as outras ações que derrubam algo) **nem em
  conta do time**: com a senha conhecida, uma conta do time abriria o próprio
  painel, e daí todas as outras contas. O time usa o "esqueci a senha".
- Nunca em bot nem em conta apagada (travas de toda ação).
- Fica na auditoria (`usuario.resetar_senha`), com quem fez e em quem.
- O aviso de confirmação mostra a senha e diz que a pessoa sai de todos os
  aparelhos.
- **Trocar a senha logado** passa a existir, porque antes só dava pelo e-mail
  de "esqueci a senha" (justo o que não chega para quem precisa do reset):
  `PUT /api/users/me/password {password, new_password}`, em Configurações →
  Minha conta → Senha (desktop e web). Pede a senha atual, não aceita a mesma
  senha e encerra todas as sessões, inclusive a de quem trocou.

## Consequências

- **A senha provisória é pública.** Está no código aberto e é a mesma para
  todos. Entre o reset e a troca pela pessoa, qualquer um que saiba o nome de
  usuário entra na conta, lê as conversas e troca a senha.
- **Nada obriga a pessoa a trocar.** Quem continuar com a provisória fica com
  a conta aberta para sempre. O time precisa pedir a troca na hora (em
  Configurações → Minha conta → Senha).
- No Android ainda não há a tela de trocar a senha: quem só usa o app troca
  pelo navegador.
- Quem tem acesso ao painel passa a poder entrar em qualquer conta que não
  seja do time (resetando e entrando). Fica registrado na auditoria, mas não é
  impedido.
- Trocar a senha fixa depois não mexe nas contas já resetadas: elas seguem com
  a antiga até a pessoa trocar.
- Se o risco pesar, o caminho é a opção 2 (aleatória) ou a 4 (prazo e troca
  obrigatória); a ação e as travas ficam as mesmas.

## Fontes

- OWASP, Forgot Password Cheat Sheet (valor aleatório, de uso único e com prazo): https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
- OWASP Developer Guide, Digital identity (trocar a senha temporária no uso seguinte; nada de senha padrão): https://devguide.owasp.org/04-design/02-web-app-checklist/06-digital-identity
- OWASP Cornucopia, AT 6 (senha temporária que não precisa ser trocada pode ser reusada): https://wiki.owasp.org/index.php/Cornucopia_-_Ecommerce_Website_-_AT_6
