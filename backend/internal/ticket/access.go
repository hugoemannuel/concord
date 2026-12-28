package ticket

import (
	"cmp"
	"slices"

	"gin-quickstart/backend/internal/permission"
)

// teamOf são os cargos que atendem: os pedidos que existem neste servidor ou, sem
// nenhum, os que moderam. Um bot em vários servidores tem uma regra só, e o cargo
// escrito nela é de um deles.
func teamOf(snap *permission.Snapshot, roleIDs []string) []permission.Role {
	team := rolesWhere(snap, func(r permission.Role) bool { return slices.Contains(roleIDs, r.ID) })
	if len(team) == 0 {
		team = rolesWhere(snap, func(r permission.Role) bool { return r.Permissions&moderates != 0 })
	}
	return team
}

// rolesWhere: os cargos de gente que passam em keep, do mais alto para o mais baixo.
func rolesWhere(snap *permission.Snapshot, keep func(permission.Role) bool) []permission.Role {
	var roles []permission.Role
	for _, r := range snap.Roles {
		if !r.IsDefault && !r.IsSystem && r.BotID == nil && keep(r) {
			roles = append(roles, r)
		}
	}
	slices.SortFunc(roles, func(a, b permission.Role) int {
		return cmp.Or(cmp.Compare(b.Position, a.Position), cmp.Compare(a.ID, b.ID))
	})
	return roles[:min(len(roles), maxTeam)]
}

// overwrites: o @everyone não vê; a pessoa, a equipe e o bot conversam. Ninguém ganha o
// que o próprio bot não tem.
func overwrites(snap *permission.Snapshot, r Request, team []permission.Role) []permission.Overwrite {
	allow := access & snap.Server(r.BotID)
	list := []permission.Overwrite{
		{TargetType: permission.TargetRole, TargetID: snap.Everyone.ID, Deny: permission.ViewChannel},
		{TargetType: permission.TargetMember, TargetID: r.BotID, Allow: allow},
		{TargetType: permission.TargetMember, TargetID: r.OpenerID, Allow: allow},
	}
	for _, role := range team {
		list = append(list, permission.Overwrite{TargetType: permission.TargetRole, TargetID: role.ID, Allow: allow})
	}
	return list
}
