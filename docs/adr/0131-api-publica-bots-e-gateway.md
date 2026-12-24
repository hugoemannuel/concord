# 0131. Abrir a API por uma tabela que nega por padrão e levar os eventos aos bots por um barramento em memória

- Status: aceito
- Data: 2026-12-23
- Relacionado: [0036](0036-registro-de-auditoria.md), [0039](0039-revogacao-de-sessao.md),
  [0046](0046-ticket-do-websocket.md), [0054](0054-emojis-de-outros-servidores.md), [0132](0132-mensagens-ricas-e-webhooks.md)

## Contexto

O dono quer bots de qualquer pessoa, tokens pessoais e IAs ligadas à conta (OAuth/MCP), tudo na API que já existe
(mais de 500 rotas, escritas para o app, com a sessão da pessoa). Forças:

- uma rota nova do app não pode, por esquecimento, ficar aberta a código de fora;
- as permissões, os limites e as validações têm de ser os mesmos do app, num lugar só;
- o bot recebe eventos só do que veria no app, e ler conversa é um passo a mais, que quem administra o servidor aceita;
- quem publica (mandar mensagem, entrar no servidor) não pode esperar um bot lento;
- uma VPS pequena, um processo só, sem serviço novo nem dependência nova;
- os 32 bits de permissão acabaram (ADR 0054).

## Opções consideradas

**Quem pode chamar o quê**

1. API separada para bots (`/api/v1/bot/...`): superfície limpa, mas duplica centenas de handlers e as regras deles.
2. Marcar cada rota no registro dela (um middleware a mais): a decisão fica espalhada, e esquecer é abrir.
3. **Uma tabela declarativa (`internal/apiaccess`), negando o que não está nela (escolhida).** Método, caminho do
   roteador, quem usa, escopo e resumo. Um teste percorre o roteador de verdade e reprova rota proibida na tabela ou
   linha que não existe. A documentação sai da mesma tabela.

**Eventos para os bots**

1. Fila no banco (outbox): não perde evento, mas põe escrita em cada mensagem e uma varredura constante na VPS.
2. Bot como mais um cliente do WebSocket do app: reaproveita o hub, mas expõe o formato interno, que muda, e a regra de
   leitura teria de entrar em cada evento do hub.
3. **Barramento em memória atrás do hub, com formato próprio (escolhida).** `botevent.Publisher` embute o hub: cada
   serviço publica como antes, o app recebe primeiro e um trabalho entra na fila do barramento sem esperar.

**Ler mensagens**

1. Só um interruptor do dono do bot (o "intent" de conteúdo do Discord): ligar depois mudaria o que servidores já
   aceitaram, sem ninguém saber.
2. **Interruptor do bot e aceite por instalação (escolhida).** O bot lê onde os dois são verdade.

## Decisão

- **Credenciais** (`internal/apicredential`): prefixo por tipo (`sb_`, `sp_`, `so_`), 32 bytes aleatórios, só o SHA-256 no
  banco. Cache de 1 minuto com `Forget`; o último uso é gravado junto da leitura do banco. O token pessoal e o de OAuth
  guardam a versão da sessão (ADR 0039): encerrar as sessões ou trocar a senha os derruba na mesma transação. O do bot
  depende da conta do bot e da do dono.
- **Porta** (`internal/apiaccess`): dentro do `AuthMiddleware`, antes da sessão. O MCP entra por dentro com a credencial no
  contexto do pedido, sob uma chave privada do pacote, e passa pela mesma tabela.
- **Bot** (`internal/botapp`): um usuário (`is_bot`, `bot_kind = 'app'`) mais a linha em `bots`. Na instalação, membro, cargo
  próprio (`roles.bot_id`) e aceite nascem na mesma transação. As permissões não passam das de quem instala. O cargo é um
  cargo comum na hierarquia: assim nenhum bit novo é preciso, e quem administra mexe nele onde já sabe.
- **Quem recebe o quê** fica em `botevent/router.go` e `message_router.go`; se o bot lê, em `botapp.Access`, que a API
  também consulta. Na dúvida (erro no banco), não entrega.
- **Entrega**: uma fila para achar os bots, uma por assinante e uma por conexão. Cheia, perde e conta; no gateway o `seq`
  avança mesmo assim, e o bot vê o furo.
- **Gateway** (`internal/botgateway`): ticket de uso único (como o ADR 0046), 2 conexões, ping a cada 30 s, códigos 4001 a 4004
  e 1012 no reinício. Só entrega: mandar é pela API, onde estão as regras.

## Consequências

- Boas: rota nova nasce fechada; permissão, castigo e auditoria valem para bot sem código próprio; o motor sem código e as
  chamadas HTTP só se inscrevem no barramento.
- Ruins: evento perdido não volta (não há "retomar sessão"); o bot relê pela API. Vale para um processo só: com dois, o
  barramento precisaria de um canal entre eles.
- Desligar todos os aparelhos também desliga as IAs. É de propósito: quem retoma uma conta invadida espera isso.
- O bot não recebe de volta a mensagem que mandou, nem o aviso de mensagem apagada num servidor onde não lê.
- Mensagem passageira (temporária de canal, visualização única) não chega a bot por caminho nenhum: evento, lista, citação,
  fixada, busca ou encaminhada. Caminho novo que mostre mensagem precisa passar por `message/bot_caller.go`.
- `users.bot_kind` nulo continua sendo "bot do sistema": `bot.IsBot` vale só para o Maestro e o Salinha Bot.

## Fontes

- [Discord: Gateway](https://docs.discord.com/developers/events/gateway) (ciclo de vida da conexão, batimento e retomada).
- [Discord: Gateway Events](https://docs.discord.com/developers/events/gateway-events).
- [GitHub: Behind GitHub's new authentication token formats](https://github.blog/engineering/behind-githubs-new-authentication-token-formats/)
  (prefixo por tipo, para reconhecer e achar token vazado).
