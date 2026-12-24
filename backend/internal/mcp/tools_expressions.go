package mcp

import (
	"context"
	"errors"
)

const (
	serverEmojis   = aServer + "/emojis"
	serverStickers = aServer + "/stickers"
)

var expressionTools = []tool{
	{name: "listar_emojis", title: "Listar emojis e figurinhas", desc: "Lista os emojis e as figurinhas dos servidores da pessoa. No texto, o emoji é <:nome:id>; na reação, <:id>.", params: []param{id("server_id", "Só deste servidor.")},
		routes: []string{"GET /api/emojis", "GET /api/stickers", "GET " + serverStickers}, run: listExpressions},
	{name: "criar_emoji", title: "Criar emoji ou figurinha", desc: "Manda um emoji (até 256 KB) ou uma figurinha (até 1 MB, png, webp ou gif) para o servidor.", effect: writes,
		params: []param{serverID, oneOf("kind", "Padrão emoji.", "emoji", "sticker"), text("name", "Emoji: 2 a 32 letras sem acento, números ou _.").max(32).must(), imageParam("image_url", "").must()},
		routes: []string{"POST " + serverEmojis, "POST " + serverStickers}, run: createExpression, shape: one(keep("id", "name"))},
	{name: "renomear_emoji", title: "Renomear emoji ou figurinha", desc: "Muda o nome de um emoji ou figurinha.", effect: writes, params: []param{serverID, id("emoji_id", ""), id("sticker_id", ""), text("name", "").max(32).must()},
		routes: []string{"PATCH " + serverEmojis + "/{emoji_id}", "PATCH " + serverStickers + "/{sticker_id}"}, shape: one(keep("id", "name"))},
	{name: "apagar_emoji", title: "Apagar emoji ou figurinha", desc: "Apaga um emoji ou figurinha do servidor. Não tem volta.", effect: destroys, params: []param{serverID, id("emoji_id", ""), id("sticker_id", "")},
		routes: []string{"DELETE " + serverEmojis + "/{emoji_id}", "DELETE " + serverStickers + "/{sticker_id}"}, shape: done},
}

func listExpressions(ctx context.Context, c *caller, a args) (any, error) {
	emojis, err := c.list(ctx, "/api/emojis", nil, nil)
	if err != nil {
		return nil, err
	}
	out := map[string]any{"emojis": perServer(emojis, "emojis", a.str("server_id"))}
	if a.has("server_id") {
		stickers, err := c.list(ctx, serverStickers, a, nil)
		out["stickers"] = each(keep("id", "name"))(stickers)
		return out, err
	}
	stickers, err := c.list(ctx, "/api/stickers", nil, nil)
	out["stickers"] = perServer(stickers, "stickers", "")
	return out, err
}

func perServer(groups []any, field, only string) []any {
	var out []any
	for _, v := range groups {
		group := obj(v)
		if only != "" && str(group, "server_id") != only {
			continue
		}
		out = append(out, map[string]any{"server_id": group["server_id"], "server_name": group["server_name"], field: each(keep("id", "name"))(group[field])})
	}
	return out
}

func createExpression(ctx context.Context, c *caller, a args) (any, error) {
	route := serverEmojis
	if a.str("kind") == "sticker" {
		route = serverStickers
	}
	return c.sendImage(ctx, a.str("image_url"), func(img image) (any, error) {
		if a.str("kind") == "sticker" && img.contentType == "image/jpeg" {
			return nil, errors.New("figurinha não pode ser jpg; use png, webp ou gif")
		}
		return c.upload(ctx, "POST "+route, a, nil, img, map[string]string{"name": a.str("name")})
	})
}
