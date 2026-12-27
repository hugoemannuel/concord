package serverranking

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrServerNotFound = errors.New("server not found")

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// Entra no rank quem já tem XP. Ordem: XP e, no empate, quem chegou àquele XP
// primeiro (updated_at); o id deixa a ordem estável. Mesma ideia do rank de
// pessoas (internal/level/ranking_repository.go). O servidor oficial tem nível, mas
// fica fora: todo mundo está nele (ADR 0142).
const (
	rankedFilter = `l.xp > 0 AND NOT EXISTS (SELECT 1 FROM servers o WHERE o.id = l.server_id AND o.official)`
	rankedOrder  = `l.xp DESC, l.updated_at ASC, l.server_id ASC`
)

// TopServers devolve os `limit` servidores com mais XP, sem Position e Level.
func (r *Repository) TopServers(ctx context.Context, limit int) ([]Entry, error) {
	rows, err := r.db.Query(ctx, `
		SELECT s.id, s.name, NULLIF(s.icon_url, ''), s.show_in_ranking, l.xp,
		       (SELECT COUNT(*) FROM server_members m JOIN users u ON u.id = m.user_id
		        WHERE m.server_id = s.id AND NOT u.is_bot)
		FROM server_levels l
		JOIN servers s ON s.id = l.server_id
		WHERE `+rankedFilter+`
		ORDER BY `+rankedOrder+`
		LIMIT $1`, limit)
	if err != nil {
		return nil, fmt.Errorf("top de servidores: %w", err)
	}
	out, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Entry, error) {
		var e Entry
		err := row.Scan(&e.ServerID, &e.Name, &e.IconURL, &e.show, &e.XP, &e.MemberCount)
		return e, err
	})
	if err != nil {
		return nil, fmt.Errorf("top de servidores: %w", err)
	}
	return out, nil
}

// MineOf devolve a posição de cada servidor de userID que entra no rank, pela
// mesma ordem de TopServers. Sem Level.
func (r *Repository) MineOf(ctx context.Context, userID string) ([]Mine, error) {
	rows, err := r.db.Query(ctx, `
		WITH ranked AS (
			SELECT l.server_id, l.xp, ROW_NUMBER() OVER (ORDER BY `+rankedOrder+`) AS position
			FROM server_levels l
			WHERE `+rankedFilter+`
		)
		SELECT s.id, s.name, NULLIF(s.icon_url, ''), ranked.position, ranked.xp
		FROM ranked
		JOIN servers s ON s.id = ranked.server_id
		JOIN server_members m ON m.server_id = s.id AND m.user_id = $1::uuid
		ORDER BY ranked.position`, userID)
	if err != nil {
		return nil, fmt.Errorf("meus servidores no rank: %w", err)
	}
	out, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Mine, error) {
		var m Mine
		err := row.Scan(&m.ServerID, &m.Name, &m.IconURL, &m.Position, &m.XP)
		return m, err
	})
	if err != nil {
		return nil, fmt.Errorf("meus servidores no rank: %w", err)
	}
	return out, nil
}

// MembersAmong diz de quais serverIDs userID é membro (só os true entram).
func (r *Repository) MembersAmong(ctx context.Context, userID string, serverIDs []string) (map[string]bool, error) {
	out := map[string]bool{}
	if len(serverIDs) == 0 {
		return out, nil
	}
	rows, err := r.db.Query(ctx, `
		SELECT server_id::text FROM server_members
		WHERE user_id = $1::uuid AND server_id = ANY($2::uuid[])`, userID, serverIDs)
	if err != nil {
		return nil, fmt.Errorf("membro dos servidores do rank: %w", err)
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, fmt.Errorf("membro dos servidores do rank: %w", err)
	}
	for _, id := range ids {
		out[id] = true
	}
	return out, nil
}

// ShowInRanking lê a opção do servidor.
func (r *Repository) ShowInRanking(ctx context.Context, serverID string) (bool, error) {
	var show bool
	err := r.db.QueryRow(ctx, `SELECT show_in_ranking FROM servers WHERE id = $1`, serverID).Scan(&show)
	return show, notFound(err, "ler visibilidade no rank")
}

// SetShowInRanking grava a opção e devolve o valor de antes e o nome do
// servidor (para o registro de auditoria).
func (r *Repository) SetShowInRanking(ctx context.Context, serverID string, show bool) (bool, string, error) {
	var before bool
	var name string
	err := r.db.QueryRow(ctx, `
		UPDATE servers s SET show_in_ranking = $2
		FROM (SELECT show_in_ranking FROM servers WHERE id = $1 FOR UPDATE) prev
		WHERE s.id = $1
		RETURNING prev.show_in_ranking, s.name`, serverID, show).Scan(&before, &name)
	return before, name, notFound(err, "gravar visibilidade no rank")
}

func notFound(err error, what string) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrServerNotFound
	}
	if err != nil {
		return fmt.Errorf("%s: %w", what, err)
	}
	return nil
}
