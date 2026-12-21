# 0111. Limite de pessoas no canal de voz e canal 18+ por declaração

- Status: aceito
- Data: 2026-12-21

## Contexto

Duas regras novas do canal, que o Discord tem e a Salinha não tinha:

- **Limite de pessoas** (0 a 99) no canal de voz. Duas pessoas na última vaga: só uma pode
  entrar. As chamadas vivem na memória do `internal/call`, com um mutex, num processo só.
- **Canal 18+**: a pessoa confirma a idade antes de abrir, e o servidor garante isso em todo
  caminho que entrega o que está dentro do canal (histórico, anexos, WebSocket, busca,
  fixadas, favoritas, encaminhamento, push, voz). Esses caminhos estão em vários domínios e
  outros vão surgir. Os 32 bits de permissão estão em uso (ADR 0054).

## Opções consideradas

**Limite**

1. *Vaga no banco* (`UPDATE ... WHERE ocupadas < limite`): serve a vários processos, mas
   duplica o estado que já é da memória e pede acerto depois de cada queda.
2. *Conferir antes de entrar* (contar e depois entrar): simples e com corrida.
3. *Conferir e ocupar a vaga no mesmo mutex* da chamada. **Escolhida.**

**18+**

1. *Checagem em cada handler*: um esquecimento vaza, e cada caminho novo precisa lembrar.
2. *Middleware nas rotas de canal*: não pega WebSocket, busca, favoritas, push nem voz.
3. *Sobrescrita de permissão automática*: aparece no editor de permissões, e a do membro
   (18 anos completados, confirmação desfeita) teria de ser recalculada em todo servidor.
4. *No cálculo de permissões do canal*, que todos esses caminhos já consultam. **Escolhida.**

## Decisão

**Limite.** `channels.user_limit`. `seatLocked` (call/membership.go) confere a porta (cheia,
trancada) e ocupa a vaga sob o mesmo `s.mu`; gravar e avisar vêm depois. Antes, a entrada pelo
canal soltava o mutex entre conferir e entrar.

- Passam do limite: quem tem *Mover membros* no canal, quem um moderador moveu e, por 2 min,
  quem caiu sem querer. Bot não conta; visitante conta.
- Diminuir o limite não tira ninguém, e recarregar as chamadas no reinício não confere limite.
- Bater na porta, aceitar um pedido e abrir um convite de sala cheia são recusados; o pedido e
  o convite continuam valendo.
- Já em outra call, o app pergunta antes (`GET /calls/can-join`) para não sair dela por um canal
  que recusa. É só prévia: quem decide é a entrada.
- A recusa é `400` com `code: channel_full`, e não `409`: o Android antigo traduz 409 como
  "já está em outra chamada" e 423 abre o pedido para entrar.

**18+.** `channels.age_restricted` e o domínio `internal/agegate`.

- `permission.Snapshot.Granted` (e `Channel`, que sai dele) devolve **0** num canal 18+ para quem não confirmou, inclusive
  dono e Administrador. Todo caminho que já confere permissão fecha junto e um caminho novo
  nasce fechado. `ChannelPerms` devolve `ErrAgeRestricted`, que vira `403` com
  `code: age_restricted`.
- `CanList`/`Listed` ignoram o aviso. São só para a lista de canais, quem está na voz e a
  administração do canal (quem marcou por engano consegue desmarcar).
- **Tópico e post de fórum seguem o canal pai** ([ADR 0115](0115-topico-como-canal-filho.md)): a
  permissão deles é lida do pai, então lista, título, prévia, cartão, conversa e busca com
  tópicos fecham juntos. Fórum também pode ser 18+. O push de tópico 18+ não leva nem o título
  dele, que é escrito por quem o criou.
- O snapshot guarda *a partir de quando* cada pessoa pode entrar. Ele não tem prazo; assim,
  fazer 18 anos ou acabar a carência vale sem ninguém invalidar nada.
- A declaração fica em `user_age_gate`, uma por pessoa, e se desfaz em Configurações.
- **A data de nascimento cadastrada vale mais que a declaração**: com menos de 18, não entra
  nem confirmando. Trocar ou apagar uma data de menor cai na carência de 30 dias, a mesma do
  badge de aniversário. Um trigger cuida disso em qualquer gravação, inclusive só do ano.
- Mensagem de canal 18+ só é encaminhada para outro canal 18+. Push e aviso no app dizem só
  que há mensagem. Quem não confirmou não recebe push do canal.
- Visitante não entra em canal 18+: sem conta, não há onde guardar a declaração.
- Convidar alguém para a call não conta a quem convida que a pessoa é menor ou não confirmou. A
  lista de quem podia abrir uma mídia de visualização única inclui quem não confirmou, pelo
  mesmo motivo. Mover alguém responde "não foi possível mover", sem dizer por quê.
- A denúncia de mensagem de canal 18+ chega ao administrador que não confirmou sem o conteúdo.
- Partida do Salinhas em Jogo não usa canal 18+ (quem vem de outro servidor entra como visitante).

## Consequências

- O limite vale para um processo só, como todo o estado das chamadas.
- Quem cai e volta pode deixar a sala acima do limite ("6/5").
- A recusa de mover alguém para um canal 18+ aberto a todos ainda deixa supor que falta a
  confirmação (não que a pessoa é menor).
- Apagado o canal 18+, as denúncias dele perdem a marca e voltam a mostrar a evidência a qualquer
  administrador do servidor.
- O time que cuida da fila da Salinha vê a evidência sem confirmar a idade.
- Quem administra um canal 18+ também precisa confirmar para ler e moderar o que está nele.

### Limite legal: isto é declaração, não verificação de idade

O servidor não sabe a idade de ninguém. Quem não cadastrou data de nascimento e mentir entra.

O ECA Digital (Lei 15.211/2025, em vigor desde 17/03/2026) trata disso no art. 9º: quem
disponibiliza conteúdo impróprio, inadequado ou proibido para menores de 18 anos deve impedir
o acesso deles com verificação de idade confiável, **vedada a autodeclaração** (§ 1º). O § 2º
inclui material pornográfico entre os impróprios. As sanções (art. 35) vão de advertência a
multa de até R$ 50 milhões por infração, suspensão e proibição da atividade.

Portanto **este aviso não atende ao art. 9º** se um canal 18+ tiver esse tipo de conteúdo. Ele
reduz a exposição acidental e respeita a data que a pessoa cadastrou, e só. A entrega segue
por decisão do dono. Ficam em aberto, para ele decidir com orientação jurídica:

- proibir conteúdo pornográfico nos termos de uso, mesmo em canal 18+; ou
- adotar verificação confiável. A troca caberia em `internal/agegate`: o resto do sistema só
  pergunta a partir de quando a pessoa pode entrar.

## Fontes

- [Lei 15.211/2025, arts. 9º, 10 e 35](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15211.htm)
- [ANPD: guia de mecanismos de aferição de idade](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-mecanismos-de-afericao-de-idade.pdf/@@display-file/file)
- [Discord: Age-Restricted Content](https://discord.com/safety/360043653552-age-restricted-content-on-discord)
