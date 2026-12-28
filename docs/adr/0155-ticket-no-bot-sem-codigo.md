# 0155. Ticket no bot sem código: um canal privado por atendimento, e o bot pronto que nasce no boot

- Status: aceito
- Data: 2026-12-28
- Relacionado: [0131](0131-motor-de-regras-do-bot-sem-codigo.md) (bot sem código), [0144](0144-servidor-oficial.md) (servidor oficial), [0146](0146-sons-padrao-na-mesa.md) (conteúdo pronto no boot)

## Contexto

Quem vem do Discord pede "um bot de ticket": a pessoa toca num botão e fala com a equipe num canal que os outros não veem. O bot sem código respondia e dava cargo, mas não criava canal. O pedido também é que qualquer servidor só adicione o bot, sem montar nada, e que ele já esteja no servidor oficial. Forças:

- um bot da vitrine está em vários servidores com **uma** lista de regras: ela não pode depender do id de um cargo ou canal;
- criar e apagar canal é destrutivo: o bot não pode apagar um canal comum por engano, nem encher o servidor de canais;
- o motor age sempre com as permissões do bot.

## Opções consideradas

**Onde o atendimento acontece**

1. Tópico privado no canal do painel. Não enche a lista de canais, mas os tópicos daqui herdam quem vê do canal pai: seria uma segunda regra de acesso, em todo lugar que lê tópico.
2. Conversa em grupo no privado. A equipe muda com o tempo e um grupo não segue cargo.
3. **Um canal de texto privado por ticket (escolhida).** É o que o Ticket Tool e os outros fazem, usa as permissões de canal que já existem e aparece no registro de auditoria.

**Como entra no bot sem código**

1. Só um bot com código, rodado por nós. Mais um processo na VPS, e ninguém poderia adaptar.
2. Ações genéricas (`create_channel`, `delete_channel`). Mais poder do que o pedido precisa: uma regra errada apagaria canal de verdade.
3. **Duas ações, `open_ticket` e `close_ticket` (escolhida).** A segunda só apaga o que a primeira criou.

**De onde sai o bot pronto**

1. Uma pessoa do time cria pela tela. Não se repete num banco novo e as regras não passam por revisão.
2. SQL numa migration. Pularia as regras de criar, instalar e salvar, e o cache de permissões não saberia.
3. **O boot cria pelos mesmos serviços da API (escolhida).**

## Decisão

- `internal/ticket` abre e fecha. O canal nasce na categoria do canal do botão (ou fora dela, se um cargo da equipe não vê a categoria), fechado para o `@everyone` e aberto para a pessoa, a equipe e o bot; ninguém ganha uma permissão que o bot não tem. O bot precisa de Ver canais, Enviar mensagens, Gerenciar canais e Gerenciar cargos, como qualquer membro que cria um canal, escolhe quem entra e escreve nele.
- `bot_tickets` diz quais canais são tickets. Só eles são apagados, e só pelo bot que os abriu. Apagar o canal à mão também encerra o ticket (`ON DELETE CASCADE`).
- A equipe são os `role_ids` da regra. Sem eles, ou se nenhum existe no servidor, são os cargos que moderam (Gerenciar mensagens, Gerenciar canais ou Administrador), do mais alto para o mais baixo, até 20.
- Limites: um ticket aberto por pessoa em cada bot e servidor (índice único, mais uma trava em memória para o clique dobrado), 5 por hora por pessoa e 100 abertos por bot em cada servidor.
- Se a primeira mensagem não sai, o canal é desfeito, mesmo que o bot já tenha perdido o acesso: sem ela não há botão de fechar. Se o texto ficou vazio (uma opção não preenchida), sai a menção a quem abriu.
- O aviso de canal apagado vai só a quem via o canal: um ticket fechado não mexe no app dos outros.
- `close_ticket` roda depois da resposta, que não teria mais onde aparecer.
- `conditions.managers_only` deixa a regra só para quem tem Gerenciar servidor, sem citar cargo. É o que protege o `/painel` do bot público.
- `internal/readybot` cria o bot **Ticket** uma vez, na conta dona do servidor oficial: ficha, regras, instalação no servidor oficial e, por último, a vitrine. `ready_bots` guarda até onde foi; uma falha continua no próximo boot. Pronto, o servidor não mexe mais nele: quem é dono edita ou apaga. Sem servidor oficial (servidor próprio), nada é criado.
- As regras do bot pronto e o modelo **Ticket** do editor são os mesmos, e um teste confere.

## Consequências

- Boas: qualquer servidor tem atendimento em dois passos (adicionar e `/painel`), e quem quer outro texto usa o modelo.
- Ruins: fechar apaga as mensagens, sem cópia. Quem precisar de histórico não fecha o ticket ou usa um bot com código.
- Se o servidor cair no instante entre criar o bot pronto e anotar qual é, o próximo boot cria outro, e o primeiro fica privado na conta dona. Desfazer a migration 000319 e aplicá-la de novo também cria outro.
- Mudar as regras do bot pronto depois é na ficha dele, não numa versão nova.

## Fontes

- [Ticket Tool](https://top.gg/fr/bot/1506999581722804274)
- [Permissões por canal no Discord](https://docs.discord.com/developers/topics/permissions)
- [Tópicos privados no Discord](https://docs.discord.com/developers/topics/threads)
