package boasvindas

import "gin-quickstart/backend/internal/permission"

// Que cargos uma resposta pode dar. Vale ao salvar e, de novo, a cada resposta: o
// cargo pode ter ganhado permissão depois, e quem o pôs pode ter perdido o posto.

// Por que uma resposta não dá mais o cargo (contrato com o app).
const (
	ProblemPower     = "power"
	ProblemHierarchy = "hierarchy"
)

// memberPerms: o que qualquer membro já tem num servidor novo. A resposta só dá
// cargo que não passa disso; como é uma lista do que pode, permissão nova nasce
// proibida.
const memberPerms = permission.DefaultEveryone

// roleRules confere os cargos contra um retrato das permissões do servidor.
type roleRules struct {
	snap *permission.Snapshot
	// events: cargos que mexem nos eventos do servidor (fora dos bits, ver internal/event).
	events map[string]bool
}

// exists: o cargo existe e dá para dar a alguém (não é o @everyone nem o dos bots).
func (r roleRules) exists(roleID string) bool {
	role, ok := r.snap.Roles[roleID]
	return ok && !role.IsDefault && !role.IsSystem && role.BotID == nil
}

// powerful: o cargo dá mais do que um membro comum tem, no servidor, em algum canal
// ou categoria, ou nos eventos.
func (r roleRules) powerful(roleID string) bool {
	if r.snap.Roles[roleID].Permissions&^memberPerms != 0 || r.events[roleID] {
		return true
	}
	for _, ch := range r.snap.Channels {
		if allowsPower(ch.Overwrites, roleID) {
			return true
		}
	}
	for _, cat := range r.snap.Categories {
		if allowsPower(cat.Overwrites, roleID) {
			return true
		}
	}
	return false
}

func allowsPower(overwrites []permission.Overwrite, roleID string) bool {
	for _, o := range overwrites {
		if o.TargetType == permission.TargetRole && o.TargetID == roleID && o.Allow&^memberPerms != 0 {
			return true
		}
	}
	return false
}

// canGive: userID tem posto para dar este cargo com a própria mão. Conta o posto, sem
// a trava das regras: quem o pôs pode estar só devendo um novo aceite.
func (r roleRules) canGive(userID, roleID string) bool {
	return r.snap.IsMember(userID) &&
		permission.Has(r.snap.ByRoles(userID), permission.ManageRoles) &&
		r.snap.CanManageRole(userID, r.snap.Roles[roleID])
}

// problem: por que a resposta não dá este cargo agora ("" = dá).
func (r roleRules) problem(roleID, setterID string) string {
	switch {
	case r.powerful(roleID):
		return ProblemPower
	case !r.canGive(setterID, roleID):
		return ProblemHierarchy
	}
	return ""
}

// assign confere os cargos de uma configuração nova e diz quem responde por cada
// um. Cargo que já estava lá e segue valendo fica com quem o pôs; se quem o pôs
// não pode mais, passa para quem está salvando, se puder. Cargo novo exige que
// quem salva possa dá-lo.
func (r roleRules) assign(cfg Config, old map[string]string, actorID string) (map[string]string, error) {
	setters := map[string]string{}
	for _, roleID := range cfg.roleIDs() {
		before, had := old[roleID]
		powerful := r.powerful(roleID)
		switch {
		case powerful && had && !cfg.Enabled:
			// Dá para desligar (ou deixar desligada) sem arrumar o cargo antes.
			setters[roleID] = before
		case powerful:
			return nil, ErrRolePower
		case had && r.canGive(before, roleID):
			setters[roleID] = before
		case r.canGive(actorID, roleID):
			setters[roleID] = actorID
		case had:
			setters[roleID] = before
		default:
			return nil, ErrRoleHierarchy
		}
	}
	return setters, nil
}

// dropMissing tira das respostas os cargos que não existem mais.
func (r roleRules) dropMissing(cfg Config) {
	for _, q := range cfg.Questions {
		for i := range q.Options {
			kept := []string{}
			for _, id := range q.Options[i].RoleIDs {
				if r.exists(id) {
					kept = append(kept, id)
				}
			}
			q.Options[i].RoleIDs = kept
		}
	}
}

// problems: os cargos da configuração que não estão sendo dados, e por quê.
func (r roleRules) problems(cfg Config) map[string]string {
	out := map[string]string{}
	for _, roleID := range cfg.roleIDs() {
		if p := r.problem(roleID, cfg.RoleSetters[roleID]); p != "" {
			out[roleID] = p
		}
	}
	return out
}
