package mcp

import (
	"context"
	"errors"
	"slices"
	"strings"

	"gin-quickstart/backend/internal/permission"
)

const (
	serverChannels = aServer + "/channels"
	aChannel       = serverChannels + "/{channel_id}"
	categories     = aServer + "/categories"
	aCategory      = categories + "/{category_id}"
	placeChannel   = categories + "/channels/{channel_id}"
)

// channelSettings: o que só entra depois de o canal existir.
var channelSettings = []param{
	oneOf("slowmode_seconds", "Modo lento.", 0, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 21600),
	oneOf("disappearing_seconds", "Mensagens somem depois de 24 h, 7 ou 90 dias; 0 desliga.", 0, 86400, 604800, 7776000),
	flag("allow_view_once", "Aceita foto de visualização única."), integer("user_limit", "Só em canal de voz; 0 é sem limite.").min(0).max(99), flag("age_restricted", "18+."),
}

var channelTools = []tool{
	{name: "criar_canal", title: "Criar canal", desc: "Cria um canal de texto, voz ou fórum. Pede Gerenciar canais.", effect: writes,
		params: append([]param{serverID, text("name", "").max(100).must(), oneOf("type", "Padrão text.", "text", "voice", "forum"), id("category_id", ""), flag("private", "Só quem está em role_ids vê."), ids("role_ids", "")}, channelSettings...),
		routes: []string{"POST " + serverChannels, "PUT " + aChannel}, run: createChannel, example: `{"server_id":"…","name":"avisos","type":"text"}`},
	{name: "editar_canal", title: "Editar canal", desc: "Muda o nome ou os ajustes de um canal. Só mexe no que você mandar. Pede Gerenciar canais.", effect: writes,
		params: append([]param{serverID, inChannel.must(), text("name", "").max(100)}, channelSettings...), routes: []string{"GET " + serverChannels, "PUT " + aChannel}, run: editChannel},
	{name: "apagar_canal", title: "Apagar canal", desc: "Apaga um canal com todas as mensagens, anexos e tópicos. Não tem volta.", effect: destroys, params: []param{serverID, inChannel.must()}, routes: []string{"DELETE " + aChannel}, shape: done},
	{name: "mover_canal", title: "Mover canal", desc: "Muda um canal de categoria ou de posição.", effect: writes,
		params: []param{serverID, inChannel.must(), id("category_id", "Sem ela, fica na categoria em que está."), flag("no_category", "true tira da categoria."), id("before_id", "Fica antes deste canal; sem ele, vai para o fim.")},
		routes: []string{"GET " + categories, "PUT " + placeChannel}, run: moveChannel, shape: done},
	{name: "criar_categoria", title: "Criar categoria", desc: "Cria uma categoria de canais.", effect: writes,
		params: []param{serverID, text("name", "").max(100).must(), flag("private", "Só quem está em role_ids e user_ids vê."), ids("role_ids", ""), ids("user_ids", "")},
		routes: []string{"GET " + categories, "POST " + categories}, run: createCategory},
	{name: "editar_categoria", title: "Editar categoria", desc: "Muda o nome ou quem vê uma categoria. private refaz a lista de quem vê: mande role_ids e user_ids completos.", effect: destroys,
		params: []param{serverID, id("category_id", "").must(), text("name", "").max(100), flag("private", ""), ids("role_ids", ""), ids("user_ids", "")},
		routes: []string{"GET " + categories, "PUT " + aCategory}, run: editCategory, shape: done},
	{name: "mover_categoria", title: "Mover categoria", desc: "Sobe ou desce uma categoria uma posição.", effect: writes, params: []param{serverID, id("category_id", "").must(), oneOf("direction", "", "up", "down").must()},
		routes: []string{"PUT " + aCategory + "/order"}, shape: done},
	{name: "apagar_categoria", title: "Apagar categoria", desc: "Apaga uma categoria. Os canais dela ficam, soltos no fim da lista.", effect: destroys, params: []param{serverID, id("category_id", "").must()}, routes: []string{"DELETE " + aCategory}, shape: done},
	{name: "ver_permissoes", title: "Ver permissões de um canal", desc: "Mostra as regras próprias de um canal ou categoria, por cargo e por pessoa. O que não aparece é herdado dos cargos.",
		params: []param{serverID, id("channel_id", ""), id("category_id", "")}, routes: []string{"GET " + serverChannels, "GET " + categories}, run: viewRules},
	{name: "mudar_permissoes", title: "Mudar permissões de um canal", desc: "Libera, nega ou volta a herdar permissões de um cargo ou de uma pessoa num canal ou categoria. O resto da regra fica como está. O @everyone é um cargo (is_default em ver_servidor).", effect: destroys,
		params: []param{serverID, id("channel_id", ""), id("category_id", ""), id("role_id", ""), id("user_id", ""), list("allow", "Libera.", schema{"type": "string", "enum": enumOf(permissionNames)}), permissionList("deny", "Nega."), permissionList("inherit", "Volta a herdar.")},
		routes: []string{"GET " + serverChannels, "GET " + categories, "PUT " + aChannel + "/overwrites/{type}/{target_id}", "DELETE " + aChannel + "/overwrites/{type}/{target_id}",
			"PUT " + aCategory + "/overwrites/{type}/{target_id}", "DELETE " + aCategory + "/overwrites/{type}/{target_id}"},
		run: changeRules, example: `{"server_id":"…","channel_id":"…","role_id":"…","deny":["SEND_MESSAGES"]}`},
	{name: "copiar_permissoes_da_categoria", title: "Copiar permissões da categoria", desc: "Troca todas as regras do canal pelas da categoria dele. Pode abrir um canal privado.", effect: destroys, params: []param{serverID, inChannel.must()},
		routes: []string{"POST " + placeChannel + "/sync"}, shape: done},
}

