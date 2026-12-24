package mcp

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"gin-quickstart/backend/internal/permission"
)

// montar_servidor: um servidor inteiro a partir de uma descrição só. Cargos e
// canais são citados pelo nome, porque os ids ainda não existem.

const (
	maxBuildRoles      = 30
	maxBuildCategories = 20
	maxBuildChannels   = 60
)

var buildChannel = objectSchema(append([]param{text("name", "").max(100).must(), oneOf("type", "Padrão text.", "text", "voice", "forum"),
	texts("only_roles", "Privado: só estes cargos veem (pelo nome)."), flag("read_only", "Só cargo com MANAGE_MESSAGES escreve.")}, channelSettings...)...)

var composeTools = []tool{{
	name: "montar_servidor", title: "Montar servidor inteiro",
	desc:   "Cria um servidor já com cargos, categorias e canais, ou acrescenta tudo isso a um que existe (server_id). O que já existe com o mesmo nome é aproveitado: o servidor novo nasce com geral, avisos e musica (os dois últimos são do sistema e não mudam; para um canal de avisos seu, use outro nome). Diz o que deu certo e o que não deu.",
	effect: writes,
	params: []param{
		id("server_id", "Sem ele, cria um servidor novo."), text("name", "Nome do servidor novo.").max(100), text("description", "Descrição no cartão.").max(300), imageParam("icon_url", ""),
		list("roles", "Do mais alto ao mais baixo.", objectSchema(append(append([]param{text("name", "").max(32).must()}, roleLook...), permissionList("permissions", ""))...)).max(maxBuildRoles),
		list("categories", "", objectSchema(text("name", "").max(100).must(), texts("only_roles", "Privada: só estes cargos veem (pelo nome)."), list("channels", "", buildChannel))).max(maxBuildCategories),
		list("channels", "Canais sem categoria, no mesmo formato.", buildChannel.hidden("properties", "required")).max(maxBuildChannels),
	},
	routes: []string{"POST /api/servers", "GET " + aServer, "GET " + serverRoles, "POST " + serverRoles, "GET " + categories, "POST " + categories, "GET " + serverChannels, "POST " + serverChannels, "PUT " + aChannel,
		"PUT " + placeChannel, "PUT " + aChannel + "/overwrites/{type}/{target_id}", "DELETE " + aChannel + "/overwrites/{type}/{target_id}", "PUT " + aServer + "/profile", "POST " + aServer + "/icon", "DELETE " + aServer + "/icon"},
	run: buildServer,
	example: `{"name":"Clube do Livro","roles":[{"name":"Curadoria","color":"#8e44ad","permissions":["MANAGE_MESSAGES"]}],"categories":[{"name":"Leituras","channels":[{"name":"anuncios","read_only":true},{"name":"conversa"},{"name":"encontro","type":"voice"}]},` +
		`{"name":"Equipe","only_roles":["Curadoria"],"channels":[{"name":"planejamento"}]}]}`,
}}

// builder guarda o que já existe no servidor, por nome.
type builder struct {
	ctx        context.Context
	c          *caller
	at         args
	steps      *steps
	roles      map[string]string
	categories map[string]string
	channels   map[string]string
	everyone   string
	// moderators: cargos que podem escrever em canal só de leitura.
	moderators []string
	made       map[string][]any
}

func buildServer(ctx context.Context, c *caller, a args) (any, error) {
	if err := checkBuild(a); err != nil {
		return nil, err
	}
	b := &builder{ctx: ctx, c: c, steps: newSteps(), made: map[string][]any{}}
	server, err := b.open(a)
	if err != nil {
		return nil, err
	}
	if err := b.load(); err != nil {
		// O servidor já existe: sem o id, a IA criaria outro ao repetir.
		b.steps.fail("ler o servidor (repita com server_id)", err)
		return b.steps.with(map[string]any{"server": server}), nil
	}
	b.dress(a)
	b.addRoles(a.objects("roles"))
	for _, category := range a.objects("categories") {
		b.addCategory(category)
	}
	for _, channel := range a.objects("channels") {
		b.addChannel(channel, "")
	}
	out := map[string]any{"server": server, "cargos": b.made["roles"], "categorias": b.made["categories"], "canais": b.made["channels"]}
	if len(b.steps.problems) > 0 {
		out["nao_deu"] = b.steps.problems
	}
	return out, nil
}

