package mcp

import (
	"context"
	"errors"
	"slices"

	"gin-quickstart/backend/internal/namestyle"
	"gin-quickstart/backend/internal/profiletheme"
)

const (
	myProfile     = "/api/users/me/profile"
	serverProfile = "/api/servers/{server_id}/my-profile"
)

// Aparência do nome e do cartão, do jeito que a API guarda.
var (
	nameStyle = object("name_style", "Estilo do nome (vai inteiro).",
		oneOf("font", "", enumOf(namestyle.Fonts)...).must(),
		oneOf("effect", "gradient, flow e shadow3d levam 2 cores; neon, toon, pop e glow, 1; rainbow, fire e chrome, nenhuma.", enumOf(namestyle.Effects)...).must(),
		texts("colors", "#rrggbb.").max(2))
	profileTheme = object("profile_theme", "Tema do cartão (vai inteiro; campo que faltar volta ao padrão).",
		oneOf("border", "solid e neon levam 1 cor; gradient, 2.", enumOf(profiletheme.Borders)...).must(), texts("border_colors", "#rrggbb.").max(2),
		oneOf("background", "solid leva 1 cor; gradient, 2.", enumOf(profiletheme.Backgrounds)...).must(), texts("background_colors", "#rrggbb.").max(2),
		oneOf("effect", "", enumOf(profiletheme.Effects)...).must(),
		text("effect_color", "#rrggbb."), integer("effect_density", "").min(1).max(100), integer("effect_speed", "").min(1).max(100),
		oneOf("border_animation", "", enumOf(profiletheme.BorderAnimations)...), integer("border_width", "").min(1).max(6), integer("background_angle", "").min(1).max(360),
		oneOf("texture", "", enumOf(profiletheme.Textures)...), integer("effect_size", "").min(1).max(100),
		oneOf("effect_direction", "", enumOf(profiletheme.EffectDirections)...), integer("effect_opacity", "").min(1).max(100),
		oneOf("effect_palette", "", enumOf(profiletheme.EffectPalettes)...), text("effect_color2", ""), oneOf("effect_area", "", enumOf(profiletheme.EffectAreas)...), integer("effect_glow", "").min(0).max(100))
	// sameStyle e sameTheme: o mesmo formato, sem repetir as listas.
	sameStyle   = param{name: "name_style", schema: nameStyle.schema.hidden("properties", "required").with("description", "Como em editar_perfil.")}
	sameTheme   = param{name: "profile_theme", schema: profileTheme.schema.hidden("properties", "required").with("description", "Como em editar_perfil.")}
	aboutParams = []param{text("pronouns", "").max(40), text("bio", "Sobre mim.").max(190), text("status_text", "A nota no balão do perfil. A música dela (note_music) só muda no app.").max(128),
		text("banner_color", "#rrggbb; vazio tira."), texts("links", "Endereços http(s).").max(5)}
)

func enumOf(names []string) []any {
	out := make([]any, len(names))
	for i, n := range names {
		out[i] = n
	}
	return out
}

