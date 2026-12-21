# 0114. Link próprio e convites com validade num domínio próprio, com o nome buscado sem hífen

- Status: aceito
- Data: 2026-12-21

## Contexto

O servidor ganha um nome para o link (`/convite/turma-da-bia`) e convites que vencem ou têm
limite de usos. As forças: o código de hoje (`^[A-Z0-9]{4,16}$`) é digitado em maiúsculas e sem
hífen, então o nome `abcd1234` e o código `ABCD1234` são a mesma coisa para quem digita; os
apps instalados não aceitam hífen no link; um convite de 1 uso serve a uma pessoa só, mesmo com
dois cliques juntos; e `internal/server` já é grande. No banner, o app antigo só aceita URL com
letras, números e hífen, e o binário antigo (num rollback) apaga a imagem que não reconhece.

## Opções consideradas

1. **Nome guardado como a pessoa escreveu e comparado em minúsculas.** Simples, mas o código e
   o nome viram dois espaços que se confundem, e o app antigo, que tira o hífen, não acha nada.
2. **Nome com uma chave: sem hífen e em maiúsculas, igual ao código normalizado.** Um espaço só
   de busca. `turma-da-bia` e `turmadabia` contam como o mesmo nome (o que também evita imitação).
3. **Uma tabela única para código, nome e convite.** Unicidade garantida pelo banco, mas obriga
   a migrar `servers.invite_code`, que o binário antigo continua escrevendo.

Para contar os usos: (a) ler, conferir e gravar; (b) `UPDATE ... WHERE uses < max_uses` na mesma
transação que grava o membro; (c) guardar uma linha por uso. A primeira tem corrida; a terceira
guarda quem entrou por qual link, dado pessoal que ninguém pediu.

## Decisão

Opção 2 com (b), em `internal/invitelink`. `internal/server` continua dono do código permanente
e da entrada; resolve o resto por uma porta pequena (`InviteLinks`).

- **Uma busca só** para a prévia, o cartão e a entrada: código permanente, depois convite com
  validade, depois nome. O nome é recusado se a chave já é um código, e um código novo não sai
  igual a um nome. Se os dois nascessem no mesmo instante, o código ganha sempre.
- **Código aposentado** (trocado, revogado, vencido ou de servidor apagado) não vira nome: um
  gatilho o guarda em `retired_invite_codes`, senão os links antigos já postados abririam o
  servidor de quem pegasse o nome. Os trocados antes disto não estão gravados; por isso o nome
  com cara de código sorteado (8 letras e números, com número antes de letra) também é recusado.
- **Uso gasto na transação da entrada**: quem já é membro, está banido ou falha não gasta.
- **Vencido e esgotado** respondem 404 com `code` próprio (o app antigo mostra "inválido ou
  expirou"). Ficam 7 dias no banco para a mensagem ser clara e depois a faxina apaga.
- **O link que abre o app** (`salinha://`) sai da página web já sem hífen: o app antigo entende.
- **Trocas do nome**: 5 em 24 h por servidor, contadas no banco. Tirar o nome é sempre permitido.
- **Banner animado**: a URL continua `/api/server-profile-images/<uuid>`, sem o `a_` do avatar,
  e um campo `animated` diz que há quadro parado em `/static`. Quem decide é o servidor, pelo
  arquivo que existe, e a faixa e o fundo recusam imagem animada.

## Consequências

- App antigo entra por nome de até 16 letras e números; acima disso, pela página web.
- Nome sem hífen é mais fácil de adivinhar que um código: quem o escolhe abre a porta a quem
  souber o nome, mesmo com o perfil privado. A tela avisa.
- `retired_invite_codes` só cresce (uma linha curta por código, sem dado de ninguém).
- GIF com fundo transparente no banner mostra o quadro parado por trás.
- Um servidor pode perder o nome antigo assim que troca; não há período de carência.

## Fontes

- [Link próprio no Discord: até 25 caracteres, minúsculas, números e hífen](https://support.discord.com/hc/en-us/articles/115001542132)
- [Read Committed: o `UPDATE` que esperou a trava confere o `WHERE` de novo](https://www.postgresql.org/docs/current/transaction-iso.html#XACT-READ-COMMITTED)
