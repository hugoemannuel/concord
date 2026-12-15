# 0100. Registro de má conduta com provas, visto só ao analisar um pedido de entrada

- Status: aceito
- Data: 2026-12-14

## Contexto

A proposta da comunidade #788 (aprovada por 8 a 0) pede que banir ou expulsar alguém por má
conduta exija motivo e provas, e que esse histórico apareça para a moderação de outro servidor
quando a pessoa pedir para entrar. Forças em jogo:

- **Privacidade e justiça**: é um dado sensível sobre uma pessoa, escrito por terceiros. Quanto
  mais gente vê, maior o estrago de um registro falso.
- **Compatibilidade**: desktop antigo e Android mandam o banir/expulsar de hoje (JSON, sem
  provas). Isso não pode quebrar.
- **Domínios**: `internal/server` já é grande; o registro é um domínio próprio.
- **VPS pequena**: nada de serviço novo; imagens no disco, como as dos avisos.

## Opções consideradas

1. **Reputação global visível a todos** (nota ou selo no perfil, tipo "já foi banido N vezes").
   Simples de mostrar, mas expõe a pessoa a qualquer um, vira estigma permanente e incentiva
   registro falso para difamar. Descartada.
2. **Lista de banidos compartilhada entre servidores** (como o *Shared Ban Info* da Twitch:
   canais que se aceitam mutuamente veem quem o outro baniu, com o nome do canal). Bom para
   grupos de servidores aliados, mas exige gerenciar parcerias e compartilha todo banimento,
   inclusive os sem prova. Descartada por ora.
3. **Nada automático**: a moderação pergunta em outros servidores. É o que já acontece, e é o
   que a proposta quer mudar.
4. **Registro com prova, mostrado só no contexto de um pedido de entrada pendente** (como as
   *Mod Notes* do Reddit, que ficam na comunidade, mais o "qual canal baniu" da Twitch).

## Decisão

Opção 4, no domínio novo `internal/conduta` e na feature `features/conduta`:

- **Só má conduta gera registro.** Banir e expulsar ganham "Motivo": *Má conduta* (texto
  obrigatório e de 1 a 4 imagens de prova) ou *Outro motivo* (como hoje, sem registro).
  Má conduta vai por rotas novas em multipart (`POST /servers/:id/conduta/bans` e
  `/kicks`), que conferem a permissão antes de ler o corpo, gravam as provas, chamam o
  banir/expulsar de `internal/server` por uma interface pequena e, se deu certo, gravam o
  registro. As rotas antigas (`POST /servers/:id/bans`, `DELETE /servers/:id/members/:userId`)
  não mudam e contam como *Outro motivo*. Só se registra quem é membro do servidor na hora
  (não dá para registrar quem nunca esteve lá, nem repetir o banimento para somar registros).
  Se a gravação falhar depois da moderação, a resposta diz que a pessoa saiu mas o registro
  não foi gravado.
- **Quem vê**: (a) quem tem Gerenciar servidor num servidor em que a pessoa tem pedido de
  entrada **pendente** (a mesma permissão que aprova o pedido), e só enquanto ele está
  pendente; (b) o próprio servidor que registrou (quem pode banir ou expulsar lá). A lista de
  pedidos ganha só a contagem (`conduct_records`); o detalhe é buscado por pedido. As provas
  saem por `GET /servers/:id/conduta/provas/:proofId`, com a mesma checagem, e o app as baixa
  com o token (não há URL pública).
- **Retirar**: o servidor que registrou (quem pode banir ou expulsar lá) retira o registro (some o registro e as imagens).
  Desbanir não retira sozinho; o app pergunta na hora.
- **Ocultar**: o time pode ocultar um registro abusivo (`conduta.Service.Hide`, sem tela e sem
  rota por enquanto, para o painel do time ligar depois). Oculto some para os outros
  servidores; o que registrou continua vendo, com a marca de oculto.
- **Apagamento**: conta apagada leva os registros dela (cascata) e as imagens na hora (a
  exclusão de conta junta os arquivos). Servidor apagado leva os registros que fez; a faxina
  de hora em hora apaga as imagens sem registro.
- Limites: motivo até 512 caracteres, até 4 imagens de 5 MB (PNG, JPG, GIF, WebP; o tipo é
  conferido pelo conteúdo), 20 registros por pessoa na análise, 100 na lista do servidor.

## Consequências

- O registro não entra em rank, perfil público, busca nem notificação.
- **Riscos em aberto** (para a próxima entrega e para o texto de privacidade):
  - a pessoa registrada não é avisada nem vê o conteúdo do registro;
  - registro falso para difamar: a moderação nova vê o servidor que registrou e a data para
    pesar a fonte, mas não há verificação do conteúdo;
  - a prova pode ser print de mensagem de terceiros (que não consentiram em virar prova);
  - não há direito de contestar dentro do app;
  - o time precisa de uma tela para ocultar registro abusivo (o backend já tem a operação).
- Android: banir e expulsar de lá seguem como *Outro motivo*; a lista de pedidos mostra o aviso
  de histórico, sem o detalhe.

## Fontes

- Twitch, *Shared Ban Info* (2022): https://techcrunch.com/2022/07/21/twitch-shared-ban-list-safety-tools
- Twitch, compartilhar lista de banidos: https://www.engadget.com/twitch-shared-ban-lists-creators-163035564.html
- Reddit, *Mod Notes* (API): https://praw.readthedocs.io/en/stable/code_overview/other/reddit_mod_notes.html
- Pedido de entrada em servidor: docs/superpowers/plans/2026-12-13-pedido-entrada-servidor.md