// checkBuild acha antes o que pararia no meio.
func checkBuild(a args) error {
	if !a.has("server_id") && strings.TrimSpace(a.str("name")) == "" {
		return errors.New("mande name (servidor novo) ou server_id (um que já existe)")
	}
	total := len(a.objects("channels"))
	for _, category := range a.objects("categories") {
		total += len(category.objects("channels"))
	}
	if total > maxBuildChannels {
		return fmt.Errorf("são %d canais; o máximo de uma vez é %d. Monte em partes, com server_id", total, maxBuildChannels)
	}
	for _, role := range a.objects("roles") {
		if _, err := look(role); err != nil {
			return fmt.Errorf("cargo %q: %w", role.str("name"), err)
		}
	}
	return nil
}

// open cria o servidor, ou usa o que veio.
func (b *builder) open(a args) (any, error) {
	if a.has("server_id") {
		b.at = args(a.only("server_id"))
		detail, err := b.c.get(b.ctx, aServer, b.at, nil)
		return args(obj(detail["server"])).only("id", "name"), err
	}
	created, err := b.c.api(b.ctx, "POST /api/servers", nil, nil, a.only("name"))
	if err != nil {
		return nil, err
	}
	b.at = args{"server_id": obj(created)["id"]}
	return args(obj(created)).only("id", "name"), nil
}

func (b *builder) load() error {
	roles, err := b.c.list(b.ctx, serverRoles, b.at, nil)
	if err != nil {
		return err
	}
	layout, err := b.c.get(b.ctx, categories, b.at, forums())
	if err != nil {
		return err
	}
	channels, err := b.c.list(b.ctx, serverChannels, b.at, forums())
	if err != nil {
		return err
	}
	b.roles, b.categories, b.channels, b.everyone = named(roles), named(items(layout["categories"])), named(channels), everyoneOf(roles)
	for _, role := range roles {
		b.noteModerator(obj(role))
	}
	return nil
}

func key(name string) string { return strings.ToLower(strings.TrimSpace(name)) }

func named(list []any) map[string]string {
	out := map[string]string{}
	for _, v := range list {
		out[key(str(obj(v), "name"))] = str(obj(v), "id")
	}
	return out
}

// dress põe a descrição e o ícone.
func (b *builder) dress(a args) {
	if a.has("description") {
		b.steps.do("descrição", func() (any, error) {
			return b.c.api(b.ctx, "PUT "+aServer+"/profile", b.at, nil, a.only("description"))
		})
	}
	b.steps.image(b.ctx, b.c, a.plus("server_id", b.at["server_id"]), aServer+"/icon", "icon_url", "remove_icon", nil)
}

func (b *builder) noteModerator(role map[string]any) {
	if number(role["permissions"])&permission.ManageMessages != 0 && role["is_default"] != true {
		b.moderators = append(b.moderators, str(role, "id"))
	}
}

// addRoles cria na ordem pedida: o cargo novo nasce no pé da lista e empurra os
// outros para cima, então o primeiro fica mais alto.
func (b *builder) addRoles(list []args) {
	for _, role := range list {
		name := role.str("name")
		if b.roles[key(name)] != "" {
			continue
		}
		created := b.steps.do("cargo "+name, func() (any, error) { return createRole(b.ctx, b.c, role.plus("server_id", b.at["server_id"])) })
		if created != nil {
			b.roles[key(name)] = str(obj(created), "id")
			b.noteModerator(obj(created))
			b.made["roles"] = append(b.made["roles"], args(obj(created)).only("id", "name"))
		}
	}
}