var profileTools = []tool{
	{name: "ver_meu_perfil", title: "Ver o meu perfil", desc: "Mostra a conta da pessoa: id, nome, @, bio, links, estilo e status.", routes: []string{"GET /api/users/me"}, shape: one(shapeProfile)},
	{name: "ver_perfil", title: "Ver o perfil de alguém", desc: "Mostra o perfil de uma pessoa pelo id.", params: []param{id("user_id", "").must()},
		routes: []string{"GET /api/users/{user_id}/profile"}, shape: one(shapeProfile)},
	{name: "ver_insignias", title: "Ver insígnias", desc: "Lista as insígnias de uma pessoa.", params: []param{id("user_id", "").must()}, routes: []string{"GET /api/users/{user_id}/badges"},
		shape: under(keep("name", "description", "tier", "tier_name", "rarity", "value", "next_threshold", "next_tier_name"), "badges")},
	{name: "editar_perfil", title: "Editar o meu perfil", desc: "Muda o perfil da pessoa. Só mexe no que você mandar; texto vazio apaga o campo.", effect: writes,
		params: slices.Concat([]param{text("display_name", "").max(32)}, aboutParams, []param{nameStyle, profileTheme}), routes: []string{"GET /api/users/me", "PUT " + myProfile}, run: editProfile, shape: one(shapeProfile),
		example: `{"bio":"Jogo à noite.","name_style":{"font":"retro","effect":"gradient","colors":["#ff5500","#ffcc00"]}}`},
	{name: "mudar_status", title: "Mudar o status", desc: "Muda o status da pessoa. A nota escrita é status_text, em editar_perfil.", effect: writes,
		params: []param{oneOf("status", "", "online", "idle", "dnd", "invisible").must()}, routes: []string{"PUT /api/users/me/status"}, shape: done},
	{name: "mudar_imagem_do_perfil", title: "Mudar foto, banner ou faixa", desc: "Troca ou tira a foto, o banner ou a faixa (a imagem atrás do nome nas listas). Com server_id, só naquele servidor.", effect: writes,
		params: []param{oneOf("which", "", "avatar", "banner", "nameplate").must(), imageParam("image_url", "png, jpg, gif ou webp."), flag("remove", ""), id("server_id", "")},
		routes: profileImageRoutes(), run: setProfileImage, shape: done},
	{name: "escolher_moldura", title: "Escolher a moldura da foto", desc: "Põe uma moldura na foto (ex.: gato_preto, coroa_real, elo_ouro, sakura_caindo, natal_gorro) ou tira.", effect: writes,
		params: []param{text("preset_id", "Sem ele, tira a moldura.")}, routes: []string{"PUT /api/users/me/decoration", "DELETE /api/users/me/decoration"}, run: setDecoration, shape: done},
	{name: "escolher_faixa", title: "Escolher a faixa", desc: "Escolhe o que aparece atrás do nome nas listas.", effect: writes,
		params: []param{oneOf("mode", "custom usa a imagem mandada em mudar_imagem_do_perfil.", "off", "banner", "custom").must()}, routes: []string{"PUT /api/users/me/nameplate-mode"}, shape: done},
	{name: "ver_perfil_no_servidor", title: "Ver o meu perfil num servidor", desc: "Mostra o que a pessoa trocou no perfil dela só naquele servidor.", params: []param{id("server_id", "").must()}, routes: []string{"GET " + serverProfile}},
	{name: "editar_perfil_no_servidor", title: "Editar o meu perfil num servidor", desc: "Muda o perfil da pessoa só naquele servidor. Só mexe no que você mandar.", effect: writes,
		params: append(slices.Concat([]param{id("server_id", "").must()}, aboutParams, []param{sameStyle, sameTheme}), oneOf("nameplate_mode", "", "off", "banner", "custom"), text("avatar_decoration_id", "Moldura; none tira só aqui."),
			list("reset", "Campos que voltam a ser os do perfil comum.", schema{"type": "string", "enum": enumOf([]string{"pronouns", "bio", "status_text", "banner_color", "links", "name_style", "profile_theme", "nameplate_mode", "avatar_decoration_id"})})),
		routes: []string{"PATCH " + serverProfile}, run: editServerProfile},
	{name: "limpar_perfil_no_servidor", title: "Voltar ao perfil comum num servidor", desc: "Apaga tudo o que a pessoa trocou no perfil dela naquele servidor, inclusive as imagens.", effect: destroys,
		params: []param{id("server_id", "").must()}, routes: []string{"DELETE " + serverProfile}, shape: done},
}

func profileImageRoutes() []string {
	var routes []string
	for _, base := range []string{"/api/users/me/", serverProfile + "/"} {
		for _, which := range []string{"avatar", "banner", "nameplate"} {
			routes = append(routes, "POST "+base+which, "DELETE "+base+which)
		}
	}
	return routes
}

// withLinks: a IA manda uma lista de endereços; a API quer objetos.
func withLinks(body map[string]any, a args) map[string]any {
	if !a.has("links") {
		return body
	}
	links := make([]any, 0, 5)
	for _, link := range a.strs("links") {
		links = append(links, map[string]any{"url": link})
	}
	body["links"] = links
	return body
}

// editProfile relê antes de gravar: a rota troca o perfil inteiro.
func editProfile(ctx context.Context, c *caller, a args) (any, error) {
	if len(a) == 0 {
		return nil, errors.New("nada para mudar: mande pelo menos um campo")
	}
	current, err := c.get(ctx, "/api/users/me", nil, nil)
	if err != nil {
		return nil, err
	}
	body := args(current).only("display_name", "pronouns", "bio", "status_text", "banner_color", "links")
	for name, value := range a {
		body[name] = value
	}
	return c.api(ctx, "PUT "+myProfile, nil, nil, withLinks(body, a))
}

func editServerProfile(ctx context.Context, c *caller, a args) (any, error) {
	body := withLinks(a.without("server_id", "reset"), a)
	for _, field := range a.strs("reset") {
		body[field] = nil
	}
	if len(body) == 0 {
		return nil, errors.New("nada para mudar: mande pelo menos um campo além de server_id")
	}
	return c.api(ctx, "PATCH "+serverProfile, a, nil, body)
}

