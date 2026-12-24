package mcp

import (
	"context"
	"net/url"
	"slices"
	"strings"
)

const aMember = aServer + "/members/{user_id}"

var userID = id("user_id", "").must()

var memberTools = []tool{
	{name: "listar_membros", title: "Listar membros", desc: "Lista os membros de um servidor, com cargos e status. Filtre por nome ou cargo.",
		params: []param{serverID, text("q", "Parte do nome, do @ ou do apelido."), id("role_id", "Só quem tem este cargo."), integer("limit", "Padrão 25.").min(1).max(100), integer("offset", "").min(0)},
		routes: []string{"GET " + aServer, "GET /api/presence"}, run: listMembers},
	{name: "quem_esta_online", title: "Ver quem está online", desc: "Diz o status de até 100 pessoas pelos ids.", params: []param{ids("user_ids", "").max(100).must()}, routes: []string{"GET /api/presence"},
		run: func(ctx context.Context, c *caller, a args) (any, error) {
			return c.get(ctx, "/api/presence", nil, url.Values{"ids": {strings.Join(a.strs("user_ids"), ",")}})
		}},
	{name: "mudar_apelido", title: "Mudar apelido", desc: "Muda o apelido de um membro (ou da própria pessoa) no servidor. Vazio tira.", effect: writes,
		params: []param{serverID, userID, text("nickname", "").max(32).must()}, routes: []string{"PUT " + aMember + "/nickname"}},
	{name: "mudar_cargos_do_membro", title: "Dar ou tirar cargos", desc: "Dá e tira cargos de um membro. Pede Gerenciar cargos.", effect: writes,
		params: []param{serverID, userID, ids("add_role_ids", "").max(20), ids("remove_role_ids", "").max(20)},
		routes: []string{"PUT " + aMember + "/roles/{role_id}", "DELETE " + aMember + "/roles/{role_id}"}, run: changeRoles, example: `{"server_id":"7f0c0000-0000-4000-8000-000000000001","user_id":"7f0c0000-0000-4000-8000-000000000002","add_role_ids":["7f0c0000-0000-4000-8000-000000000003"]}`},
	{name: "expulsar_membro", title: "Expulsar membro", desc: "Tira alguém do servidor; a pessoa pode voltar com um convite. Pede Expulsar membros.", effect: destroys, params: []param{serverID, userID}, routes: []string{"DELETE " + aMember}, shape: done},
	{name: "banir_membro", title: "Banir", desc: "Bane alguém do servidor, sem prazo. Não apaga as mensagens. Pede Banir membros.", effect: destroys, params: []param{serverID, userID, text("reason", "").max(512)}, routes: []string{"POST " + aServer + "/bans"},
		run: func(ctx context.Context, c *caller, a args) (any, error) {
			return c.api(ctx, "POST "+aServer+"/bans", a, nil, a.only("user_id", "reason"))
		}, shape: done},
	{name: "tirar_banimento", title: "Tirar banimento", desc: "Deixa a pessoa entrar de novo (não a põe de volta).", effect: writes, params: []param{serverID, userID}, routes: []string{"DELETE " + aServer + "/bans/{user_id}"}, shape: done},
	{name: "listar_banidos", title: "Listar banidos", desc: "Lista quem está banido, com o motivo.", params: []param{serverID}, routes: []string{"GET " + aServer + "/bans"}, shape: each(keep("user_id", "username", "display_name", "reason", "banned_by", "created_at"))},
	{name: "por_de_castigo", title: "Pôr de castigo", desc: "Tira a voz, o som ou a entrada em chamadas de um membro por um tempo. Não impede de escrever.", effect: writes,
		params: []param{serverID, userID, list("effects", "speak: não fala; listen: não ouve; connect: não entra.", schema{"type": "string", "enum": []any{"speak", "listen", "connect"}}).must(), oneOf("duration", "Segundos.", 60, 300, 600, 1800, 3600).must()},
		routes: []string{"POST " + aServer + "/castigos"}, run: punish, shape: done},
	{name: "tirar_do_castigo", title: "Tirar do castigo", desc: "Encerra o castigo de um membro.", effect: writes, params: []param{serverID, userID}, routes: []string{"DELETE " + aServer + "/castigos/{user_id}"}, shape: done},
	{name: "listar_castigos", title: "Listar castigos", desc: "Lista os castigos em andamento.", params: []param{serverID}, routes: []string{"GET " + aServer + "/castigos"}},
}

func listMembers(ctx context.Context, c *caller, a args) (any, error) {
	detail, err := c.get(ctx, aServer, a, nil)
	if err != nil {
		return nil, err
	}
	names := map[string]any{}
	for _, role := range items(detail["roles"]) {
		names[str(obj(role), "id")] = obj(role)["name"]
	}
	members := slices.DeleteFunc(items(detail["members"]), func(v any) bool {
		member := args(obj(v))
		return !matches(member, a.str("q")) || (a.has("role_id") && !slices.Contains(member.strs("role_ids"), a.str("role_id")))
	})
	out := page(members, a, func(m map[string]any) any {
		member := obj(shapeUser(m))
		var roles []any
		for _, id := range args(m).strs("role_ids") {
			roles = append(roles, names[id])
		}
		member["roles"], member["owner"] = roles, m["user_id"] == obj(detail["server"])["owner_id"]
		return member
	})
	return out, addStatus(ctx, c, items(out["itens"]))
}

// addStatus põe online, ausente... em cada pessoa da página.
func addStatus(ctx context.Context, c *caller, people []any) error {
	var list []string
	for _, p := range people {
		list = append(list, str(obj(p), "user_id"))
	}
	if len(list) == 0 {
		return nil
	}
	status, err := c.get(ctx, "/api/presence", nil, url.Values{"ids": {strings.Join(list, ",")}})
	for _, p := range people {
		obj(p)["status"] = status[str(obj(p), "user_id")]
	}
	return err
}

func changeRoles(ctx context.Context, c *caller, a args) (any, error) {
	steps := newSteps()
	var last any
	for _, change := range []struct{ method, label, field string }{{"PUT ", "deu ", "add_role_ids"}, {"DELETE ", "tirou ", "remove_role_ids"}} {
		for _, role := range a.strs(change.field) {
			if value := steps.do(change.label+role, func() (any, error) {
				return c.api(ctx, change.method+aMember+"/roles/{role_id}", a.plus("role_id", role), nil, nil)
			}); value != nil {
				last = value
			}
		}
	}
	if err := steps.err(); err != nil {
		return nil, err
	}
	return steps.with(args(obj(last)).only("role_ids")), nil
}

func punish(ctx context.Context, c *caller, a args) (any, error) {
	effects := map[string]any{}
	for _, name := range a.strs("effects") {
		effects[name] = true
	}
	return c.api(ctx, "POST "+aServer+"/castigos", a, nil, map[string]any{"user_id": a["user_id"], "effects": effects, "duration": a["duration"]})
}
