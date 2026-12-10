package serverranking

// forViewer devolve uma cópia das linhas do jeito que quem pede pode ver:
// servidor que escolheu ocultar aparece sem id, nome e ícone para quem não é
// membro (o id também sai, para o rank não virar atalho até o servidor).
// members: os servidores da página de que quem pede é membro.
func forViewer(entries []Entry, members map[string]bool) []Entry {
	out := make([]Entry, len(entries))
	for i, e := range entries {
		e.IsMember = members[e.ServerID]
		if !e.show && !e.IsMember {
			e.Hidden = true
			e.ServerID, e.Name, e.IconURL = "", "", nil
		}
		out[i] = e
	}
	return out
}
