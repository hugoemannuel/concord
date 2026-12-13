package joinrequest

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

const requestColumns = `id, server_id, user_id, status, created_at`

func scanRequest(row pgx.Row) (*Request, error) {
	var r Request
	if err := row.Scan(&r.ID, &r.ServerID, &r.UserID, &r.Status, &r.CreatedAt); err != nil {
		return nil, err
	}
	return &r, nil
}

// FindPending devolve o pedido pendente de userID no servidor (nil se não há).
func (r *Repository) FindPending(ctx context.Context, serverID, userID string) (*Request, error) {
	req, err := scanRequest(r.db.QueryRow(ctx, `
		SELECT `+requestColumns+` FROM server_join_requests
		WHERE server_id = $1 AND user_id = $2 AND status = 'pending'`, serverID, userID))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("pedido pendente: %w", err)
	}
	return req, nil
}

// LastDeclinedAt devolve quando o último pedido de userID foi recusado (nil se nunca).
func (r *Repository) LastDeclinedAt(ctx context.Context, serverID, userID string) (*time.Time, error) {
	var at *time.Time
	err := r.db.QueryRow(ctx, `
		SELECT max(resolved_at) FROM server_join_requests
		WHERE server_id = $1 AND user_id = $2 AND status = 'declined'`, serverID, userID).Scan(&at)
	if err != nil {
		return nil, fmt.Errorf("última recusa: %w", err)
	}
	return at, nil
}

// Create abre um pedido pendente; se já existe um, devolve esse.
func (r *Repository) Create(ctx context.Context, serverID, userID string) (*Request, error) {
	if _, err := r.db.Exec(ctx, `
		INSERT INTO server_join_requests (server_id, user_id, status) VALUES ($1, $2, 'pending')
		ON CONFLICT (server_id, user_id) WHERE status = 'pending' DO NOTHING`, serverID, userID); err != nil {
		return nil, fmt.Errorf("criar pedido: %w", err)
	}
	req, err := r.FindPending(ctx, serverID, userID)
	if err == nil && req == nil {
		// Resolvido entre o INSERT e a leitura (aprovado ou recusado na hora).
		return nil, ErrNotPending
	}
	return req, err
}

// Cancel cancela o pendente de userID; false se não havia.
func (r *Repository) Cancel(ctx context.Context, serverID, userID string) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE server_join_requests SET status = 'cancelled', resolved_at = now(), resolved_by = $2
		WHERE server_id = $1 AND user_id = $2 AND status = 'pending'`, serverID, userID)
	if err != nil {
		return false, fmt.Errorf("cancelar pedido: %w", err)
	}
	return tag.RowsAffected() > 0, nil
}

// ListPending devolve os pendentes do servidor, o mais antigo primeiro.
func (r *Repository) ListPending(ctx context.Context, serverID string) ([]Pending, error) {
	rows, err := r.db.Query(ctx, `
		SELECT j.id, j.user_id, u.username, u.display_name, NULLIF(u.avatar_url, ''), j.created_at
		FROM server_join_requests j JOIN users u ON u.id = j.user_id
		WHERE j.server_id = $1 AND j.status = 'pending'
		ORDER BY j.created_at ASC, j.id ASC`, serverID)
	if err != nil {
		return nil, fmt.Errorf("pedidos pendentes: %w", err)
	}
	out, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Pending, error) {
		var p Pending
		err := row.Scan(&p.ID, &p.UserID, &p.Username, &p.DisplayName, &p.AvatarURL, &p.CreatedAt)
		return p, err
	})
	if err != nil {
		return nil, fmt.Errorf("pedidos pendentes: %w", err)
	}
	return out, nil
}

// FindByID devolve o pedido (ErrNotFound se não existe).
func (r *Repository) FindByID(ctx context.Context, id string) (*Request, error) {
	req, err := scanRequest(r.db.QueryRow(ctx, `
		SELECT `+requestColumns+` FROM server_join_requests WHERE id = $1`, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("pedido: %w", err)
	}
	return req, nil
}

// Resolve muda um pedido pendente para status; false se ele já não estava
// pendente (outro admin resolveu antes, ou a pessoa cancelou).
func (r *Repository) Resolve(ctx context.Context, id, status, actorID string) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE server_join_requests SET status = $2, resolved_at = now(), resolved_by = $3
		WHERE id = $1 AND status = 'pending'`, id, status, actorID)
	if err != nil {
		return false, fmt.Errorf("resolver pedido: %w", err)
	}
	return tag.RowsAffected() > 0, nil
}

// Reopen devolve para pendente um pedido aprovado cuja entrada falhou (erro
// do banco no meio do caminho): sem isso ele sumiria da lista sem a pessoa entrar.
func (r *Repository) Reopen(ctx context.Context, id string) error {
	if _, err := r.db.Exec(ctx, `
		UPDATE server_join_requests SET status = 'pending', resolved_at = NULL, resolved_by = NULL
		WHERE id = $1 AND status = 'approved'`, id); err != nil {
		return fmt.Errorf("reabrir pedido: %w", err)
	}
	return nil
}

// Decline marca como recusado um pedido já aprovado que não pôde entrar
// (banido entre o pedido e a aprovação).
func (r *Repository) Decline(ctx context.Context, id, actorID string) error {
	if _, err := r.db.Exec(ctx, `
		UPDATE server_join_requests SET status = 'declined', resolved_at = now(), resolved_by = $2
		WHERE id = $1`, id, actorID); err != nil {
		return fmt.Errorf("recusar pedido: %w", err)
	}
	return nil
}
