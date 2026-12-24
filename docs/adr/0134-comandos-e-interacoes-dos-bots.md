# 0134. Interações de bot em memória, com um token por interação e a resposta igual nos três caminhos de entrega

- Status: aceito
- Data: 2026-12-24
- Relacionado: [0131](0131-api-publica-bots-e-gateway.md) (API, bots e gateway), [0132](0132-mensagens-ricas-e-webhooks.md) (mensagens ricas)

## Contexto

A pessoa usa um comando, um botão, uma lista ou um modal; o bot responde. Forças:

- o bot pode ser sem código (roda aqui), ter um endereço HTTP ou estar no gateway, e o app não deve saber qual;
- quem usa espera: ou há resposta em poucos segundos, ou um aviso claro;
- a resposta pode ser só para uma pessoa (efêmera) e não pode ficar gravada;
- o que chega do app não é confiável: opções, `custom_id` e ids de outro servidor;
- o endereço HTTP é escolhido por quem faz o bot, então chamá-lo é risco de SSRF;
- uma VPS pequena, um processo só, sem dependência nova.

## Opções consideradas

**Onde fica a interação em aberto**

1. Tabela no banco, com varredura de prazos. Sobrevive ao reinício, mas põe escritas e um varredor em algo que vive 3
   segundos (15 minutos no máximo), e a efêmera teria de ser gravada.
2. Token assinado que carrega tudo (JWT). Sem estado, mas não impede responder duas vezes nem tem prazo a vencer.
3. **Memória, com teto de quantidade e de bytes (escolhida).** O reinício derruba o que está aberto, e o app é avisado.

**Quem pode responder**

1. Exigir também o token do bot. O bot só de HTTP teria de guardar mais um segredo.
2. **Um token por interação, de 32 bytes, que só o bot dela recebe (escolhida; é o do Discord).** Vale 15 minutos e cai
   junto com o token do bot. O log de acesso não o grava.

**Entrega por HTTP**

1. HMAC com segredo compartilhado (GitHub, Stripe). Simples, mas o segredo precisa ir para o bot e pode vazar dele.
2. **Ed25519 com os cabeçalhos do Discord (escolhida).** O bot só guarda a chave pública, e as bibliotecas de verificação
   que já existem servem.

## Decisão

- `internal/botcommand` guarda a lista de comandos (uma linha por bot e origem: API e regras sem código) e diz o que cada
  pessoa vê em cada sala. `internal/interaction` é uma máquina de estados pequena: à espera, adiada, respondida, encerrada.
- Entrega, nesta ordem: `Engine` (motor sem código), endereço HTTP e gateway. A resposta é o mesmo `Callback` nos três.
- **Toda interação termina com um evento no app**: resposta, troca, modal ou `failed` com o motivo.
- Comando pede ver a sala e poder escrever nela. Botão, lista e modal pedem só ver: o botão de cargo ou de "aceito" costuma
  ficar num canal em que ninguém escreve. Quem ainda não aceitou as regras do servidor (ADR 0119) não usa nenhum dos dois. O bot precisa vê-la; a resposta pública passa pelas permissões dele, e
  a efêmera só pede que ele ainda esteja lá. Botão e escolhas são conferidos contra a mensagem de verdade.
- O endereço HTTP é conferido ao salvar: responde ao `ping` e **recusa uma assinatura errada**. As chamadas usam o
  `SafeClient`, só https, sem redirecionamento, 3 s e até 1 MB. Falhou 20 vezes seguidas, por pelo menos 10 minutos: desliga, e o
  motivo aparece na ficha. Sem o tempo, uma pessoa repetindo um comando que quebra o bot o desligaria para todos. A conta fica em memória; salvar o endereço de novo religa.
- Mensagens públicas: 20 a cada 10 s por bot e sala, somando as interações de todos. Efêmeras: 32 MB no total e 4 MB por
  bot.
- A resposta de um botão cita a mensagem dele em vez de mostrar "usou /comando".

## Consequências

- Boas: nenhuma escrita no banco por interação além da mensagem pública; efêmera nunca é gravada; um bot muda de gateway
  para HTTP sem mudar as respostas.
- Ruins: com dois processos, a resposta teria de chegar ao que abriu a interação. Botão de efêmera para de funcionar 15
  minutos depois do último uso ou no reinício.
- As permissões do bot são conferidas na hora de cada resposta, então tirá-lo do servidor vale na hora.

## Fontes

- [Discord: Receiving and Responding to Interactions](https://docs.discord.com/developers/interactions/receiving-and-responding)
  (3 segundos, 15 minutos, `@original`, 202 sem corpo).
- [Discord: Interactions Overview](https://docs.discord.com/developers/interactions/overview) (assinatura, PING e o teste
  com assinatura inválida).
- [Discord: Application Commands](https://docs.discord.com/developers/interactions/application-commands) (nomes, opções e limites).
