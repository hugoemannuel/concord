# 0124. Pacote de figurinhas do app na mesma tabela das de servidor, aberto só na temporada

- Status: aceito
- Data: 2026-12-23
- Relacionado: [0054](0054-emojis-de-outros-servidores.md) (regra de envio e origem)

## Contexto

O dono pediu um pacote de figurinhas de Natal para todo mundo, só durante a temporada do tema. Até aqui toda
figurinha é de um servidor: `server_id` obrigatório, regra de "itens de fora" no envio e arquivo em `uploads/`. Forças:

- os apps já instalados (desktop, web e Android) precisam mostrar a figurinha recebida sem atualizar;
- a mensagem antiga não pode perder a figurinha quando a temporada acaba;
- tem de funcionar num deploy novo e no servidor próprio de terceiros, sem passo manual;
- a janela de datas já existe no servidor (`internal/natal/season.go`) e não deve ser copiada.

## Opções consideradas

1. **Mesma tabela, com `pack` no lugar de `server_id` (escolhida).** `messages.sticker_id`, a rota do arquivo, os
   fixados, os favoritos e o encaminhamento continuam iguais. Custa rever quem supõe que há servidor. É o modelo do
   Discord: o mesmo objeto de figurinha tem `pack_id` (oficial) ou `guild_id` (do servidor).
2. **Tabela e coluna próprias (`messages.pack_sticker_id`).** Não mexe nas consultas de hoje, mas o app instalado não
   conhece o campo e mostraria uma mensagem vazia.
3. **Um servidor "oficial" escondido, dono das figurinhas.** Nenhuma migration, mas ele apareceria em contagens,
   exclusão de conta, nível e moderação, e a regra de envio ainda pediria ser membro.

Para as linhas: na migration ou **no boot, a partir do catálogo em Go (escolhida)**, onde nome, id e arquivo ficam num
lugar só. Para os arquivos: copiar para `uploads/` ou **embutir no binário (escolhida)**: 250 KB, sem nada a copiar.

## Decisão

- Migration 000284: `server_stickers.pack`, com um CHECK de que a figurinha é do servidor (com quem enviou) ou do
  pacote (sem os dois). O gatilho de nível do servidor não dá XP a linha sem servidor.
- `internal/stickerpack`: catálogo com ids fixos, arquivos embutidos, `Seed` no boot (idempotente; acerta nome e
  tamanho) e `GET /stickers/packs`, que só devolve pacote na temporada. A temporada entra por função
  (`natal.InSeason`), então outro pacote só precisa da sua.
- A lista é uma rota nova, e não um grupo a mais em `GET /stickers`: aquela resposta é uma lista de servidores, e o app
  instalado não saberia o que fazer com um grupo sem servidor. Num servidor antigo a rota dá 404 e o app segue sem pacote.
- Envio (`expression.Guard`): figurinha de pacote não pede ser membro nem "Usar emojis e figurinhas de outros
  servidores". Só confere a temporada, no relógio do servidor; fora dela, recusa. Encaminhar uma mensagem antiga
  continua levando a figurinha, porque o encaminhamento não passa pela regra (ADR 0062).
- Arquivo: `GET /stickers/:id/file` olha primeiro no pacote e serve do binário, dentro ou fora da temporada, com o media
  token de sempre.
- Origem (`POST /expressions/resolve`): `server_name: "Salinha"` e `official: true`. O app antigo mostra "de Salinha";
  o novo, "da Salinha" com a marca.
- Editar e apagar não alcançam o pacote: `sticker.Repository.FindByID` só acha figurinha de servidor.
- Todas paradas: o `Image` do React Native no Android não anima webp sem um módulo que o APK não traz.

## Consequências

- Boas: nada muda para quem recebe; um pacote novo é uma pasta de webp, uma lista no catálogo e a função de temporada.
- Ruins: tirar uma figurinha do catálogo não apaga a linha, e o arquivo dela sumiria das mensagens antigas. Figurinha
  publicada não sai do catálogo.
- Quem já tem o app instalado vê a figurinha nas mensagens, mas só acha a seção "Natal" no seletor depois de atualizar.
- Visitante de call não tem o seletor nem as rotas de mensagem, como já era.

## Fontes

- [Discord: Sticker Resource](https://docs.discord.com/developers/resources/sticker) (`pack_id` ou `guild_id` no mesmo
  objeto, tipo STANDARD e `GET /sticker-packs`).
