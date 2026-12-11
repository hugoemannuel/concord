# 0093. Avisos enviados pelo time a qualquer momento, com o conteúdo no servidor

- Status: aceito
- Data: 2026-12-11

## Contexto

Os anúncios do [ADR 0092](0092-anuncios-unicos-no-aparelho.md) são componentes
dentro do app: cada um novo exige publicar versão, e só aparece para quem atualizar.
O time quer mandar um cartão na hora (manutenção, fim de campanha, novidade), sem
deploy, para quem está online e para quem abrir o app depois.

## Opções consideradas

1. **Conteúdo no servidor, molde fixo no app** (título, texto, imagem, botão). O app
   desenha sempre o mesmo cartão; o servidor guarda e avisa pelo WebSocket. Custo: o
   visual não varia como nos anúncios feitos à mão.
2. **Arquivo JSON estático** publicado na VPS e lido pelo app. Sem tabela, mas precisa de
   acesso à máquina para enviar, não chega na hora e não tem histórico nem permissão.
3. **Serviço de fora** (Firebase In-App Messaging, OneSignal). Painel pronto e segmentação,
   mas manda dados dos usuários para terceiros, é dependência nova e não cobre o Electron.
4. **Mensagem do Salinha Bot na DM de cada um.** Já existe, mas vira uma mensagem por conta
   no banco e não tem o destaque do cartão.

## Decisão

Opção 1, no domínio `internal/aviso` e na feature `announcements` que já existe:

- Tabela `avisos`. `GET /api/avisos` devolve os que estão no ar e se a pessoa pode enviar;
  `POST` envia, `DELETE /:id` encerra e `GET /historico` lista os últimos. Escrever é só do
  time tech (`TECH_TEAM_USER_IDS`), conferido no servidor.
- Enviar e encerrar mandam `aviso:update` a todos **com a lista inteira**: ninguém precisa
  buscar de novo ao mesmo tempo. Quem estava fora busca ao conectar.
- Todo aviso tem validade (1 a 30 dias), para um esquecido não ficar para sempre. Não se
  edita um aviso enviado: encerra e manda outro.
- A imagem vai no mesmo pedido do aviso (multipart com o JSON em `data`): não sobra upload
  sem dono, então não precisa de limpeza.
- O botão leva a uma tela conhecida (`app:<tela>`) ou a um endereço `https`. O app que não
  conhece a tela esconde o botão.
- O visto continua no aparelho, na mesma lista do ADR 0092, com o id `aviso:<uuid>`.
- O aviso passa na frente dos anúncios do app, mas nunca da atualização obrigatória nem das
  Novidades. Se a pessoa está digitando, espera: o modal leva o foco e o Enter o fecharia.

## Consequências

- Avisar não exige mais versão nova. Anúncio com visual próprio continua no ADR 0092.
- Versões do app anteriores a esta ignoram os avisos.
- Quem usa desktop, web e celular vê o cartão uma vez em cada.
- Para abrir uma tela nova pelo botão: acrescentar em `screens` (`internal/aviso/model.go`) e
  nas `SCREENS` do desktop e do celular.
