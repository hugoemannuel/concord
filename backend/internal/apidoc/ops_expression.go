package apidoc

import (
	"net/http"

	"gin-quickstart/backend/internal/emoji"
	"gin-quickstart/backend/internal/expression"
	"gin-quickstart/backend/internal/sticker"
)

var (
	emojiName   = text("name", "De 2 a 32 letras sem acento, números ou _.").with("pattern", "^[A-Za-z0-9_]{2,32}$").must()
	stickerName = text("name", "").max(sticker.MaxNameRunes).must()
)

const manageExpression = "Quem enviou pode; de outra pessoa, pede Gerenciar mesa de áudio (MANAGE_EXPRESSIONS)."

var expressionOps = map[string]op{
	"GET /api/emojis": {answer: []emoji.ServerEmojis{},
		note: "Numa mensagem, escreva <:nome:id>; numa reação, <:id>. A imagem abre em /api/emojis/{id}/file?token={token de /api/media/token}."},
	"POST /api/servers/:id/emojis": {file: []field{file("file", "PNG, JPEG, WebP, AVIF ou GIF, até 256 KB.").must(), emojiName}, answer: emoji.Emoji{}, status: http.StatusCreated,
		note: "Pede Adicionar emojis. O nome não pode repetir no servidor. Até 250 por servidor."},
	"PATCH /api/servers/:id/emojis/:emojiId":  {body: []field{emojiName}, answer: emoji.Emoji{}, note: manageExpression},
	"DELETE /api/servers/:id/emojis/:emojiId": {fields: doneAnswer, note: manageExpression},

	"GET /api/stickers":             {answer: []sticker.ServerStickers{}, note: "A imagem abre em /api/stickers/{id}/file?token={token de /api/media/token}."},
	"GET /api/servers/:id/stickers": {answer: []sticker.Sticker{}},
	"POST /api/servers/:id/stickers": {file: []field{file("file", "PNG, JPG, WebP ou GIF, até 1 MB.").must(), stickerName}, answer: sticker.Sticker{}, status: http.StatusCreated,
		note: "Pede Adicionar figurinhas. Até 60 por servidor."},
	"PATCH /api/servers/:id/stickers/:stickerId":  {body: []field{stickerName}, answer: sticker.Sticker{}, note: manageExpression},
	"DELETE /api/servers/:id/stickers/:stickerId": {fields: doneAnswer, note: manageExpression},

	"POST /api/expressions/resolve": {body: []field{texts("emoji_ids", "").max(expression.MaxResolve), texts("sticker_ids", "").max(expression.MaxResolve)}, answer: expression.ResolvedSet{},
		note: "Diz o nome e o servidor de cada um. O que você não pode ver não aparece na resposta."},
}
