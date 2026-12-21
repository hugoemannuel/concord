package invitelink

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// nameRow é a linha do servidor em server_invite_names.
type nameRow struct {
	name          string
	windowStarted time.Time
	windowChanges int
}

// view: o que a tela mostra, com a janela de trocas já conferida.
func (n nameRow) view(now time.Time) Name {
	v := Name{Name: n.name, ChangesLeft: MaxNameChanges - n.changes(now)}
	if v.ChangesLeft <= 0 {
		retry := n.windowStarted.Add(NameWindow)
		v.ChangesLeft, v.RetryAt = 0, &retry
	}
	return v
}

// changes: as trocas dentro da janela (vencida, começa do zero).
func (n nameRow) changes(now time.Time) int {
	if !now.Before(n.windowStarted.Add(NameWindow)) {
		return 0
	}
	return n.windowChanges
}

// count soma uma troca, abrindo janela nova se a antiga venceu.
func (n nameRow) count(now time.Time) nameRow {
	if n.changes(now) == 0 {
		return nameRow{name: n.name, windowStarted: now, windowChanges: 1}
	}
	n.windowChanges++
	return n
}

type queryer interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

func readName(ctx context.Context, q queryer, serverID string) (nameRow, error) {
	var row nameRow
	err := q.QueryRow(ctx, `
		SELECT COALESCE(name, ''), window_started_at, window_changes FROM server_invite_names WHERE server_id = $1`,
		serverID).Scan(&row.name, &row.windowStarted, &row.windowChanges)
	if errors.Is(err, pgx.ErrNoRows) {
		return nameRow{}, nil
	}
	return row, err
}

// Name: o link próprio do servidor (vazio se não tem).
func (r *Repository) Name(ctx context.Context, serverID string) (nameRow, error) {
	return readName(ctx, r.db, serverID)
}

// nameTakenSQL: o código é de um convite de qualquer servidor ou do link próprio
// de outro, ou já foi um convite (o link antigo não pode abrir outro servidor).
const nameTakenSQL = `
	SELECT EXISTS (SELECT 1 FROM servers WHERE invite_code = $1)
		OR EXISTS (SELECT 1 FROM server_invite_links WHERE code = $1)
		OR EXISTS (SELECT 1 FROM retired_invite_codes WHERE code = $1)
		OR EXISTS (SELECT 1 FROM server_invite_names WHERE code = $1 AND server_id <> $2)`

func codeTaken(ctx context.Context, q queryer, serverID, code string) (bool, error) {
	if looksLikeOldCode(code) {
		return true, nil
	}
	var taken bool
	err := q.QueryRow(ctx, nameTakenSQL, code, serverID).Scan(&taken)
	return taken, err
}

// NameTaken: o nome não está livre para este servidor.
func (r *Repository) NameTaken(ctx context.Context, serverID, name string) (bool, error) {
	return codeTaken(ctx, r.db, serverID, CodeOf(name))
}

// SetName troca o nome (ErrNameTaken, ErrTooManyChanges) e devolve o de antes.
// Escolher o que já está em uso não conta como troca.
func (r *Repository) SetName(ctx context.Context, serverID, name string, now time.Time) (before string, after nameRow, err error) {
	err = pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if err := lockServer(ctx, tx, serverID); err != nil {
			return err
		}
		row, err := readName(ctx, tx, serverID)
		if err != nil {
			return err
		}
		before, after = row.name, row
		if row.name == name {
			return nil
		}
		if row.changes(now) >= MaxNameChanges {
			return ErrTooManyChanges
		}
		taken, err := codeTaken(ctx, tx, serverID, CodeOf(name))
		if err != nil {
			return err
		}
		if taken {
			return ErrNameTaken
		}
		after = row.count(now)
		after.name = name
		return saveName(ctx, tx, serverID, after)
	})
	return before, after, err
}

func saveName(ctx context.Context, tx pgx.Tx, serverID string, row nameRow) error {
	_, err := tx.Exec(ctx, `
		INSERT INTO server_invite_names (server_id, name, code, window_started_at, window_changes)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (server_id) DO UPDATE SET name = EXCLUDED.name, code = EXCLUDED.code,
			window_started_at = EXCLUDED.window_started_at, window_changes = EXCLUDED.window_changes, updated_at = NOW()`,
		serverID, row.name, CodeOf(row.name), row.windowStarted, row.windowChanges)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return ErrNameTaken // outro servidor pegou no mesmo instante
	}
	return err
}

// ClearName tira o nome, que fica livre na hora, e devolve o que era ("" se não
// tinha). A contagem de trocas fica.
func (r *Repository) ClearName(ctx context.Context, serverID string) (string, error) {
	var before string
	err := r.db.QueryRow(ctx, `
		WITH old AS (SELECT name FROM server_invite_names WHERE server_id = $1 AND name IS NOT NULL FOR UPDATE)
		UPDATE server_invite_names n SET name = NULL, code = NULL, updated_at = NOW()
		FROM old WHERE n.server_id = $1 RETURNING old.name`, serverID).Scan(&before)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	return before, err
}
