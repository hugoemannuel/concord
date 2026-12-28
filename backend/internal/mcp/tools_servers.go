package mcp

import (
	"context"
	"errors"
	"maps"
	"net/url"
	"slices"
	"strings"
)

const (
	aServer      = "/api/servers/{server_id}"
	welcome      = aServer + "/boas-vindas/config"
	withForums   = "forum"
	serverFields = "id, nome, dono, canais por categoria e cargos com as permissões"
)

var serverID = id("server_id", "").must()

func forums() url.Values { return url.Values{"include": {withForums}} }

var serverTools = []tool{
	{name: "listar_servidores", title: "Listar servidores", desc: "Lista os servidores da pessoa, com os ids.", routes: []string{"GET /api/servers"}, shape: each(keep("id", "name", "owner_id", "primary_channel_id"))},
	{name: "ver_servidor", title: "Ver servidor", desc: "Mostra um servidor inteiro: " + serverFields + ". Não traz os membros (listar_membros).",
		params: []param{serverID}, routes: []string{"GET " + aServer, "GET " + aServer + "/channels", "GET " + aServer + "/categories"}, run: viewServer},
	{name: "criar_servidor", title: "Criar servidor", desc: "Cria um servidor vazio, com os canais padrão. Para já criar canais e cargos, use montar_servidor.", effect: writes,
		params: []param{text("name", "").max(100).must(), imageParam("icon_url", "")}, routes: []string{"POST /api/servers", "POST " + aServer + "/icon", "DELETE " + aServer + "/icon"}, run: createServer},
	{name: "editar_servidor", title: "Editar servidor", desc: "Muda o nome, o ícone ou o canal principal. Pede Gerenciar servidor.", effect: writes,
		params: []param{serverID, text("name", "").max(100), imageParam("icon_url", ""), flag("remove_icon", ""), id("primary_channel_id", "Canal de texto.")},
		routes: []string{"PUT " + aServer, "POST " + aServer + "/icon", "DELETE " + aServer + "/icon", "PUT " + aServer + "/primary-channel"}, run: editServer},
	{name: "ver_cartao_do_servidor", title: "Ver cartão do servidor", desc: "Mostra o cartão: descrição, traços, jogos, banner, tag, quantos membros e quantos online.", params: []param{serverID},
		routes: []string{"GET " + aServer + "/card"}},
	{name: "editar_cartao_do_servidor", title: "Editar cartão do servidor", desc: "Muda o cartão do servidor. Só mexe no que você mandar; cada campo vai inteiro. Pede Gerenciar servidor.", effect: writes,
		params: []param{serverID, text("description", "").max(300), list("traits", "", objectSchema(text("emoji", ""), text("text", "").max(24).must())).max(5), texts("games", "Nomes de jogos.").max(8), flag("private", "Só membro e convidado vê o cartão."),
			texts("banner_colors", "1 cor, ou 2 a 4 para degradê (#rrggbb).").max(4), integer("banner_angle", "").min(0).max(359), imageParam("banner_image_url", "png, jpg ou webp parado."),
			oneOf("theme", "Cores do servidor.", "branco-vermelho", "carmesim", "oceano", "aurora", "pessego", "grafite"),
			object("tag", "A tag que os membros usam ao lado do nome; name vazio tira.", text("name", "1 a 4 letras ou números.").max(4).must(),
				oneOf("badge", "", "folha", "espada", "coracao", "chama", "gota", "caveira", "lua", "raio", "cristal", "cogumelo", "estrela", "coroa", "escudo", "fantasma", "pata", "planeta", "foguete", "dado", "nota", "controle").must(), text("color", "#rrggbb.").must())},
		routes: []string{"PUT " + aServer + "/profile", "POST " + aServer + "/profile/image"}, run: editCard},
	{name: "ver_auditoria", title: "Ver registro de auditoria", desc: "Mostra quem fez o quê no servidor. Pede Ver registro de auditoria. Página seguinte: before = next_before.",
		params: []param{serverID, id("actor_id", "Só o que esta pessoa fez."), text("action", "Ex.: member.ban, channel.delete, role.update."), integer("before", "").min(0), integer("limit", "Padrão 25.").min(1).max(100)},
		routes: []string{"GET " + aServer + "/audit-log"}, run: func(ctx context.Context, c *caller, a args) (any, error) {
			log, err := c.get(ctx, aServer+"/audit-log", a, toQuery(a.without("server_id").plus("limit", a.number("limit", 25))))
			if entries := items(log["entries"]); len(prefix(entries)) < len(entries) {
				log["entries"] = prefix(entries)
				log["next_before"] = obj(entries[len(prefix(entries))-1])["id"]
			}
			return log, err
		}},
	{name: "ver_boas_vindas", title: "Ver boas-vindas", desc: "Mostra a mensagem, as regras e as perguntas de entrada do servidor.", params: []param{serverID}, routes: []string{"GET " + welcome}},
	{name: "configurar_boas_vindas", title: "Configurar boas-vindas", desc: "Muda a tela de entrada do servidor. Só mexe no que você mandar; rules e questions trocam a lista inteira (repita os id das perguntas que ficam).", effect: destroys,
		params: []param{serverID, flag("enabled", ""), text("message", "").max(1000), ids("channel_ids", "Canais recomendados.").max(5), list("rules", "Uma regra por item.", schema{"type": "string", "maxLength": 300}).max(16),
			list("questions", "", objectSchema(id("id", ""), text("text", "").max(150).must(), flag("multiple", ""), flag("required", ""),
				list("options", "", objectSchema(id("id", ""), text("text", "").max(80).must(), ids("role_ids", "Cargos que a resposta dá.").max(5))).max(10).must())).max(5),
			flag("ask_again", "Todo mundo aceita as regras de novo.")},
		routes: []string{"GET " + welcome, "PUT " + welcome}, run: editWelcome},
	{name: "sair_do_servidor", title: "Sair do servidor", desc: "Tira a própria pessoa do servidor.", effect: destroys, params: []param{serverID}, routes: []string{"POST " + aServer + "/leave"}, shape: done},
}

