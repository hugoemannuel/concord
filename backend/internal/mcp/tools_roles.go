package mcp

import (
	"context"
	"errors"
)

const (
	serverRoles = aServer + "/roles"
	aRole       = serverRoles + "/{role_id}"
)

var roleID = id("role_id", "").must()

var roleLook = []param{
	text("color", "#rrggbb."), text("color_secondary", "Segunda cor, com style gradient."), oneOf("style", "", "solid", "gradient", "holographic"),
	flag("hoist", "Mostra separado na lista de membros."), flag("mentionable", "Qualquer um pode mencionar."),
	flag("auto_assign", "Atribui automaticamente a novos membros (só Administrador)."),
}

var roleTools = []tool{
	{name: "criar_cargo", title: "Criar cargo", desc: "Cria um cargo. As permissões somam às do @everyone. Pede Gerenciar cargos.", effect: writes,
		params: append(append([]param{serverID, text("name", "").max(32).must()}, roleLook...), permissionList("permissions", "")),
		routes: []string{"POST " + serverRoles}, run: createRole, shape: one(shapeRole), example: `{"server_id":"…","name":"Moderação","color":"#e74c3c","hoist":true,"permissions":["KICK_MEMBERS","MANAGE_MESSAGES"]}`},
	{name: "editar_cargo", title: "Editar cargo", desc: "Muda um cargo. Só mexe no que você mandar; permissões entram e saem por nome.", effect: writes,
		params: append(append([]param{serverID, roleID, text("name", "").max(32)}, roleLook...), flag("remove_color", ""), permissionList("add_permissions", ""), permissionList("remove_permissions", "")),
		routes: []string{"GET " + serverRoles, "PATCH " + aRole}, run: editRole, shape: one(shapeRole)},
	{name: "apagar_cargo", title: "Apagar cargo", desc: "Apaga um cargo e o tira de todo mundo, com as regras dele nos canais.", effect: destroys, params: []param{serverID, roleID}, routes: []string{"DELETE " + aRole}, shape: done},
	{name: "ordenar_cargos", title: "Ordenar cargos", desc: "Muda a ordem dos cargos, do mais alto ao mais baixo. Mande todos, menos o @everyone e o Bots.", effect: writes,
		params: []param{serverID, ids("role_ids", "").must()}, routes: []string{"PUT " + serverRoles + "/order"}, shape: done},
	{name: "icone_do_cargo", title: "Ícone do cargo", desc: "Põe um emoji ou uma imagem quadrada (até 256×256 e 256 KB) como ícone do cargo, ou tira.", effect: writes,
		params: []param{serverID, roleID, text("emoji", "Um emoji comum."), imageParam("image_url", "png, jpg ou webp."), flag("remove", "")},
		routes: []string{"PUT " + aRole + "/icon", "POST " + aRole + "/icon", "DELETE " + aRole + "/icon"}, run: setRoleIcon},
}

// look traduz a aparência do cargo para o que a API espera.
func look(a args) (map[string]any, error) {
	body := a.only("name", "hoist", "mentionable", "auto_assign")
	for _, field := range []string{"color", "color_secondary"} {
		if !a.has(field) {
			continue
		}
		color, err := colorOf(a.str(field))
		if err != nil {
			return nil, err
		}
		body[field] = color
	}
	if a.has("style") {
		body["color_style"] = a["style"]
	}
	return body, nil
}

func createRole(ctx context.Context, c *caller, a args) (any, error) {
	body, err := look(a)
	if err != nil {
		return nil, err
	}
	body["permissions"] = bits(a.strs("permissions"))
	return c.api(ctx, "POST "+serverRoles, a, nil, body)
}

func editRole(ctx context.Context, c *caller, a args) (any, error) {
	body, err := look(a)
	if err != nil {
		return nil, err
	}
	if a.flag("remove_color") {
		body["clear_color"] = true
	}
	add, remove := bits(a.strs("add_permissions")), bits(a.strs("remove_permissions"))
	if len(body) == 0 && add|remove == 0 {
		return nil, errors.New("nada para mudar: mande pelo menos um campo além dos ids")
	}
	roles, err := c.list(ctx, serverRoles, a, nil)
	if err != nil {
		return nil, err
	}
	role, err := byID(roles, "id", a.str("role_id"), "esse cargo não é deste servidor")
	if err != nil {
		return nil, err
	}
	// A API troca a máscara inteira, e trocar só a cor desfaz o degradê.
	if add|remove != 0 {
		body["permissions"] = number(role["permissions"])&^remove | add
	}
	if a.has("color") && !a.has("style") && str(role, "color_style") == "gradient" {
		body["color_style"] = "gradient"
	}
	return c.api(ctx, "PATCH "+aRole, a, nil, body)
}

func setRoleIcon(ctx context.Context, c *caller, a args) (any, error) {
	if a.has("emoji") {
		_, err := c.api(ctx, "PUT "+aRole+"/icon", a, nil, a.only("emoji"))
		return map[string]any{"ok": true}, err
	}
	steps := newSteps()
	steps.image(ctx, c, a, aRole+"/icon", "image_url", "remove", nil)
	if err := steps.err(); err != nil {
		return nil, err
	}
	return steps.with(nil), nil
}
