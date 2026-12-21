# 0115. Guardar tópico e post de fórum como canal filho, fora das listas de canais

- Status: aceito
- Data: 2026-12-21
- Relacionado: [0003](0003-chat-do-canal-de-voz.md), [0054](0054-emojis-de-outros-servidores.md)

## Contexto

O tópico precisa de tudo que uma sala já tem: anexos, reações, respostas,
menções, enquete, edição, fixadas, busca, "digitando", modo lento e mensagens
temporárias. Um post de fórum é a mesma coisa com título, etiquetas e uma
primeira mensagem.

Forças:

- não criar uma segunda pilha de mensagens;
- os apps que já estão nas máquinas das pessoas não podem ver nem quebrar com
  isso, e a API não tem versão: o servidor só sabe o que cada pedido traz;
- os 32 bits de permissão estão em uso (ADR 0054);
- um fórum pode ter milhares de posts numa VPS de 2 vCPU. O cache de permissões
  carrega todos os canais do servidor a cada mudança de cargo.

## Opções consideradas

1. **Relação entre mensagens** (Slack `thread_ts`, Matrix `m.thread`): a
   resposta fica no canal e aponta para a mensagem raiz. A permissão é a do
   canal, sem trabalho. Mas toda leitura do canal passa a ter de esconder as
   respostas (lista, busca, não lidas, fixadas, limpeza), o app antigo mostraria
   tudo no canal, e tópico sem mensagem de origem não cabe no modelo.
2. **Canal filho** (Discord: "threads can be thought of as temporary
   sub-channels"): o tópico é uma linha de `channels` com `parent_id`. As
   mensagens já funcionam por `channel_id`. O custo, que a MSC3440 aponta ao
   recusar "threads as rooms" no Matrix, é manter acesso e listas em dia: a
   permissão tem de vir do pai, e o canal filho não pode aparecer como canal.
3. **Tabelas próprias** (`topics`, `topic_messages`): nada muda para os apps
   antigos, mas duplica as cerca de 60 rotas e tabelas ligadas a mensagem.

## Decisão

Opção 2, com o estado do tópico numa tabela ao lado.

- `channels.parent_id` e os tipos `topic` e `forum`. O que é só do tópico
  (origem, inatividade, fechado, contagem, última atividade, fixado) fica em
  `topics`; quem participa, em `topic_members`; fórum, em `forum_settings`,
  `forum_tags` e `topic_tags`.
- **Permissão herdada na leitura, não copiada.** O tópico fica fora do snapshot
  de permissões. O `permission.Service` guarda um índice em memória
  `tópico → pai` e responde pelo pai. Assim mudar um cargo não recarrega
  milhares de posts, e não existe cópia de regra para ficar velha. Tópico que o
  índice não conhece não dá acesso nenhum (falha fechada).
- **Tópico fechado por moderador** tira, no mesmo lugar, escrever e reagir de
  quem não tem `MANAGE_MESSAGES`: todas as rotas de mensagem obedecem sem saber
  que tópico existe. O canal de fórum tira escrever de todos (lá não há chat);
  criar post usa a permissão "crua" do canal.
- **App antigo**: `GET .../channels` e `GET .../categories` só trazem fórum com
  `?include=forum`, e nunca trazem tópico. Os eventos têm nomes novos
  (`topic:*`, `forum:*`), que os apps de hoje ignoram. `message:create` de um
  tópico só vai para quem está com ele aberto; quem participa recebe
  `topic:message`.
- **Arquivar é conta, não tarefa**: arquivado = fechado, ou última atividade
  mais o prazo no passado. Nenhum processo varre tópicos.
- **Só os 32 bits que existem**: ver = ver o pai; criar e escrever =
  `SEND_MESSAGES` no pai; renomear e fechar = quem criou ou `MANAGE_MESSAGES`;
  apagar e fixar = `MANAGE_MESSAGES`; ajustes do fórum = `MANAGE_CHANNELS`.
- A lista de posts pagina por cursor (`última atividade, id` ou
  `criação, id`), com um índice para cada ordem.

## Consequências

- Todo SQL novo que liste `channels` de um servidor precisa de
  `parent_id IS NULL`. Hoje são a lista de canais, a de categorias e o snapshot.
  O que soma por canal usa o pai (`COALESCE(parent_id, id)`), como as
  estatísticas do servidor (ADR 0120).
- `UNIQUE (server_id, name)` virou índice único só dos canais sem pai: tópicos
  podem repetir nome.
- **Rollback**: o binário anterior funciona com o schema novo, mas listaria os
  tópicos já criados como canais comuns até a versão nova voltar.
- Os apps antigos não veem fórum nem tópico; quem é marcado num tópico só vê a
  menção pelo app novo (ou pelo push do Android).
- O Android de antes dos tópicos recebe o push de quem participa e abre o tópico
  como um canal, mas não tem o botão de sair: até atualizar, só silenciando o
  canal pai.
- O cadeado fica em memória (como todo o cache de permissões): vale para uma
  instância só do backend.
- Tópico privado e permissão própria por tópico ficam de fora.

## Fontes

- [Discord: Threads](https://docs.discord.com/developers/topics/threads)
- [Slack: conversations.replies](https://docs.slack.dev/reference/methods/conversations.replies/)
- [Matrix MSC3440: threading via relations](https://github.com/matrix-org/matrix-spec-proposals/blob/main/proposals/3440-threading-via-relations.md)
