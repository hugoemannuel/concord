# 0119. Boas-vindas guiadas, com a trava das regras dentro do cálculo de permissões

- Status: aceito
- Data: 2026-12-21
- Relacionado: [0063](0063-castigo-na-call.md), [0096](0096-comunicado-pela-dm-do-salinha-bot.md), [0114](0114-link-proprio-e-convites-com-validade.md)

## Contexto

O dono monta uma apresentação para quem entra: mensagem com canais sugeridos, regras que precisam de
aceite e perguntas cujas respostas dão cargos. Forças: a regra tem de valer no servidor, em toda ação
(texto, reação, voz e o que vier depois), sem uma checagem em cada rota; resposta que dá cargo é uma
porta para ganhar poder; quem já era membro não pode ser barrado; apps antigos não conhecem a tela;
todos os 32 bits de permissão estão em uso (ADR 0054); a VPS é pequena.

## Opções consideradas

**Onde barrar quem não aceitou**

1. Uma checagem em cada rota que escreve. É o que se esquece na próxima rota.
2. Um cargo "Não verificado", ou tirar o @everyone. Mexe nos cargos do dono, briga com as
   sobrescritas de canal e o moderador vê um cargo que não criou.
3. **No `permission.Snapshot`**, que já responde toda pergunta de permissão: quem não aceitou fica só
   com ver canal e ler histórico, depois das sobrescritas. É a ideia do `pending` do Discord.

O castigo (ADR 0063) barra só nas calls, no `requireConnect`. A trava passa por ali também, porque o
`requireConnect` lê o mesmo snapshot.

**Como guardar o que o dono montou**

1. Uma tabela por parte (regras, perguntas, respostas, cargos). Quatro tabelas e uma reordenação para
   algo que só é lido e gravado inteiro.
2. **Um documento por servidor (JSONB) e tabelas de verdade para o que se consulta**: quem aceitou o
   quê e que cargos vieram dali, com chaves estrangeiras.

**Como saber quem precisa passar**

1. Comparar a data de entrada com a data em que foi ligada. Erra quando desliga e liga de novo.
2. **Uma linha por pessoa, criada na transação que grava o membro.** Sem linha, ninguém é barrado; a
   linha some com a saída, então quem volta passa de novo.

## Decisão

As opções em negrito.

- **Aceite por versão.** A linha da pessoa guarda a versão aceita; o servidor, a atual. "Pedir novo
  aceite" só soma um: vale para quem tem linha, nunca para quem já era membro antes. O membro antigo
  que abre as perguntas por vontade própria ganha uma linha voluntária, que não o barra.
- **Passar a barrar não prende quem já participava**: ao ligar de novo, ou ao pôr regras num servidor
  que não tinha, quem já estava ali fica com as regras em dia.
- **Dono e Administrador não ficam presos**: são eles que mudam as regras.
- **Cargos.** Uma resposta só dá cargo sem nenhuma permissão além das que todo membro tem por padrão
  (`DefaultEveryone`), contando as sobrescritas de canal e de categoria e o acesso aos eventos. É uma
  lista do que pode, então permissão nova nasce proibida. Quem põe o cargo precisa de Gerenciar cargos
  e de estar acima dele. Guardamos quem pôs cada cargo: ao responder, a conta é refeita com essa
  pessoa. Se ela perdeu o posto ou saiu, a resposta deixa de dar o cargo e a configuração avisa.
- **Cargos ganhos por ali** ficam numa tabela com chave para `member_roles`. Trocar a resposta só mexe
  neles; cargo que já veio de um moderador não entra na conta.
- **App antigo.** A recusa traz o texto que explica o que falta (`code: rules_pending`). Na primeira
  recusa, o Salinha Bot manda uma DM com o link do servidor no navegador, onde a tela existe. O app
  novo trava os controles antes, então só cai nisso se tentar antes de saber do novo aceite.
- **Votar em enquete e seguir tópico** também pedem o aceite. São as duas ações que só exigiam ver o
  canal, então são as únicas com uma conferência própria. O resto dos tópicos e dos fóruns
  (ADR 0115) herda a trava do canal pai.

## Consequências

- Uma rota nova que confira permissão já respeita a trava. Uma que só confira "é membro" não: hoje,
  confirmar presença em evento, mudar o próprio perfil no servidor, bater na porta de uma call trancada
  (a entrada continua barrada) e mandar DM a outro membro continuam liberados.
- Pedir novo aceite tira da call quem está nela e ainda não aceitou (é a mesma reavaliação de quando
  um cargo muda). A tela avisa antes de salvar.
- Cada aceite refaz o snapshot do servidor, como uma entrada ou uma troca de cargo já fazem.
- Um cargo que ganha permissão de moderação depois continua com quem já o tem; só para de ser dado.

## Fontes

- Discord, onboarding (perguntas, `role_ids` por resposta, canais padrão): https://discord.js.org/docs/packages/discord-api-types/main/v10/APIGuildOnboardingPrompt:Interface
- Pycord, editar o onboarding exige `manage_guild` e `manage_roles`: https://docs.pycord.dev/en/master/_modules/discord/onboarding.html
- JSONB para o que é lido e gravado inteiro, tabelas para o que tem relação: https://appmaster.io/blog/postgresql-jsonb-vs-normalized-tables
