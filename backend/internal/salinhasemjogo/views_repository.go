package salinhasemjogo

import (
	"context"
	"fmt"
)

// Views monta as partidas como o app recebe: nome e ícone dos servidores, nome
// do canal e quem está em cada lugar. Três consultas para a lista inteira.
func (r *Repository) Views(ctx context.Context, matches []Match) ([]MatchView, error) {
	out := make([]MatchView, 0, len(matches))
	if len(matches) == 0 {
		return out, nil
	}
	ids, serverIDs, channelIDs := matchKeys(matches)
	servers, err := r.serverRefs(ctx, serverIDs)
	if err != nil {
		return nil, err
	}
	channels, err := r.channelNames(ctx, channelIDs)
	if err != nil {
		return nil, err
	}
	seats, err := r.seatViews(ctx, ids)
	if err != nil {
		return nil, err
	}
	for _, m := range matches {
		out = append(out, buildView(m, servers, channels[m.ChannelID], seats[m.ID]))
	}
	return out, nil
}

func buildView(m Match, servers map[string]ServerRef, channel string, seats []SeatView) MatchView {
	v := MatchView{
		ID: m.ID, Kind: m.Kind, Audience: m.Audience, Server: servers[m.ServerID], ChannelID: m.ChannelID, ChannelName: channel,
		CreatedBy: m.CreatedBy, Game: m.Game, Note: m.Note, StartsAt: m.StartsAt, TeamSize: m.TeamSize,
		Status: m.Status, Seats: seats,
	}
	if v.Seats == nil {
		v.Seats = []SeatView{}
	}
	if m.ChallengerServerID != nil {
		ref := servers[*m.ChallengerServerID]
		v.Challenger = &ref
	}
	return v
}

func matchKeys(matches []Match) (ids, servers, channels []string) {
	for _, m := range matches {
		ids = append(ids, m.ID)
		servers = append(servers, m.ServerID)
		channels = append(channels, m.ChannelID)
		if m.ChallengerServerID != nil {
			servers = append(servers, *m.ChallengerServerID)
		}
	}
	return ids, servers, channels
}

func (r *Repository) serverRefs(ctx context.Context, ids []string) (map[string]ServerRef, error) {
	rows, err := r.db.Query(ctx, `SELECT id, name, NULLIF(icon_url, '') FROM servers WHERE id = ANY($1)`, ids)
	if err != nil {
		return nil, fmt.Errorf("servidores: %w", err)
	}
	defer rows.Close()
	out := map[string]ServerRef{}
	for rows.Next() {
		var s ServerRef
		if err := rows.Scan(&s.ID, &s.Name, &s.IconURL); err != nil {
			return nil, err
		}
		out[s.ID] = s
	}
	return out, rows.Err()
}

func (r *Repository) channelNames(ctx context.Context, ids []string) (map[string]string, error) {
	rows, err := r.db.Query(ctx, `SELECT id, name FROM channels WHERE id = ANY($1)`, ids)
	if err != nil {
		return nil, fmt.Errorf("canais: %w", err)
	}
	defer rows.Close()
	out := map[string]string{}
	for rows.Next() {
		var id, name string
		if err := rows.Scan(&id, &name); err != nil {
			return nil, err
		}
		out[id] = name
	}
	return out, rows.Err()
}

func (r *Repository) seatViews(ctx context.Context, matchIDs []string) (map[string][]SeatView, error) {
	rows, err := r.db.Query(ctx, `
		SELECT st.match_id, st.side, st.position, st.user_id, COALESCE(u.display_name, ''), u.avatar_url, st.placeholder
		FROM sej_seats st LEFT JOIN users u ON u.id = st.user_id
		WHERE st.match_id = ANY($1) ORDER BY st.match_id, st.side, st.position`, matchIDs)
	if err != nil {
		return nil, fmt.Errorf("lugares: %w", err)
	}
	defer rows.Close()
	out := map[string][]SeatView{}
	for rows.Next() {
		var matchID string
		var s SeatView
		if err := rows.Scan(&matchID, &s.Side, &s.Position, &s.UserID, &s.DisplayName, &s.AvatarURL, &s.Placeholder); err != nil {
			return nil, err
		}
		out[matchID] = append(out[matchID], s)
	}
	return out, rows.Err()
}

// ServerName: o nome do servidor (para as DMs).
func (r *Repository) ServerName(ctx context.Context, serverID string) (string, error) {
	var name string
	err := r.db.QueryRow(ctx, `SELECT name FROM servers WHERE id = $1`, serverID).Scan(&name)
	return name, err
}
