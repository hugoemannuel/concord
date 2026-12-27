package serverranking

import "gin-quickstart/backend/internal/serverprofile"

// forViewer devolve uma cópia das linhas do jeito que quem pede pode ver:
// servidor que escolheu ocultar aparece sem id, nome e ícone para quem não é
// membro (o id também sai, para o rank não virar atalho até o servidor).
// members: os servidores da página de que quem pede é membro. banners: os de quem
// tem banner; perfil privado só mostra para membro, como no cartão do servidor.
func forViewer(entries []Entry, members map[string]bool, banners map[string]serverprofile.ServerBanner) []Entry {
	out := make([]Entry, len(entries))
	for i, e := range entries {
		e.IsMember = members[e.ServerID]
		if !e.show && !e.IsMember {
			e.Hidden = true
			e.ServerID, e.Name, e.IconURL = "", "", nil
		} else if b, ok := banners[e.ServerID]; ok && (!b.Private || e.IsMember) {
			e.Banner = &b.Art
		}
		out[i] = e
	}
	return out
}