// roleIDs acha os cargos pelo nome; o que não existe vira problema, e quem usa
// não cria nada aberto no lugar de algo que era para ser privado.
func (b *builder) roleIDs(what string, names []string) ([]any, bool) {
	var ids []any
	for _, name := range names {
		id := b.roles[key(name)]
		if id == "" {
			b.steps.fail(what, fmt.Errorf("o cargo %q não existe no servidor nem em roles", name))
			return nil, false
		}
		ids = append(ids, id)
	}
	return ids, true
}

func (b *builder) addCategory(category args) {
	name := category.str("name")
	only, ok := b.roleIDs("categoria "+name, category.strs("only_roles"))
	if !ok {
		return
	}
	id := b.categories[key(name)]
	if id != "" && len(only) > 0 {
		// Os canais nasceriam com as permissões da que existe, talvez abertos.
		b.steps.fail("categoria "+name, errors.New("já existe uma com esse nome, e não dá para garantir que só esses cargos a veem; nenhum canal dela foi criado. Use outro nome, ou acerte com editar_categoria e repita sem only_roles"))
		return
	}
	if id == "" {
		created := b.steps.do("categoria "+name, func() (any, error) {
			body := args{"server_id": b.at["server_id"], "name": name}
			if len(only) > 0 {
				body["private"], body["role_ids"] = true, only
			}
			return createCategory(b.ctx, b.c, body)
		})
		if id = str(obj(created), "id"); id == "" {
			return
		}
		b.categories[key(name)] = id
		b.made["categories"] = append(b.made["categories"], map[string]any{"id": id, "name": name})
	}
	for _, channel := range category.objects("channels") {
		b.addChannel(channel, id)
	}
}

func (b *builder) addChannel(channel args, categoryID string) {
	name := channelName(channel.str("name"))
	if id := b.channels[key(name)]; id != "" {
		b.reuse(name, id, categoryID, channel)
		return
	}
	only, ok := b.roleIDs("canal "+name, channel.strs("only_roles"))
	if !ok {
		return
	}
	body := channel.without("only_roles", "read_only").plus("server_id", b.at["server_id"])
	if categoryID != "" {
		body["category_id"] = categoryID
	}
	if len(only) > 0 {
		body["private"], body["role_ids"] = true, only
	}
	created := obj(b.steps.do("canal "+name, func() (any, error) { return createChannel(b.ctx, b.c, body) }))
	if created == nil {
		return
	}
	b.channels[key(name)] = str(created, "id")
	b.made["channels"] = append(b.made["channels"], args(created).only("id", "name", "type", "nao_deu"))
	if channel.flag("read_only") {
		b.readOnly(name, str(created, "id"))
	}
}

// reuse leva para a categoria um canal que já existia. O servidor novo já nasce
// com alguns (geral, avisos). As permissões dele não mudam por aqui.
func (b *builder) reuse(name, id, categoryID string, channel args) {
	if categoryID != "" {
		b.steps.do("canal "+name, func() (any, error) {
			return b.c.api(b.ctx, "PUT "+placeChannel, b.at.plus("channel_id", id), nil, map[string]any{"category_id": categoryID})
		})
	}
	b.made["channels"] = append(b.made["channels"], map[string]any{"id": id, "name": name, "ja_existia": true})
	if channel.has("only_roles") || channel.flag("read_only") {
		b.steps.fail("permissões de "+name, errors.New("o canal já existia e ficou com as que tinha. Mude com mudar_permissoes ou, se for avisos ou musica (do sistema), crie outro com outro nome"))
	}
}

// readOnly: ninguém escreve, fora quem modera. Quem modera ganha a regra antes de
// fechar para todos: se parar no meio, o canal não fica mudo.
func (b *builder) readOnly(name, id string) {
	at := b.at.plus("channel_id", id).plus("type", "role")
	b.steps.do("só leitura em "+name, func() (any, error) {
		rules, err := rulesOf(b.ctx, b.c, at)
		if err != nil {
			return nil, err
		}
		for _, role := range b.moderators {
			if _, err := putRule(b.ctx, b.c, at.plus("target_id", role), rules, change{on: permission.SendMessages}); err != nil {
				return nil, err
			}
		}
		return putRule(b.ctx, b.c, at.plus("target_id", b.everyone), rules, change{off: permission.SendMessages})
	})
}
