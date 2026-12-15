# 0096. Mandar comunicado pela DM do Salinha Bot por uma rota só da própria máquina

- Status: aceito
- Data: 2026-12-14

## Contexto

O time precisa avisar todas as contas de algo que a pessoa vai consultar depois (ex.: os
endereços dos servidores de jogos) e que deve chegar por notificação a quem está fora do
app. Os avisos do [ADR 0093](0093-avisos-enviados-a-qualquer-momento.md) são um cartão
dentro do app: não geram push, somem depois de vistos e só existem nas versões novas. O
0093 descartou a DM do bot **para o cartão** (uma mensagem por conta, sem destaque); aqui o
que se quer é justamente a mensagem que fica na conversa.

Hoje o Salinha Bot só escreve de dentro de uma feature (propostas, eventos, votação,
apoio). Mandar um texto avulso exigia gravar direto no banco, o que pula o tempo real, o
push e as regras do serviço de mensagens.

Forças: é raro (algumas vezes por ano); sai em nome do bot oficial para todo mundo, então
um abuso custa caro; não pode exigir versão nova do app; o texto passa por gente antes.

## Opções consideradas

1. **Rota HTTP só da própria máquina** (`POST /internal/comunicados`), no padrão da
   `/internal/alerts/unit-failed` ([ADR 0071](0071-alertas-em-canais-do-servidor-dos-devs.md)),
   reaproveitando o notificador do Salinha Bot. Passa pelo serviço de mensagens: tempo
   real, push e "não lida" saem de graça. Custo: quem envia precisa de SSH na VPS.
2. **Processo avulso** (`concord-server comunicado`, como o `migrate`), o "admin process"
   do twelve-factor. Roda com o mesmo código e o mesmo `.env`, mas é outro processo: grava
   a mensagem e não alcança o Hub do WebSocket do processo no ar, então quem está online
   não vê na hora.
3. **Rota no `/api` para o time tech, com tela no app** (como os avisos). Mais cômodo, mas
   é uma tela a mais em três apps e uma porta de DM em massa aberta à internet, atrás só
   de uma sessão de usuário.
4. **SQL direto no banco.** Sem deploy, mas sem tempo real, sem push e sem as regras do
   serviço (reabrir a conversa fechada, validar o texto).

## Decisão

Opção 1, no domínio novo `internal/comunicado`. O pedido escolhe `all` (toda conta ativa,
sem bots nem visitantes) ou `to` (ids, que passam pelo mesmo filtro), nunca os dois; o
serviço manda um por um pelo Salinha Bot, segue depois de uma falha e devolve quem faltou.

O envio não depende da conexão de quem chamou, então é um por vez (o segundo pedido
recebe 409, em vez de duplicar). Quando o backend começa a desligar, o envio para antes
da próxima conta e devolve o resto em `failed`, dentro da espera que o desligamento já dá
aos pedidos abertos.

Duas travas, como recomendam os guias de API de administração (escutar só em localhost
**e** pedir um token): a do pedido local, extraída para `platform/localonly`, e o
`COMUNICADO_TOKEN`, comparado em tempo constante. Sem o token no `.env` a rota nem é
registrada. O token existe porque o loopback sozinho não prova que o pedido é de dentro:
com o túnel do playit, o pedido de fora chega por 127.0.0.1 sem cabeçalho de proxy
(`platform/clientip`).

## Consequências

- Dá para mandar um recado com push sem publicar versão. O cartão em destaque continua
  nos avisos (ADR 0093); os dois podem ir juntos.
- É uma mensagem por conta no banco e uma rajada de push: serve para uso raro. Com muito
  mais contas vai pedir fila e ritmo.
- Não há trava contra mandar duas vezes em seguida: repetir com `all` duplica. A resposta
  traz `failed` para repetir só com quem faltou.
- Se o processo morrer sem aviso no meio do envio, quem recebeu só se descobre pelo banco
  (docs/HOSPEDAGEM.md). Para o uso raro de hoje não vale uma tabela de envios.
- Quem hospeda a própria Salinha não ganha a rota sem definir o token.
- Uma tela para o time (opção 3) pode vir depois, por cima do mesmo serviço.

## Fontes

- [The Twelve-Factor App, XII. Admin processes](https://12factor.net/admin-processes)
- [Open Policy Agent, Security](https://www.openpolicyagent.org/docs/security) (API de
  administração em localhost e token de portador)
- [Restate, Security](https://docs.restate.dev/server/security) (porta de administração
  só em localhost, alcançada por SSH)
- ADR 0071 e ADR 0093 deste repo.
