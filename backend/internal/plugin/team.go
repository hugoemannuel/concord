package plugin

// Team é quem revisa os plugins (TECH_TEAM_USER_IDS).
type Team map[string]struct{}

func NewTeam(ids []string) Team {
	t := make(Team, len(ids))
	for _, id := range ids {
		t[id] = struct{}{}
	}
	return t
}

func (t Team) Has(userID string) bool {
	_, ok := t[userID]
	return ok
}
