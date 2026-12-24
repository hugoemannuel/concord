package mcp

import (
	"context"
	"errors"
	"net/url"
	"strings"
)

var inviteTools = []tool{
	{name: "ver_convites_recebidos", title: "Ver convites recebidos", desc: "Lista os convites de servidor que a pessoa recebeu.", routes: []string{"GET /api/invites"},
		shape: each(keep("id", "server_id", "server_name", "inviter_username", "created_at"))},
	{name: "responder_convite", title: "Responder convite", desc: "Aceita ou recusa um convite recebido.", effect: writes, params: []param{id("invite_id", "").must(), flag("accept", "").must()},
		routes: []string{"POST /api/invites/{invite_id}/accept", "POST /api/invites/{invite_id}/decline"}, run: choose("accept"), shape: done},
	{name: "entrar_no_servidor", title: "Entrar num servidor", desc: "Entra num servidor pelo código, nome ou link do convite.", effect: writes, params: []param{text("invite", "").must()}, routes: []string{"POST /api/invites/join"},
		run: func(ctx context.Context, c *caller, a args) (any, error) {
			return c.api(ctx, "POST /api/invites/join", nil, nil, map[string]any{"code": inviteCode(a.str("invite"))})
		}, shape: one(keep("id", "name")), example: `{"invite":"turma-da-bia"}`},
	{name: "convidar_amigo", title: "Convidar amigo", desc: "Manda um convite do servidor a um amigo.", effect: writes, params: []param{serverID, userID}, routes: []string{"POST " + aServer + "/invite"},
		run: func(ctx context.Context, c *caller, a args) (any, error) {
			return c.api(ctx, "POST "+aServer+"/invite", a, nil, a.only("user_id"))
		}, shape: done},
	{name: "ver_convites_do_servidor", title: "Ver convites do servidor", desc: "Mostra o código permanente, o nome do link, os links com validade e os convites ainda sem resposta.", params: []param{serverID},
		routes: []string{"GET " + aServer + "/invite-code", "GET " + aServer + "/invite-name", "GET " + aServer + "/invite-links", "GET " + aServer + "/invites"}, run: viewInvites},
	{name: "criar_link_de_convite", title: "Criar link de convite", desc: "Cria um link de convite. Sem validade nem limite, ele vale para sempre: prefira pôr os dois.", effect: writes,
		params: []param{serverID, oneOf("expires_in", "Segundos; 0 nunca vence.", 0, 1800, 3600, 21600, 43200, 86400, 604800).must(), oneOf("max_uses", "0 é sem limite.", 0, 1, 5, 10, 25, 50, 100)},
		routes: []string{"POST " + aServer + "/invite-links"}, shape: one(shapeInviteLink), example: `{"server_id":"7f0c0000-0000-4000-8000-000000000001","expires_in":86400,"max_uses":10}`},
	{name: "apagar_link_de_convite", title: "Apagar link de convite", desc: "Apaga um link de convite; ele para na hora.", effect: destroys, params: []param{serverID, id("link_id", "").must()}, routes: []string{"DELETE " + aServer + "/invite-links/{link_id}"}, shape: done},
	{name: "trocar_codigo_de_convite", title: "Trocar código de convite", desc: "Troca o código permanente do servidor. O antigo para de valer e não volta.", effect: destroys, params: []param{serverID}, routes: []string{"POST " + aServer + "/invite-code/reset"}},
	{name: "nome_do_convite", title: "Nome do link de convite", desc: "Escolhe o nome do link (/convite/turma-da-bia) ou tira. Até 5 trocas por dia. Pede Gerenciar servidor.", effect: writes,
		params: []param{serverID, text("name", "3 a 25 letras minúsculas, números e hífen.").max(25), flag("remove", "")},
		routes: []string{"GET " + aServer + "/invite-name/check", "PUT " + aServer + "/invite-name", "DELETE " + aServer + "/invite-name"}, run: nameInvite},
	{name: "ver_pedidos_de_entrada", title: "Ver pedidos de entrada", desc: "Lista quem pediu para entrar no servidor. Pede Gerenciar servidor.", params: []param{serverID}, routes: []string{"GET " + aServer + "/join-requests"},
		shape: each(keep("id", "user_id", "username", "display_name", "created_at", "conduct_records"))},
	{name: "responder_pedido_de_entrada", title: "Responder pedido de entrada", desc: "Aprova ou recusa um pedido de entrada. Recusado, só pede de novo em 24 h.", effect: writes, params: []param{serverID, id("request_id", "").must(), flag("approve", "").must()},
		routes: []string{"POST " + aServer + "/join-requests/{request_id}/approve", "POST " + aServer + "/join-requests/{request_id}/decline"}, run: choose("approve"), shape: done},
}

// inviteCode tira o código de um link inteiro.
func inviteCode(raw string) string {
	raw = strings.TrimSuffix(strings.TrimSpace(raw), "/")
	raw, _, _ = strings.Cut(raw, "?")
	return raw[strings.LastIndex(raw, "/")+1:]
}

func shapeInviteLink(m map[string]any) any {
	return args(m).only("id", "code", "creator_name", "max_uses", "uses", "expires_at")
}

// viewInvites mostra o que a pessoa pode ver; o que ela não pode fica de fora.
func viewInvites(ctx context.Context, c *caller, a args) (any, error) {
	out := map[string]any{}
	var refusal error
	for _, part := range []struct {
		field, route string
		read         func(any) any
	}{
		{"code", "/invite-code", func(v any) any { return obj(v)["code"] }},
		{"name", "/invite-name", func(v any) any { return obj(v)["name"] }},
		{"links", "/invite-links", each(shapeInviteLink)},
		{"pending", "/invites", each(keep("id", "invitee_username", "inviter_username", "created_at"))},
	} {
		value, err := c.api(ctx, "GET "+aServer+part.route, a, nil, nil)
		if err != nil {
			refusal = err
			continue
		}
		out[part.field] = part.read(value)
	}
	if len(out) == 0 {
		return nil, refusal
	}
	return out, nil
}

func nameInvite(ctx context.Context, c *caller, a args) (any, error) {
	if a.flag("remove") {
		return c.api(ctx, "DELETE "+aServer+"/invite-name", a, nil, nil)
	}
	if !a.has("name") {
		return nil, errors.New("mande name, ou remove: true para tirar")
	}
	check, err := c.get(ctx, aServer+"/invite-name/check", a, url.Values{"name": {a.str("name")}})
	if err != nil {
		return nil, err
	}
	if check["available"] != true {
		return nil, errors.New("esse nome não dá (" + str(check, "reason") + "); escolha outro: 3 a 25 letras minúsculas, números e hífen, que ninguém use")
	}
	return c.api(ctx, "PUT "+aServer+"/invite-name", a, nil, a.only("name"))
}