// channelName escreve o nome como o app: minúsculas, com hífen no lugar do espaço.
func channelName(name string) string {
	return strings.Join(strings.Fields(strings.ToLower(name)), "-")
}

// needsPrivate: escolher quem vê sem dizer private criaria um lugar aberto a
// todos, e a pessoa acharia que é fechado.
func needsPrivate(a args) error {
	if (a.has("role_ids") || a.has("user_ids")) && !a.flag("private") {
		return errors.New("role_ids e user_ids só valem com private: true; mande os dois, ou tire a lista para deixar aberto")
	}
	return nil
}

func createChannel(ctx context.Context, c *caller, a args) (any, error) {
	name := channelName(a.str("name"))
	if name == "" {
		return nil, errors.New("name: o canal precisa de um nome")
	}
	if err := needsPrivate(a); err != nil {
		return nil, err
	}
	body := a.only("type", "category_id", "private", "role_ids", "user_limit", "age_restricted")
	body["name"] = name
	created, err := c.api(ctx, "POST "+serverChannels, a, nil, body)
	if err != nil {
		return nil, err
	}
	out := args(obj(created)).only("id", "name", "type", "category_id")
	settings := a.only("slowmode_seconds", "disappearing_seconds", "allow_view_once")
	if len(settings) == 0 {
		return out, nil
	}
	settings["name"] = name
	steps := newSteps()
	steps.do("ajustes", func() (any, error) {
		return c.api(ctx, "PUT "+aChannel, a.plus("channel_id", out["id"]), nil, settings)
	})
	return steps.with(out), nil
}

// findChannel acha um canal na lista do servidor.
func findChannel(ctx context.Context, c *caller, a args) (map[string]any, error) {
	channels, err := c.list(ctx, serverChannels, a, forums())
	if err != nil {
		return nil, err
	}
	return byID(channels, "id", a.str("channel_id"), "esse canal não é deste servidor, ou a pessoa não o vê")
}

func byID(list []any, field, id, missing string) (map[string]any, error) {
	i := slices.IndexFunc(list, func(v any) bool { return strings.EqualFold(str(obj(v), field), id) })
	if i < 0 {
		return nil, errors.New(missing)
	}
	return obj(list[i]), nil
}

// editChannel relê o nome: a rota exige o nome mesmo para mudar outra coisa.
func editChannel(ctx context.Context, c *caller, a args) (any, error) {
	body := a.without("server_id", "channel_id")
	if len(body) == 0 {
		return nil, errors.New("nada para mudar: mande pelo menos um campo além dos ids")
	}
	if a.has("name") {
		body["name"] = channelName(a.str("name"))
	} else {
		current, err := findChannel(ctx, c, a)
		if err != nil {
			return nil, err
		}
		body["name"] = current["name"]
	}
	value, err := c.api(ctx, "PUT "+aChannel, a, nil, body)
	return args(obj(value)).only("id", "name", "type", "slowmode_seconds", "disappearing_seconds", "user_limit", "age_restricted", "allow_view_once"), err
}

func moveChannel(ctx context.Context, c *caller, a args) (any, error) {
	body := map[string]any{"category_id": a["category_id"], "before_id": a["before_id"]}
	if !a.has("category_id") && !a.flag("no_category") {
		layout, err := c.get(ctx, categories, a, forums())
		if err != nil {
			return nil, err
		}
		place, err := byID(items(layout["channels"]), "channel_id", a.str("channel_id"), "esse canal não é deste servidor, ou a pessoa não o vê")
		if err != nil {
			return nil, err
		}
		body["category_id"] = place["category_id"]
	}
	return c.api(ctx, "PUT "+placeChannel, a, nil, body)
}

