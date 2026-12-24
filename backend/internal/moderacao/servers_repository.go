package moderacao

import (
	"context"
	"fmt"

	"gin-quickstart/backend/internal/permission"

	"github.com/jackc/pgx/v5"
)

// maxCandidates: quantos possíveis donos a tela oferece por servidor.
const maxCandidates = 50

// OwnedServers: os servidores da pessoa e quem pode ficar com cada um
// (administradores primeiro, depois os mais antigos).
func (r *Repository) OwnedServers(ctx context.Context, ownerID string) ([]OwnedServer, error) {
	rows, err := r.db.Query(ctx, `
		SELECT s.id, s.name, (
			SELECT count(*) FROM server_members m JOIN users u ON u.id = m.user_id WHERE m.server_id = s.id AND NOT u.is_bot)
		FROM servers s WHERE s.owner_id = $1 ORDER BY 3 DESC, s.name`, ownerID)
	if err != nil {
		return nil, fmt.Errorf("listar os servidores da pessoa: %w", err)
	}
	servers, err := pgx.AppendRows([]OwnedServer{}, rows, scanOwned)
	if err != nil {
		return nil, err
	}
	err = r.fillCandidates(ctx, servers, ownerID)
	return servers, err
}

func scanOwned(row pgx.CollectableRow) (OwnedServer, error) {
	var s OwnedServer
	err := row.Scan(&s.ID, &s.Name, &s.Members)
	return s, err
}

func (r *Repository) fillCandidates(ctx context.Context, servers []OwnedServer, ownerID string) error {
	for i := range servers {
		list, err := r.candidates(ctx, servers[i].ID, ownerID)
		if err != nil {
			return err
		}
		servers[i].Candidates = list
	}
	return nil
}

func (r *Repository) candidates(ctx context.Context, serverID, ownerID string) ([]Candidate, error) {
	rows, err := r.db.Query(ctx, `
		SELECT u.id, u.display_name, EXISTS (
			SELECT 1 FROM member_roles mr JOIN roles ro ON ro.id = mr.role_id
			WHERE mr.server_id = m.server_id AND mr.user_id = m.user_id AND ro.permissions & $3::bigint <> 0) AS admin
		FROM server_members m JOIN users u ON u.id = m.user_id
		WHERE m.server_id = $1 AND u.id <> $2 AND u.active AND NOT u.is_bot AND NOT u.is_guest AND u.suspended_at IS NULL
		ORDER BY admin DESC, m.joined_at, u.id LIMIT $4`, serverID, ownerID, permission.Administrator, maxCandidates)
	if err != nil {
		return nil, fmt.Errorf("listar possíveis donos: %w", err)
	}
	return pgx.AppendRows([]Candidate{}, rows, pgx.RowToStructByPos[Candidate])
}
