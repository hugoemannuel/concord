# 0106. Acesso de visitante emitido pelo sistema, sem link aberto

- Status: proposto
- Data: 2026-12-17

## Contexto

Salinhas em Jogo (#829) leva quem é de outro servidor à call de uma partida sem
virar membro. O convite de visitante ([ADR 0017](0017-visitante-na-call.md)) já faz
isso, mas foi pensado para uma pessoa na call gerar um link: exige estar na call do
canal, ter "Convidar visitantes", escolher prazos fixos (2 h a 24 h) e o link serve a
até 10 pessoas, com ou sem conta. Aqui quem "convida" é o sistema, na hora em que
alguém pega um lugar, para uma conta conhecida e até um horário calculado
(`starts_at + 3h`).

## Opções consideradas

1. **Função nova no `guest` que emite o acesso direto para uma conta**
   (`IssuePass`/`EndPass`), gravando um convite sem token utilizável (limite 1) para
   manter o modelo e o varredor. O link da DM é só o caminho do canal no app: o acesso
   está preso à conta.
2. **Gerar um convite comum por partida e mandar o token na DM.** Reaproveita tudo,
   mas o link encaminhado vale para qualquer um (até 10 pessoas, até sem conta) e
   pede uma exceção às travas de "estar na call" e dos prazos fixos.
3. **Acesso próprio no `salinhasemjogo`**, com permissões de canal calculadas lá.
   Duplica o que o `guest` já faz (permissões no canal, fim do acesso, expulsão da
   call, eventos) e cria um segundo tipo de visitante.

## Decisão

Opção 1, em arquivo próprio (`internal/guest/issue.go`). As permissões continuam as
do `guest` (`basePerms | Speak | Stream`), o fim do acesso usa o mesmo caminho
(`end`), e o convite gravado leva `created_by` = quem publicou a partida, para a
auditoria do canal mostrar a origem.

## Consequências

- Um só tipo de visitante no app: lista de visitantes, expulsão e fim do prazo
  funcionam igual para quem veio por Salinhas em Jogo.
- O link da DM não dá acesso a quem o recebe encaminhado.
- O `guest` passa a ter dois jeitos de criar acesso (link e emissão direta); as regras
  comuns (banido não entra, membro não precisa) ficam numa função compartilhada.
