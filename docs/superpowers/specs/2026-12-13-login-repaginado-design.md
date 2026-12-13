# Login e criar conta repaginados ("a porta da Salinha")

Data: 2026-12-13. Protótipo aprovado: artefato "porta da Salinha" (23 telas, desktop e
Android). Decisão de arquitetura: [ADR 0094](../../adr/0094-telas-de-conta-noite-e-fonte-caveat.md).

## Por quê

As telas de conta não seguiam nem a landing nem o app. São a primeira coisa que alguém
vê: devem parecer a mesma Salinha da landing.

## O que muda

- Cena da landing à noite: luminária que acende conforme os campos são preenchidos, pisca
  ao entrar e balança no erro; moldura torta do logo; estrelas; bilhete escrito à mão (Caveat).
- Cartão "Noite" (o da landing), botão "aceso" com borda e sombra sólida.
- Desktop/web: cartão no meio da moldura; abaixo de 640 px, folha que sobe de baixo.
  Android: cena no topo e folha de baixo.
- Login: título "Entrar na Salinha", cartão do convite (quando veio de link), erro em aviso
  único sem dizer qual campo está errado, detalhes da conexão quando está sem rede.
- Criar conta em 3 passos (você, acesso, seu dia) com varal de luzinhas; prévia ao vivo
  de como a pessoa aparece no chat; força da senha; aniversário opcional com "Pular".
  Fim: "Luz acesa, Nome!" com o lembrete do e-mail e "Abrir a Salinha".
- Sem "confirmar senha" (cadastro e senha nova).
- Senha esquecida: tela "Olha seu e-mail" com reenviar após 45 s e "Usar outro e-mail".
- Confirmação de e-mail: envelope com selo.

## Textos

Exatamente os do protótipo, bilhetes incluídos (aprovados em 2026-12-13).

## Fora

- Convite no app Android (o app ainda não abre links de convite na tela de entrar).
- Tela de senha nova e confirmação de e-mail no app (os links abrem na web).
