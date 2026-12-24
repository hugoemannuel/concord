package apicredential

import (
	"context"
	"errors"
	"fmt"
	"time"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

const credentialColumns = `c.id::text, c.kind, c.user_id::text, c.client_id, c.name, c.scopes, c.created_at, c.last_used_at, c.expires_at`

func scanCredential(row pgx.CollectableRow) (Credential, error) {
	var c Credential
	err := row.Scan(&c.ID, &c.Kind, &c.UserID, &c.ClientID, &c.Name, &c.Scopes, &c.CreatedAt, &c.LastUsedAt, &c.ExpiresAt)
	return c, err
}

// live: a credencial ainda vale para a conta. Encerrar todas as sessões
// (token_version) derruba a pessoal e a de OAuth; a do bot não.
const live = `(c.expires_at IS NULL OR c.expires_at > now())
	AND (c.kind = 'bot' OR c.session_version = u.token_version)`

// usable: a conta da credencial está ativa e não suspensa (a do bot depende
// também do dono) e a credencial ainda vale.
const usable = `
	FROM api_credentials c JOIN users u ON u.id = c.user_id
	LEFT JOIN bots b ON b.user_id = c.user_id LEFT JOIN users o ON o.id = b.owner_id
	WHERE u.active AND u.suspended_at IS NULL AND NOT u.is_guest
	AND CASE WHEN c.kind = 'bot' THEN u.is_bot AND o.active AND o.suspended_at IS NULL ELSE NOT u.is_bot END
	AND ` + live

// Alive: a credencial com este id ainda vale.
func (r *Repository) Alive(ctx context.Context, id string) (bool, error) {
	var alive bool
	err := r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 `+usable+` AND c.id::text = $1)`, id).Scan(&alive)
	return alive, err
}

// FindByHash devolve a credencial que ainda vale (usable); ErrInvalid se não há.
func (r *Repository) FindByHash(ctx context.Context, hash []byte) (Credential, error) {
	rows, err := r.db.Query(ctx, `
SELECT `+credentialColumns+usable+` AND c.token_hash = $1`, hash)
	if err != nil {
		return Credential{}, fmt.Errorf("ler credencial: %w", err)
	}
	c, err := pgx.CollectExactlyOneRow(rows, scanCredential)
	if errors.Is(err, pgx.ErrNoRows) {
		return Credential{}, ErrInvalid
	}
	return c, err
}

// Insert grava a credencial. Na do bot, apaga a anterior na mesma transação; na
// pessoal, recusa com ErrTooMany acima de MaxPersonal.
func (r *Repository) Insert(ctx context.Context, in New, hash []byte) (Credential, error) {
	var created Credential
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		// Trava a conta: dois pedidos juntos não passam do limite nem dão dois tokens ao bot.
		var version int
		if err := tx.QueryRow(ctx, `SELECT token_version FROM users WHERE id = $1 FOR UPDATE`, in.UserID).Scan(&version); err != nil {
			return err
		}
		if err := makeRoom(ctx, tx, in); err != nil {
			return err
		}
		if err := checkGrant(ctx, tx, in, version); err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `
			INSERT INTO api_credentials AS c (kind, user_id, client_id, name, scopes, token_hash, session_version, expires_at, grant_id)
			VALUES ($1, $2, NULLIF($3, ''), $4, $5, $6, $7, $8, NULLIF($9, '')::uuid)
			RETURNING `+credentialColumns,
			string(in.Kind), in.UserID, in.ClientID, in.Name, in.Scopes, hash, version, in.ExpiresAt, in.GrantID)
		if err != nil {
			return err
		}
		created, err = pgx.CollectExactlyOneRow(rows, scanCredential)
		return err
	})
	return created, err
}

func makeRoom(ctx context.Context, tx pgx.Tx, in New) error {
	switch in.Kind {
	case authctx.Bot:
		_, err := tx.Exec(ctx, `DELETE FROM api_credentials WHERE user_id = $1 AND kind = 'bot'`, in.UserID)
		return err
	case authctx.Personal:
		var n int
		err := tx.QueryRow(ctx, `
			SELECT count(*) FROM api_credentials c JOIN users u ON u.id = c.user_id
			WHERE c.user_id = $1 AND c.kind = 'personal' AND `+live, in.UserID).Scan(&n)
		if err == nil && n >= MaxPersonal {
			return ErrTooMany
		}
		return err
	}
	return nil
}

// checkGrant: a autorização ainda existe e é da sessão de agora. Quem trocou a
// senha entre a renovação e este ponto não ganha um acesso novo sem querer.
func checkGrant(ctx context.Context, tx pgx.Tx, in New, version int) error {
	if in.GrantID == "" {
		return nil
	}
	var valid bool
	err := tx.QueryRow(ctx, `SELECT session_version = $3 FROM oauth_grants WHERE id = $1 AND user_id = $2 FOR KEY SHARE`, in.GrantID, in.UserID, version).Scan(&valid)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && !valid) {
		return ErrInvalid
	}
	return err
}

// List: as credenciais vivas da pessoa, da mais nova para a mais antiga.
func (r *Repository) List(ctx context.Context, userID string, kind authctx.Kind) ([]Credential, error) {
	rows, err := r.db.Query(ctx, `
		SELECT `+credentialColumns+`
		FROM api_credentials c JOIN users u ON u.id = c.user_id
		WHERE c.user_id = $1 AND c.kind = $2 AND `+live+`
		ORDER BY c.created_at DESC LIMIT 200`, userID, string(kind))
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, scanCredential)
}

// Delete apaga uma credencial da pessoa; false = não é dela ou não existe.
func (r *Repository) Delete(ctx context.Context, userID, id string) (bool, error) {
	tag, err := r.db.Exec(ctx, `DELETE FROM api_credentials WHERE user_id = $1 AND id::text = $2`, userID, id)
	return tag.RowsAffected() > 0, err
}

// DeleteClient apaga o acesso que a pessoa deu a um programa (OAuth).
func (r *Repository) DeleteClient(ctx context.Context, userID, clientID string) (bool, error) {
	tag, err := r.db.Exec(ctx, `DELETE FROM api_credentials WHERE user_id = $1 AND kind = 'oauth' AND client_id = $2`, userID, clientID)
	return tag.RowsAffected() > 0, err
}

// Touch grava o último uso, no máximo uma vez por every.
func (r *Repository) Touch(ctx context.Context, id string, every time.Duration) error {
	_, err := r.db.Exec(ctx, `
		UPDATE api_credentials SET last_used_at = now()
		WHERE id = $1 AND (last_used_at IS NULL OR last_used_at <= now() - make_interval(secs => $2))`, id, every.Seconds())
	return err
}

// DeleteDead apaga as que não voltam a valer: vencidas e as de sessões encerradas.
func (r *Repository) DeleteDead(ctx context.Context) (int64, error) {
	tag, err := r.db.Exec(ctx, `
		DELETE FROM api_credentials c USING users u
		WHERE u.id = c.user_id AND NOT (`+live+`)`)
	return tag.RowsAffected(), err
}
