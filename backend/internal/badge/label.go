package badge

// TierLabel: "Badge: tier" pelo catálogo (painel do time). Categoria que o
// catálogo não conhece volta como veio; tier fora da escada, só o nome do badge.
func TierLabel(category string, tier int) string {
	for _, c := range Catalog {
		if c.Key == category {
			return c.Name + tierSuffix(c.Tiers, tier)
		}
	}
	return category
}

func tierSuffix(tiers []Tier, tier int) string {
	if tier < 1 || tier > len(tiers) {
		return ""
	}
	return ": " + tiers[tier-1].Name
}