// createCategory acha o id pela diferença: a rota não o devolve.
func createCategory(ctx context.Context, c *caller, a args) (any, error) {
	if err := needsPrivate(a); err != nil {
		return nil, err
	}
	before, err := c.get(ctx, categories, a, forums())
	if err != nil {
		return nil, err
	}
	if _, err := c.api(ctx, "POST "+categories, a, nil, categoryBody(a)); err != nil {
		return nil, err
	}
	after, err := c.get(ctx, categories, a, forums())
	if err != nil {
		return nil, err
	}
	for _, v := range items(after["categories"]) {
		if _, err := byID(items(before["categories"]), "id", str(obj(v), "id"), "nova"); err != nil {
			return args(obj(v)).only("id", "name"), nil
		}
	}
	return map[string]any{"ok": true, "aviso": "a categoria foi criada; veja o id em ver_servidor"}, nil
}

func categoryBody(a args) map[string]any {
	body := a.only("name", "private", "role_ids")
	if a.has("user_ids") {
		body["member_ids"] = a["user_ids"]
	}
	return body
}

func editCategory(ctx context.Context, c *caller, a args) (any, error) {
	if err := needsPrivate(a); err != nil {
		return nil, err
	}
	if a.flag("private") && !a.has("role_ids") && !a.has("user_ids") {
		return nil, errors.New("private refaz a lista de quem vê: mande role_ids e user_ids com todos (os de agora estão em ver_permissoes)")
	}
	body := categoryBody(a)
	if !a.has("name") {
		layout, err := c.get(ctx, categories, a, forums())
		if err != nil {
			return nil, err
		}
		current, err := byID(items(layout["categories"]), "id", a.str("category_id"), "essa categoria não é deste servidor")
		if err != nil {
			return nil, err
		}
		body["name"] = current["name"]
	}
	return c.api(ctx, "PUT "+aCategory, a, nil, body)
}

// rulesOf lê as regras do canal ou da categoria.
func rulesOf(ctx context.Context, c *caller, a args) (any, error) {
	if a.has("channel_id") == a.has("category_id") {
		return nil, errors.New("mande channel_id ou category_id (um só)")
	}
	if a.has("channel_id") {
		channel, err := findChannel(ctx, c, a)
		return channel["overwrites"], err
	}
	layout, err := c.get(ctx, categories, a, forums())
	if err != nil {
		return nil, err
	}
	category, err := byID(items(layout["categories"]), "id", a.str("category_id"), "essa categoria não é deste servidor")
	return category["overwrites"], err
}

func viewRules(ctx context.Context, c *caller, a args) (any, error) {
	rules, err := rulesOf(ctx, c, a)
	if err != nil {
		return nil, err
	}
	return map[string]any{"regras": each(shapeOverwrite)(rules)}, nil
}

// changeRules relê a regra do alvo e só mexe nos bits pedidos: a rota troca a
// regra inteira.
func changeRules(ctx context.Context, c *caller, a args) (any, error) {
	if a.has("role_id") == a.has("user_id") {
		return nil, errors.New("mande role_id ou user_id (um só)")
	}
	on, off, inherit := bits(a.strs("allow")), bits(a.strs("deny")), bits(a.strs("inherit"))
	if on|off|inherit == 0 || on&off != 0 {
		return nil, errors.New("diga o que muda em allow, deny ou inherit, sem repetir a mesma permissão em allow e deny")
	}
	rules, err := rulesOf(ctx, c, a)
	if err != nil {
		return nil, err
	}
	target := a.plus("type", "role").plus("target_id", a["role_id"])
	if a.has("user_id") {
		target = a.plus("type", "member").plus("target_id", a["user_id"])
	}
	return putRule(ctx, c, target, rules, change{on, off, inherit})
}

// change: os bits que passam a liberar, a negar e a herdar.
type change struct{ on, off, inherit int64 }

// putRule grava a regra de um alvo a partir das que o canal tem agora.
func putRule(ctx context.Context, c *caller, target args, rules any, ch change) (any, error) {
	allow, deny := overwriteOf(rules, target.str("target_id"))
	allow = allow&^(ch.off|ch.inherit) | ch.on
	deny = deny&^(ch.on|ch.inherit) | ch.off
	route := aChannel
	if target.has("category_id") {
		route = aCategory
	}
	route += "/overwrites/{type}/{target_id}"
	var err error
	if allow|deny == 0 {
		_, err = c.api(ctx, "DELETE "+route, target, nil, nil)
	} else {
		_, err = c.api(ctx, "PUT "+route, target, nil, map[string]any{"allow": allow, "deny": deny})
	}
	if err != nil {
		return nil, err
	}
	return shapeOverwrite(map[string]any{"target_type": target["type"], "target_id": target["target_id"], "allow": float64(permission.Normalize(allow)), "deny": float64(permission.Normalize(deny))}), nil
}
