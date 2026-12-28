package main

import (
	"context"
	"strings"

	"gin-quickstart/backend/internal/report"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/serverprofile"
	"gin-quickstart/backend/internal/serverranking"
)

// reportServers: o servidor denunciado, como quem denuncia o vê. A regra é a do
// cartão (membro, convidado ou perfil aberto); com o perfil privado, vale o que
// o rank já mostra a todos, que é o nome e a imagem.
type reportServers struct {
	servers *server.Repository
	cards   *serverprofile.Service
	ranking *serverranking.Service
}

func (a *app) reportServers() reportServers {
	return reportServers{
		servers: server.ServerRepository(a.db),
		cards:   serverprofile.NewService(serverprofile.NewRepository(a.db), nil, nil),
		ranking: a.serverRanking,
	}
}

func (r reportServers) FindVisible(ctx context.Context, serverID, viewerID string) (*report.ServerData, error) {
	srv, err := r.servers.FindByID(ctx, serverID)
	if err := notFoundOrErr(err); err != nil {
		return nil, err
	}
	card, err := r.cards.Card(ctx, serverID, viewerID, "")
	if err != nil {
		return nil, err
	}
	if !card.Locked {
		return &report.ServerData{OwnerID: srv.OwnerID, Snapshot: toServerSnapshot(card)}, nil
	}
	listed, err := r.ranking.Listed(ctx, serverID)
	if err != nil {
		return nil, err
	}
	if !listed {
		return nil, report.ErrNotFound
	}
	return &report.ServerData{OwnerID: srv.OwnerID, Snapshot: report.ServerSnapshot{
		ServerID: serverID, Name: srv.Name, IconURL: srv.IconURL, Limited: true,
	}}, nil
}

func toServerSnapshot(card *serverprofile.Card) report.ServerSnapshot {
	out := report.ServerSnapshot{
		ServerID:    card.ServerID,
		Name:        card.Name,
		BannerURL:   card.Profile.Banner.Image,
		StripURL:    card.Profile.Strip.Image,
		ThemeURL:    card.Profile.Theme.Image,
		Description: card.Profile.Description,
		MemberCount: card.MemberCount,
		CreatedAt:   card.CreatedAt,
	}
	if card.IconURL != nil {
		out.IconURL = *card.IconURL
	}
	if card.Profile.Tag != nil {
		out.Tag = card.Profile.Tag.Name
	}
	for _, t := range card.Profile.Traits {
		out.Traits = append(out.Traits, strings.TrimSpace(t.Emoji+" "+t.Text))
	}
	for _, g := range card.Profile.Games {
		out.Games = append(out.Games, g.Name)
	}
	return out
}