// viewServer junta canais e categorias, que a API devolve separados.
func viewServer(ctx context.Context, c *caller, a args) (any, error) {
	detail, err := c.get(ctx, aServer, a, nil)
	if err != nil {
		return nil, err
	}
	channels, err := c.list(ctx, aServer+"/channels", a, forums())
	if err != nil {
		return nil, err
	}
	layout, err := c.get(ctx, aServer+"/categories", a, forums())
	if err != nil {
		return nil, err
	}
	roles, members := items(detail["roles"]), items(detail["members"])
	out := args(obj(detail["server"])).only("id", "name", "owner_id", "primary_channel_id", "created_at")
	out["member_count"] = len(members)
	out["roles"] = each(shapeRole)(roles)
	out["you"] = youIn(members, c.cred.UserID, str(obj(detail["server"]), "owner_id"))
	out["categories"], out["channels"] = tree(layout, channels, everyoneOf(roles))
	return out, nil
}

func youIn(members []any, userID, ownerID string) any {
	i := slices.IndexFunc(members, func(v any) bool { return str(obj(v), "user_id") == userID })
	if i < 0 {
		return nil
	}
	return map[string]any{"user_id": userID, "owner": userID == ownerID, "role_ids": obj(members[i])["role_ids"], "nickname": obj(members[i])["nickname"]}
}

// tree põe cada canal na categoria dele, na ordem do app. Os soltos vêm à parte.
func tree(layout map[string]any, channels []any, everyone string) (categories, loose []any) {
	byID := map[string]map[string]any{}
	for _, v := range channels {
		byID[str(obj(v), "id")] = obj(v)
	}
	inside := map[string][]any{}
	for _, v := range items(layout["channels"]) {
		place := obj(v)
		channel := byID[str(place, "channel_id")]
		if channel == nil {
			continue
		}
		key := str(place, "category_id")
		inside[key] = append(inside[key], shapeChannel(channel, everyone))
	}
	for _, v := range items(layout["categories"]) {
		category := obj(v)
		out := args(category).only("id", "name")
		out["private"] = isPrivate(category["overwrites"], everyone)
		out["channels"] = inside[str(category, "id")]
		categories = append(categories, out)
	}
	return categories, inside[""]
}

