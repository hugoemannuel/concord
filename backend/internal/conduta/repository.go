package conduta

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// proofIDsSQL: as provas do registro r, na ordem em que foram anexadas.
const proofIDsSQL = `COALESCE((SELECT array_agg(p.id::text ORDER BY p.position) FROM conduct_proofs p WHERE p.record_id = r.id), '{}')`

// Create grava o registro e as provas numa transação.
func (r *Repository) Create(ctx context.Context, rec NewRecord) (string, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx)

	var id string
	if err := tx.QueryRow(ctx, `
		INSERT INTO conduct_records (user_id, server_id, action, reason, created_by)
		VALUES ($1, $2, $3, $4, $5) RETURNING id::text`,
		rec.UserID, rec.ServerID, rec.Action, rec.Reason, rec.CreatedBy).Scan(&id); err != nil {
		return "", fmt.Errorf("gravar registro: %w", err)
	}
	for i, proof := range rec.ProofIDs {
		if _, err := tx.Exec(ctx, `INSERT INTO conduct_proofs (id, record_id, position) VALUES ($1, $2, $3)`, proof, id, i); err != nil {
			return "", fmt.Errorf("gravar prova: %w", err)
		}
	}
	return id, tx.Commit(ctx)
}

// ListByServer: os registros que o servidor fez, do mais novo ao mais velho.
func (r *Repository) ListByServer(ctx context.Context, serverID string, limit int) ([]ServerRecord, error) {
	rows, err := r.db.Query(ctx, `
		SELECT r.id::text, r.user_id::text, u.username, u.display_name, u.avatar_url,
			r.action, r.reason, r.created_at, r.hidden_at IS NOT NULL, `+proofIDsSQL+`
		FROM conduct_records r JOIN users u ON u.id = r.user_id
		WHERE r.server_id = $1
		ORDER BY r.created_at DESC LIMIT $2`, serverID, limit)
	if err != nil {
		return nil, fmt.Errorf("registros do servidor: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (ServerRecord, error) {
		var s ServerRecord
		err := row.Scan(&s.ID, &s.UserID, &s.Username, &s.DisplayName, &s.AvatarURL,
			&s.Action, &s.Reason, &s.CreatedAt, &s.Hidden, &s.ProofIDs)
		return s, err
	})
}

// ListVisibleByUser: os registros não ocultos da pessoa, com o servidor que registrou.
func (r *Repository) ListVisibleByUser(ctx context.Context, userID string, limit int) ([]HistoryEntry, error) {
	rows, err := r.db.Query(ctx, `
		SELECT r.id::text, r.action, r.reason, r.created_at, s.id::text, s.name,
			NULLIF(s.icon_url, ''), `+proofIDsSQL+`
		FROM conduct_records r JOIN servers s ON s.id = r.server_id
		WHERE r.user_id = $1 AND r.hidden_at IS NULL
		ORDER BY r.created_at DESC LIMIT $2`, userID, limit)
	if err != nil {
		return nil, fmt.Errorf("histórico da pessoa: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (HistoryEntry, error) {
		var h HistoryEntry
		err := row.Scan(&h.ID, &h.Action, &h.Reason, &h.CreatedAt, &h.ServerID, &h.ServerName, &h.ServerIcon, &h.ProofIDs)
		return h, err
	})
}

// CountVisible: quantos registros não ocultos cada pessoa tem (só quem tem algum).
func (r *Repository) CountVisible(ctx context.Context, userIDs []string) (map[string]int, error) {
	rows, err := r.db.Query(ctx, `
		SELECT user_id::text, count(*) FROM conduct_records
		WHERE user_id = ANY($1::uuid[]) AND hidden_at IS NULL
		GROUP BY user_id`, userIDs)
	if err != nil {
		return nil, fmt.Errorf("contar registros: %w", err)
	}
	defer rows.Close()
	counts := map[string]int{}
	for rows.Next() {
		var id string
		var n int
		if err := rows.Scan(&id, &n); err != nil {
			return nil, err
		}
		counts[id] = n
	}
	return counts, rows.Err()
}

// Find devolve o registro (ErrNotFound se não existe).
func (r *Repository) Find(ctx context.Context, id string) (*Record, error) {
	var rec Record
	err := r.db.QueryRow(ctx, `
		SELECT r.id::text, r.user_id::text, r.server_id::text, r.action, r.hidden_at IS NOT NULL, `+proofIDsSQL+`
		FROM conduct_records r WHERE r.id = $1`, id).
		Scan(&rec.ID, &rec.UserID, &rec.ServerID, &rec.Action, &rec.Hidden, &rec.ProofIDs)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("registro: %w", err)
	}
	return &rec, nil
}

// Delete apaga o registro (as provas vão junto pela cascata).
func (r *Repository) Delete(ctx context.Context, id string) error {
	if _, err := r.db.Exec(ctx, `DELETE FROM conduct_records WHERE id = $1`, id); err != nil {
		return fmt.Errorf("retirar registro: %w", err)
	}
	return nil
}

// Hide marca o registro como oculto; false se ele não existe.
func (r *Repository) Hide(ctx context.Context, id, by string) (bool, error) {
	tag, err := r.db.Exec(ctx, `
		UPDATE conduct_records SET hidden_at = COALESCE(hidden_at, now()), hidden_by = COALESCE(hidden_by, $2)
		WHERE id = $1`, id, by)
	if err != nil {
		return false, fmt.Errorf("ocultar registro: %w", err)
	}
	return tag.RowsAffected() > 0, nil
}

// ProofOwner diz de que registro é a prova (ErrNotFound se não existe).
func (r *Repository) ProofOwner(ctx context.Context, proofID string) (*ProofOwner, error) {
	var o ProofOwner
	err := r.db.QueryRow(ctx, `
		SELECT r.id::text, r.user_id::text, r.server_id::text, r.hidden_at IS NOT NULL
		FROM conduct_proofs p JOIN conduct_records r ON r.id = p.record_id
		WHERE p.id = $1`, proofID).Scan(&o.RecordID, &o.UserID, &o.ServerID, &o.Hidden)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("dono da prova: %w", err)
	}
	return &o, nil
}

// ProofIDs: todas as provas gravadas (a faxina apaga do disco as que não estão aqui).
func (r *Repository) ProofIDs(ctx context.Context) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT id::text FROM conduct_proofs`)
	if err != nil {
		return nil, fmt.Errorf("provas gravadas: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