func setProfileImage(ctx context.Context, c *caller, a args) (any, error) {
	base := "/api/users/me/"
	if a.has("server_id") {
		base = serverProfile + "/"
	}
	steps := newSteps()
	steps.image(ctx, c, a, base+a.str("which"), "image_url", "remove", nil)
	if err := steps.err(); err != nil {
		return nil, err
	}
	return steps.with(nil), nil
}

func setDecoration(ctx context.Context, c *caller, a args) (any, error) {
	if a.str("preset_id") == "" {
		return c.api(ctx, "DELETE /api/users/me/decoration", nil, nil, nil)
	}
	return c.api(ctx, "PUT /api/users/me/decoration", nil, nil, a)
}

var friendTools = []tool{
	{name: "listar_amigos", title: "Listar amigos", desc: "Lista os amigos, os pedidos de amizade ou os bloqueados.",
		params: []param{oneOf("which", "Padrão friends.", "friends", "pending", "blocked"), text("q", "Só quem tem isto no nome."), integer("limit", "Padrão 25.").min(1).max(100), integer("offset", "").min(0).max(100000)},
		routes: []string{"GET /api/friends", "GET /api/friends/pending", "GET /api/friends/blocked"}, run: listFriends},
	{name: "buscar_pessoas", title: "Buscar pessoas", desc: "Acha contas pelo @ (não pelo nome de exibição). Até 20.", params: []param{text("username", "O @ ou parte dele.").must()},
		routes: []string{"GET /api/users/search"}, shape: each(shapeUser)},
	{name: "ver_relacao", title: "Ver relação com alguém", desc: "Diz se é amigo, se há pedido, e mostra amigos e servidores em comum.", params: []param{id("user_id", "").must()},
		routes: []string{"GET /api/users/{user_id}/relationship"}, shape: under(shapeUser, "mutual_friends")},
	{name: "pedir_amizade", title: "Pedir amizade", desc: "Manda um pedido de amizade pelo @.", effect: writes, params: []param{text("username", "O @ exato, sem o @.").must()}, routes: []string{"POST /api/friends/request"}},
	{name: "responder_pedido_de_amizade", title: "Responder pedido de amizade", desc: "Aceita ou recusa um pedido recebido.", effect: writes,
		params: []param{text("username", "O @ de quem pediu, como em listar_amigos.").must(), flag("accept", "").must()},
		routes: []string{"PUT /api/friends/{username}/accept", "PUT /api/friends/{username}/decline"}, run: choose("accept"), shape: done},
	{name: "cancelar_pedido_de_amizade", title: "Cancelar pedido de amizade", desc: "Cancela um pedido que a pessoa mandou.", effect: writes, params: []param{text("username", "").must()},
		routes: []string{"DELETE /api/friends/request/{username}"}, shape: done},
	{name: "desfazer_amizade", title: "Desfazer amizade", desc: "Tira alguém dos amigos.", effect: destroys, params: []param{text("username", "").must()}, routes: []string{"DELETE /api/friends/{username}"}, shape: done},
	{name: "bloquear_pessoa", title: "Bloquear pessoa", desc: "Bloqueia alguém. Desfaz a amizade, e desbloquear não a traz de volta.", effect: destroys, params: []param{id("user_id", "").must()}, routes: []string{"PUT /api/users/{user_id}/block"}, shape: done},
	{name: "desbloquear_pessoa", title: "Desbloquear pessoa", desc: "Tira o bloqueio de alguém.", effect: writes, params: []param{id("user_id", "").must()}, routes: []string{"DELETE /api/users/{user_id}/block"}, shape: done},
}

// choose usa a primeira rota quando o argumento é true, a segunda quando é false.
func choose(field string) func(context.Context, *caller, args) (any, error) {
	return func(ctx context.Context, c *caller, a args) (any, error) {
		route := c.routes[1]
		if a.flag(field) {
			route = c.routes[0]
		}
		return c.api(ctx, route, a, nil, nil)
	}
}

func listFriends(ctx context.Context, c *caller, a args) (any, error) {
	route := "/api/friends"
	if which := a.str("which"); which != "" && which != "friends" {
		route += "/" + which
	}
	all, err := c.list(ctx, route, nil, nil)
	if err != nil {
		return nil, err
	}
	all = slices.DeleteFunc(all, func(v any) bool { return !matches(obj(v), a.str("q")) })
	return page(all, a, shapeUser), nil
}