func shapeChannel(m map[string]any, everyone string) any {
	out := args(m).only("id", "name", "type", "slowmode_seconds", "disappearing_seconds", "user_limit", "age_restricted", "system_kind")
	out["private"] = isPrivate(m["overwrites"], everyone)
	return out
}

func createServer(ctx context.Context, c *caller, a args) (any, error) {
	created, err := c.api(ctx, "POST /api/servers", nil, nil, a.only("name"))
	if err != nil {
		return nil, err
	}
	out := args(obj(created)).only("id", "name")
	if !a.has("icon_url") {
		return out, nil
	}
	steps := newSteps()
	steps.image(ctx, c, a.plus("server_id", out["id"]), aServer+"/icon", "icon_url", "remove_icon", nil)
	return steps.with(out), nil
}

func editServer(ctx context.Context, c *caller, a args) (any, error) {
	steps := newSteps()
	if a.has("name") {
		steps.do("nome", func() (any, error) { return c.api(ctx, "PUT "+aServer, a, nil, a.only("name")) })
	}
	steps.image(ctx, c, a, aServer+"/icon", "icon_url", "remove_icon", nil)
	if a.has("primary_channel_id") {
		steps.do("canal principal", func() (any, error) {
			return c.api(ctx, "PUT "+aServer+"/primary-channel", a, nil, map[string]any{"channel_id": a["primary_channel_id"]})
		})
	}
	if err := steps.err(); err != nil {
		return nil, err
	}
	return steps.with(nil), nil
}

func editCard(ctx context.Context, c *caller, a args) (any, error) {
	body := a.only("description", "traits", "private", "tag")
	if a.has("games") {
		games := []any{}
		for _, name := range a.strs("games") {
			games = append(games, map[string]any{"name": name})
		}
		body["games"] = games
	}
	if a.has("theme") {
		// Um fundo pronto entra inteiro: sem o custom vazio, as cores feitas à mão continuariam por cima dele.
		body["theme"] = map[string]any{"starter": a["theme"], "dim": 50, "custom": map[string]any{}}
	}
	if a.has("banner_colors") {
		body["banner"] = map[string]any{"colors": a["banner_colors"], "angle": a.number("banner_angle", 0)}
	}
	if a.has("banner_image_url") {
		uploaded, err := c.sendImage(ctx, a.str("banner_image_url"), func(img image) (any, error) {
			return c.upload(ctx, "POST "+aServer+"/profile/image", a, url.Values{"use": {"banner"}}, img, nil)
		})
		if err != nil {
			return nil, err
		}
		body["banner"] = map[string]any{"image": obj(uploaded)["url"]}
	}
	if len(body) == 0 {
		return nil, errors.New("nada para mudar: mande pelo menos um campo além de server_id")
	}
	card, err := c.api(ctx, "PUT "+aServer+"/profile", a, nil, body)
	return obj(card)["profile"], err
}

// editWelcome relê antes de gravar: a rota troca a configuração inteira.
func editWelcome(ctx context.Context, c *caller, a args) (any, error) {
	changes := a.without("server_id")
	if len(changes) == 0 {
		return nil, errors.New("nada para mudar: mande pelo menos um campo além de server_id")
	}
	body, err := c.get(ctx, welcome, a, nil)
	if err != nil {
		return nil, err
	}
	maps.Copy(body, changes)
	return c.api(ctx, "PUT "+welcome, a, nil, body)
}

// matches: o filtro por nome das listas que a API devolve inteiras.
func matches(m map[string]any, q string) bool {
	q = strings.ToLower(strings.TrimPrefix(strings.TrimSpace(q), "@"))
	if q == "" {
		return true
	}
	return slices.ContainsFunc([]string{"username", "display_name", "nickname", "name"}, func(field string) bool {
		return strings.Contains(strings.ToLower(str(m, field)), q)
	})
}
