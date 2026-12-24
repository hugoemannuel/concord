# 0132. Mensagem rica no formato do Discord, com reserva gravada no texto, e webhook como usuário escondido

- Status: aceito
- Data: 2026-12-24
- Relacionado: [0060](0060-x-net-html-na-previa-de-links.md) (cliente contra SSRF), [0065](0065-mencao-de-cargo-pelo-nome.md), [0062](0062-encaminhar-mensagens.md)

## Contexto

Bots e webhooks precisam mandar cartões, botões e nome próprio. Forças:

- apps já instalados (desktop, web e Android) não desenham embeds e não podem mostrar mensagem vazia;
- a notificação, a busca, a resposta, a prévia da DM, a denúncia e as fixadas leem `messages.content`;
- quem escreve um bot é, muitas vezes, uma IA: o erro precisa dizer o que corrigir;
- imagem de fora carregada pelo app entrega o IP de quem lê; o servidor baixar tudo vira risco de SSRF e de disco cheio;
- webhook escreve sem login, com um segredo no endereço;
- `messages.author_id` é obrigatório e aponta para `users`; VPS pequena.

## Opções consideradas

**Onde fica a reserva para o app antigo**

1. **Gravada em `content`, com `content_is_fallback` (escolhida).** Uma conta na escrita, e tudo que já lê `content`
   (inclusive o índice da busca) funciona sem mudar.
2. Calculada na leitura. O banco guarda só o que o autor mandou, mas cada consulta que lê `content` precisaria saber de
   embeds, e a busca não acharia o texto.
3. Sem reserva. É o que o Discord faz; aqui deixaria mensagem vazia nos apps instalados.

**Autor do webhook**

1. **Um usuário escondido por webhook, com o mesmo id (escolhida).** O autor, a foto, o nome e as consultas continuam
   iguais, e apagar o webhook não apaga as mensagens. Custa tirar esse usuário das buscas de pessoas.
2. `author_id` nulo e colunas de autor. Mais limpo no modelo (é o do Discord), mas todo `JOIN users` e todo app antigo
   supõem que há autor.
3. Um usuário só para todos os webhooks. Moderação, limite e nome ficariam misturados.

**Imagens de fora**

1. **Baixar uma vez e servir a cópia por id (escolhida)**, como já se faz com enquete e prévia de link.
2. Proxy assinado que busca na hora (Camo, `images-ext` do Discord). Não ocupa disco, mas cada leitura vira tráfego de
   saída na VPS e o site de fora sabe quando a mensagem foi aberta.
3. Deixar o app carregar. Vaza o IP.

**Validação**: struct com `encoding/json` para no primeiro erro e não diz o índice da lista; JSON Schema pede
dependência. Escolhido um leitor pequeno (`richmessage/reader.go`) que anda no JSON com o caminho e junta todos os erros.

## Decisão

- `internal/richmessage` (formato e validação, sem banco) e `internal/externalimage` (cópias) são pacotes próprios;
  `message.RichSender` é a única porta para publicar em nome de um bot sem HTTP.
- Colunas novas em `messages`, todas opcionais. O nome e a foto pedidos na mensagem saem no lugar dos do autor já na
  consulta, então o app antigo mostra certo.
- Embed não menciona ninguém: a reserva leva um espaço invisível depois do `@`, porque o app antigo procura `@nick` no
  texto. `allowed_mentions` sem `users` grava `suppress_mentions`.
- Cópia de imagem: 5 MB cada, 2 GB no total (`EXTERNAL_IMAGES_MAX_MB`) e 10% disso por dono (o servidor ou, na DM, o
  bot), 60 downloads por minuto por dono, 6 ao mesmo tempo, 5 s por mensagem. Cada dono tem as suas cópias: um servidor
  não apaga a imagem do outro nem marca o endereço dele como falho. O mesmo endereço é reusado por 24 h, e o que o site
  recusou não é tentado de novo por 5 min. Falhou: o embed sai sem a imagem. A faxina apaga o que nenhuma mensagem usa,
  traz cada dono para a cota e, acima do teto, começa por quem mais ocupa.
- Webhook: o token fica em texto no banco porque o endereço completo aparece para quem gerencia (como no Discord). Só dá
  para mandar mensagem num canal com ele. A comparação é em tempo constante, a resposta é a mesma para id e token
  errados, e o log do servidor grava `REDACTED`.
- `@all` e cargo no webhook valem pela permissão de quem o criou, conferida a cada mensagem: quem perdeu o cargo não
  continua avisando todo mundo por um webhook antigo. O outro lado: quem gerencia o servidor vê o endereço dos webhooks
  dos colegas e, por um criado por quem pode, avisa todo mundo. É assim também no Discord.
- Mensagem de webhook não passa pelo modo lento (tem limite próprio) nem é lida como comando; a de bot também não vira
  comando.

## Consequências

- Boas: app antigo, busca, push e denúncia funcionam sem saber de embeds; o corpo pronto para o Discord serve aqui.
- Ruins: a busca só acha o título e a descrição do primeiro embed (e só quando não há texto); quem usa um app antigo e
  recebe texto do bot com `@nick` ainda ouve o aviso, mesmo com `allowed_mentions` vazio.
- A linha do usuário do webhook apagado fica enquanto houver mensagem dele; uma faxina a remove depois.

## Fontes

- [Discord: Message (embeds, limites, allowed mentions)](https://docs.discord.com/developers/resources/message)
- [Discord: Webhook](https://docs.discord.com/developers/resources/webhook)
- [Camo, o proxy de imagens do GitHub](https://github.com/atmos/camo)
- [OWASP: Server Side Request Forgery Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)
- [GitHub: Webhook events and payloads](https://docs.github.com/en/webhooks/webhook-events-and-payloads)
