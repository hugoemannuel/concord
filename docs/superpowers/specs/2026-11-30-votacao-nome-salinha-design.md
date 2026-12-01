# Votação do novo nome da Salinha

Data: 2026-11-30 · Mockup aprovado: https://claude.ai/artifact/6WBpGzsng6Nb15QwosL8Gb

## Objetivo

A Salinha vai ser lançada oficialmente, mas já existe outro app com esse nome.
Na próxima atualização, todo usuário vê um modal para **sugerir** um nome e
**votar** nos nomes da galera. A votação é consultiva ("ajudar a decidir"). Quando
ela fecha, o **Salinha Bot avisa os devs** na DM com o nome mais votado.

Sucesso: a galera participa (vota e sugere) e os devs recebem o resultado sem
precisar abrir nada.

## Decisões (e o porquê)

| Decisão | Por quê |
|---|---|
| Uma votação por vez, aberta pela variável `VOTACAO_NOME_ATE` (data/hora ISO com fuso). Sem a variável, nada aparece. | Dá para ligar e desligar sem migration nem tela de admin; a data já aparece no modal. |
| Fecha sozinha na data; ao fechar, o Salinha Bot manda a DM para cada id de `TECH_TEAM_USER_IDS`, **uma vez** (gravado no banco). | A pergunta "data fixa ou dev fecha na mão" ficou sem resposta: fiquei com a data fixa (decisão minha), que é o que o modal mostra. |
| 1 voto por pessoa; pode trocar ou tirar até fechar. | É uma escolha, não uma nota; trocar evita "voto perdido" depois de ver sugestões novas. |
| Contagem e % visíveis durante a votação, atualizadas ao vivo (WS). | Mais gostoso de acompanhar; aprovado no mockup. |
| Até 2 sugestões por pessoa; 2–24 caracteres (letras, números, espaço, hífen e apóstrofo). Sugerir um nome que já existe (sem diferenciar maiúscula, acento e espaço) vira voto nele. | Evita spam e nomes repetidos. |
| "Salinha" não entra na lista. | O nome já é de outro app. |
| O time tech (`TECH_TEAM_USER_IDS`) pode remover uma sugestão (os votos nela somem). | Toda sugestão é pública: precisa de um jeito de tirar nome ofensivo. |
| Empate no fim: a DM lista os empatados. | Consultiva: os devs decidem. |
| O modal aparece uma vez por pessoa (marcado no aparelho), depois do modal de novidades, nunca junto. Depois disso a votação fica num card no topo das Novidades. | Não empilhar modais; quem fechou acha de novo. |
| Desktop e web neste PR. Android fica para um PR seguinte. | O PR já leva a correção das Novidades; o app Android tem a própria camada de UI. |

## Abordagens consideradas

1. **Módulo novo `namevote` (escolhida).** Duas tabelas pequenas, serviço,
   handler e rotas no padrão `internal/<domínio>/`; job que fecha na data. Simples,
   isolado e sem tocar god files.
2. **Reaproveitar as propostas (kanban).** Cada nome seria um card: mas card tem
   aprovar/reprovar próprio, 7 dias, vira issue no GitHub. Semântica errada.
3. **Reaproveitar as enquetes do chat.** São de um canal/servidor (não de todos os
   usuários), têm número fixo de opções e não aceitam sugestão. Não serve.

Segue o padrão do repo, então não precisa de ADR.

## Arquitetura

Backend (`backend/internal/namevote/`):
- `model.go`: `Poll` (ends_at, closed), `Option` (id, name, author, votes, created_at), `View` (opções + meu voto + minhas sugestões + total).
- `repository.go`: tabelas `name_vote_suggestions` (id, name, name_key único, author_id, created_at) e `name_vote_votes` (user_id PK, suggestion_id) e `name_vote_results` (ends_at PK, notified_at). Migration `000225_name_vote`.
- `service.go`: `View`, `Suggest`, `Vote`, `Unvote`, `Remove` (tech), `CloseDue` (fecha e avisa uma vez). Regras de nome em `name.go` (normalização e validação, puras).
- `handler.go` / `routes.go`: `GET /name-vote`, `POST /name-vote/suggestions`, `PUT /name-vote/vote`, `DELETE /name-vote/vote`, `DELETE /name-vote/suggestions/:id` (tech). Todas com login; 404 sem votação ligada; 409 depois de fechar.
- `backend/cmd/wire_namevote.go`: liga serviço, `salinhaBotNotifier`, `TECH_TEAM_USER_IDS`, `VOTACAO_NOME_ATE` e o job (`Run` com ticker de 1 min).
- WS: `name_vote:update` (BroadcastAll) com as opções e o total, sem o voto de ninguém.

