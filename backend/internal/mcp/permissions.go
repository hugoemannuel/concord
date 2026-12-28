package mcp

import (
	"fmt"
	"slices"
	"strconv"
	"strings"

	"gin-quickstart/backend/internal/permission"
)

// Permissões vão e voltam pelo nome: a IA erra conta com bits.

var permissionNames = sortedKeys(permission.Names)

// permissionList: os nomes só aparecem inteiros em mudar_permissoes.
func permissionList(name, desc string) param {
	return list(name, strings.TrimSpace(desc+" Nomes como em mudar_permissoes."), schema{"type": "string", "_enum": enumOf(permissionNames)})
}

// bits soma as permissões de uma lista de nomes (já conferidos pelo esquema).
func bits(names []string) int64 {
	var sum int64
	for _, n := range names {
		sum |= permission.Names[n]
	}
	return sum
}

func number(v any) int64 { n, _ := v.(float64); return int64(n) }

// namesOf lista os nomes dos bits ligados.
func namesOf(v any) []any {
	mask := permission.Normalize(number(v))
	var names []any
	for _, n := range permissionNames {
		if mask&permission.Names[n] != 0 {
			names = append(names, n)
		}
	}
	return names
}

// colorOf lê "#rrggbb".
func colorOf(hex string) (int64, error) {
	digits := strings.TrimPrefix(hex, "#")
	n, err := strconv.ParseUint(digits, 16, 32)
	if err != nil || len(digits) != 6 {
		return 0, fmt.Errorf("cor %q: use #rrggbb", hex)
	}
	return int64(n), nil
}

func hexOf(v any) any {
	if v == nil {
		return nil
	}
	return fmt.Sprintf("#%06x", number(v))
}

func shapeRole(m map[string]any) any {
	out := args(m).only("id", "name", "position", "hoist", "mentionable", "auto_assign", "is_default", "is_system", "icon_emoji")
	out["color"], out["color_secondary"], out["permissions"] = hexOf(m["color"]), hexOf(m["color_secondary"]), namesOf(m["permissions"])
	if str(m, "color_style") != "solid" {
		out["style"] = m["color_style"]
	}
	return out
}

func shapeOverwrite(m map[string]any) any {
	return map[string]any{"target_type": m["target_type"], "target_id": m["target_id"], "allow": namesOf(m["allow"]), "deny": namesOf(m["deny"])}
}

// overwriteOf acha a regra de um alvo; sem regra, tudo herdado.
func overwriteOf(rules any, targetID string) (allow, deny int64) {
	for _, item := range items(rules) {
		if rule := obj(item); strings.EqualFold(str(rule, "target_id"), targetID) {
			return number(rule["allow"]), number(rule["deny"])
		}
	}
	return 0, 0
}

// isPrivate: a regra do @everyone nega ver.
func isPrivate(rules any, everyone string) bool {
	_, deny := overwriteOf(rules, everyone)
	return deny&permission.ViewChannel != 0
}

// everyoneOf: o id do cargo @everyone.
func everyoneOf(roles []any) string {
	i := slices.IndexFunc(roles, func(v any) bool { return obj(v)["is_default"] == true })
	if i < 0 {
		return ""
	}
	return str(obj(roles[i]), "id")
}
