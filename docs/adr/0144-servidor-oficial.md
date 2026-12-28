# 0144. Servidor oficial: toda conta nasce nele, e ele não conta como servidor em comum

- Status: aceito
- Data: 2026-12-27
- Relacionado: [0119](0119-boas-vindas-guiadas-do-servidor.md), [0145](0145-email-nao-confirmado-nao-bloqueia.md)

## Contexto

Quem cria uma conta na Salinha cai num app vazio: sem amigos e sem servidor. O servidor oficial resolve isso, com gente para
jogar, ajuda e novidades desde o primeiro minuto. Ele tem de aceitar a volta de quem saiu e não pode bagunçar o resto do app:

- "Dividir um servidor" hoje libera ver quem está online, o @, o jogo e a música, mandar DM e aparecer nos aniversários. Com
  todo mundo no mesmo servidor, tudo isso ficaria aberto para qualquer pessoa, e só parte disso faz sentido entre estranhos.
- No rank de servidores ele ficaria em primeiro para sempre.

## Opções consideradas

1. **Uma marca no servidor (`servers.official`)**, com as exceções nas consultas que tratam de servidor em comum e de rank.
2. **Um id fixo na configuração.** Sem coluna, mas cada consulta teria de receber o id, e um esquecimento abriria a
   privacidade sem ninguém notar.
3. **Entrar só ao abrir** (o servidor aparece na lista sem a pessoa ser membro). Não mexeria em "servidor em comum", mas
   criaria um segundo tipo de participação em canais, permissões, não lidas e notificações.

## Decisão

Opção 1. No máximo um servidor tem a marca (índice único parcial). Num servidor próprio da Salinha não há nenhum, e nada muda.

- **Entrada** (`internal/oficial`): o cadastro põe a pessoa no servidor antes de abrir a sessão, sem mensagem no canal de
  avisos, sem contar aos bots e avisando só menções. Se falhar, o cadastro segue. As contas que já existiam entram pela migration 000310, do mesmo
  jeito.
- **Primeira abertura**: uma janela pergunta se a pessoa continua ou sai. Continuar anuncia a chegada, como numa entrada
  comum. Quem já estava nele ou entrou por convite não vê a janela. A resposta fica por conta (`official_server_intros`): sair e voltar não pergunta de novo.
- **Volta**: `POST /official-server/join`, pelo botão no canto do rank de servidores. Quem foi banido não volta, e há limite
  de entradas por hora, porque cada uma avisa o servidor.
- **E-mail**: não é preciso confirmar para participar dele nem de servidor nenhum (ADR 0145).
- **Status**: quem está nele vê quem está online, como em qualquer servidor (decisão do dono).
- **Não conta como servidor em comum** para jogo e música, DM, servidores em comum do cartão e aniversários. A exceção são os
  bots dele, que trocam DM com qualquer um.
- **Dá para pedir amizade, mas não mandar DM** (mudança de 28/12/2026, a pedido do dono). Quem só tem o oficial em comum é um
  vínculo próprio, `official_server`: o cartão mostra o @ e "Adicionar amigo", sem "Enviar mensagem" nem "Ligar", que só
  aparecem depois do aceite. A opção "Amigos de amigos e membros de servidores" de quem recebe continua sem contar o oficial;
  se contasse, seria igual a "Todos".
- **O dono dele, o admin, recebe mensagem de qualquer pessoa** (mudança de 28/12/2026, a pedido do dono), mesmo de quem saiu do
  oficial e mesmo com "Permitir DMs de membros de servidores" desligado. Ele responde a quem escreveu, mas não puxa conversa.
  Bots ficam de fora, e quem apaga tudo que escreveu (ou deixa expirar) volta a não receber resposta dele.
  Bloqueio continua valendo, e ligar ou convidar para uma call segue a regra de sempre. O vínculo é próprio, `official_owner`:
  os apps que não o conhecem já mostram "Enviar mensagem", porque só escondem o botão dos vínculos que conhecem.
- **O @ aparece na lista de membros**, como em qualquer servidor, porque é por ele que se menciona alguém, e no cartão de
  perfil. Na lista do rank, continua escondido de quem só tem o oficial em comum. Como a lista de membros entrega centenas de
  @ de uma vez, os pedidos de amizade passaram a ter limite por hora.
- **Rank**: fica fora das duas listas, mas ganha XP e nível como qualquer um.

## Consequências

- Uma consulta nova que use "servidor em comum" precisa excluir o oficial. `TestDBOficialNaoContaComoServidorEmComum` cobre as
  que existem hoje.
- Cada mudança de status avisa todo mundo que está online no servidor oficial, ou seja, quase todo mundo que está no app.
- É o primeiro servidor com centenas de pessoas: a busca de presença passou a ser dividida em pedidos de 150 ids, porque a URL
  com todos passava do limite de alguns proxies.
- Um app anterior ao vínculo `official_server` mostra também "Enviar mensagem" no cartão; o servidor recusa.
- Um app antigo pede a presença de todos de uma vez e, sem resposta, mostra a lista inteira offline até ser atualizado.
- Quem se cadastra com o banco fora do ar pode ficar fora do servidor; entra depois pelo rank.
- A lista de membros ainda desenha todos. Com milhares de pessoas ela vai precisar carregar por partes.

## Fontes

- Padrão do repo: `internal/server/admit.go` (ganchos da entrada), ADR 0119 (trava das regras) e `internal/relationship`.