Frontend (`frontend/src/renderer/src/features/namevote/`):
- `api/nameVote.ts`, `store/nameVoteStore.ts` (store próprio, nada em god store), `lib/` (ordenação, %, texto do rodapé: puros e testados).
- `components/NameVoteModal.tsx` (usa `Modal`, `Button`, `Input` de `shared/ui`; folha de baixo no celular pelo próprio `Modal`), `NameVoteList.tsx`, `SuggestNameField.tsx`, `NameVoteCard.tsx` (topo das Novidades).
- `components/NameVoteGate.tsx`: montado no App ao lado do `ReleaseGate`, só abre quando o gate não está mostrando nada.
- Evento WS tratado no próprio feature.
- Cores só por tokens; o verde do "Seu voto" usa os tokens de positivo.

## Textos (aprovados no mockup)

- Pílula: "Votação aberta até {data}"
- Título: "Qual vai ser o novo nome da Salinha?"
- Corpo: "Vamos lançar a Salinha oficialmente! Como já existe outro app com esse nome, estamos chamando todo mundo para ajudar a escolher o novo. Vote no que você mais curtir ou sugira o seu: toda sugestão entra na lista para todo mundo votar."
- Campo: "Sugerir um nome" / placeholder "Digite um nome" / botão "Sugerir"
- Ajuda: "Até 2 sugestões por pessoa. Nome repetido vira voto no que já está na lista."
- Retornos: "“{nome}” entrou na lista. Agora é com a galera!", "“{nome}” já estava na lista: seu voto foi para ele.", "Você já sugeriu 2 nomes.", "Digite um nome para sugerir."
- Lista: "{n} nomes · {n} votos", "Mais votados" / "Mais novos", "por @{usuário} · {n} votos · {p}%", etiqueta "nova", botões "Votar" / "Seu voto"
- Rodapé: "Dá para voltar aqui pelas Novidades." / "Você pode trocar o voto até {dd/mm}." · botões "Votar depois" / "Pronto"
- Card das Novidades: "Votação do novo nome da Salinha", "aberta até {data}", botão "Ver votação e sugerir"
- DM do bot (aos devs): "**A votação do nome terminou.** O mais votado pela galera foi **{nome}**, com {v} de {total} votos ({p}%).\nPódio: 1º … · 2º … · 3º …\n{total} pessoas votaram e {n} nomes foram sugeridos. Hora de preparar o lançamento oficial com o nome novo."

**Pendentes de aprovação** (não estavam no mockup):
- Aviso fixo da DM do bot: "O Salinha Bot só manda avisos sobre as suas sugestões; não dá para responder." → "O Salinha Bot só manda avisos; não dá para responder."
- Empate na DM: "**A votação do nome terminou empatada** entre {nomes}, com {v} votos cada."
- Notas do changelog: "Votação do novo nome da Salinha: sugira um nome e vote nos da galera." e (correção) "A tela de Novidades voltou a carregar."

## Fora de escopo

- App Android (PR seguinte).
- Trocar a cor principal do app (`--brand` é o roxo do Discord): decisão separada.
- Renomear o app de fato.
- Mais de uma votação ao mesmo tempo, histórico de votações.

## Verificação de ponta a ponta

1. Testes Go (`namevote`: nome, regras de voto/sugestão, fechar e avisar uma vez, tech remove) e Vitest (lib, modal, card, gate).
2. Local com `VOTACAO_NOME_ATE` daqui a 2 min: duas contas votam e sugerem, a outra vê ao vivo; ao fechar, o bot manda a DM para o id de tech e não repete após reiniciar o backend.
3. Responsivo: 360, 768 e 1280 px, toque e teclado (Tab passa por campo, ordenação, votos e fechar; Enter sugere).
4. `node scripts/affected-tests.mjs pr` verde.

## Convite na DM (adendo, 2026-11-30)

O Salinha Bot chama para a votação, na DM, quem já está na versão com o botão e
ainda não votou nem sugeriu. Uma vez por pessoa (`name_vote_invites`).

- **Quem pede é o app**: ao carregar a votação, sem voto e sem sugestão, o app
  faz `POST /name-vote/invite`. Assim só recebe quem já atualizou (versão antiga
  não pede), sem comparar versão no servidor. O servidor confere de novo
  (aberta, sem voto, sem sugestão) e marca antes de mandar (no máximo uma DM).
- **Botão**: a DM termina com `<endereço que o app usou>/votacao-nome`. Numa
  mensagem do Salinha Bot, o app troca esse link pelo cartão da votação com o
  botão "Votar ou sugerir" (abre o modal). Clicar no link também abre o modal e
  ele não ganha prévia.
- O servidor não sabe quem só fechou o modal (fica no aparelho): "não viu"
  vira "não votou nem sugeriu".
