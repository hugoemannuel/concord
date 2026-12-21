package invitelink

import (
	"context"
	"errors"
	"time"

	"gin-quickstart/backend/internal/server"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository: o SQL dos convites com validade e a busca de um código; o do nome
// fica em name_repository.go.
type Repository struct {
	db *pgxpool.Pool
}

// O server resolve códigos e gasta usos direto no banco.
var _ server.InviteLinks = (*Repository)(nil)

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// activeLink: ainda dá para entrar por ele.
const activeLink = `(l.expires_at IS NULL OR l.expires_at > NOW()) AND (l.max_uses = 0 OR l.uses < l.max_uses)`

// lockServer enfileira quem mexe nos convites do mesmo servidor até o fim da
// transação (sem travar a entrada de membros, que só lê a chave).
func lockServer(ctx context.Context, tx pgx.Tx, serverID string) error {
	_, err := tx.Exec(ctx, `SELECT 1 FROM servers WHERE id = $1 FOR NO KEY UPDATE`, serverID)
	return err
}

// CreateLink grava o convite (ErrTooManyLinks se o servidor já está no teto).
func (r *Repository) CreateLink(ctx context.Context, serverID string, link *Link) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if err := lockServer(ctx, tx, serverID); err != nil {
			return err
		}
		var active int
		if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM server_invite_links l WHERE l.server_id = $1 AND `+activeLink, serverID).Scan(&active); err != nil {
			return err
		}
		if active >= MaxActiveLinks {
			return ErrTooManyLinks
		}
		return tx.QueryRow(ctx, `
			INSERT INTO server_invite_links (id, code, server_id, created_by, max_uses, expires_at)
			VALUES ($1, $2, $3, $4, $5, $6) RETURNING created_at`,
			link.ID, link.Code, serverID, link.CreatedBy, link.MaxUses, link.ExpiresAt,
		).Scan(&link.CreatedAt)
	})
}

// ActiveLinks: os convites que ainda valem, do mais novo para o mais velho.
// creatorID vazio = os de todo mundo.
func (r *Repository) ActiveLinks(ctx context.Context, serverID, creatorID string) ([]Link, error) {
	rows, err := r.db.Query(ctx, `
		SELECT l.id::text, l.code, l.created_by::text, COALESCE(NULLIF(u.display_name, ''), u.username),
			l.max_uses, l.uses, l.expires_at, l.created_at
		FROM server_invite_links l JOIN users u ON u.id = l.created_by
		WHERE l.server_id = $1 AND ($2 = '' OR l.created_by::text = $2) AND `+activeLink+`
		ORDER BY l.created_at DESC, l.id
		LIMIT $3`, serverID, creatorID, MaxActiveLinks)
	if err != nil {
		return nil, err
	}
	links, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Link])
	if links == nil {
		links = []Link{}
	}
	return links, err
}

// DeleteLink revoga o convite do servidor; creatorID vazio = de qualquer pessoa
// (ErrLinkNotFound se não achou).
func (r *Repository) DeleteLink(ctx context.Context, serverID, linkID, creatorID string) error {
	tag, err := r.db.Exec(ctx, `
		DELETE FROM server_invite_links
		WHERE id = $1 AND server_id = $2 AND ($3 = '' OR created_by::text = $3)`, linkID, serverID, creatorID)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrLinkNotFound
	}
	return err
}

// DeleteStale apaga os convites que venceram ou esgotaram antes de before.
func (r *Repository) DeleteStale(ctx context.Context, before time.Time) (int64, error) {
	tag, err := r.db.Exec(ctx, `
		DELETE FROM server_invite_links
		WHERE expires_at < $1 OR (max_uses > 0 AND uses >= max_uses AND last_used_at < $1)`, before)
	return tag.RowsAffected(), err
}

// Resolve acha o servidor de um código: convite com validade e, depois, link
// próprio.
func (r *Repository) Resolve(ctx context.Context, code string) (server.InviteTarget, error) {
	var target server.InviteTarget
	var expired, exhausted bool
	err := r.db.QueryRow(ctx, `
		SELECT server_id, link_id, expires_at, expired, exhausted FROM (
			SELECT l.server_id::text, l.id::text AS link_id, l.expires_at,
				COALESCE(l.expires_at <= NOW(), FALSE) AS expired,
				(l.max_uses > 0 AND l.uses >= l.max_uses) AS exhausted, 0 AS priority
			FROM server_invite_links l WHERE l.code = $1
			UNION ALL
			SELECT n.server_id::text, '', NULL, FALSE, FALSE, 1 FROM server_invite_names n WHERE n.code = $1
		) found ORDER BY priority LIMIT 1`, code,
	).Scan(&target.ServerID, &target.LinkID, &target.ExpiresAt, &expired, &exhausted)
	if errors.Is(err, pgx.ErrNoRows) {
		return target, server.ErrInvalidCode
	}
	if err != nil {
		return target, err
	}
	return target, refusal(expired, exhausted)
}

func refusal(expired, exhausted bool) error {
	switch {
	case expired:
		return server.ErrInviteExpired
	case exhausted:
		return server.ErrInviteExhausted
	}
	return nil
}

// Spend gasta um uso. Quem espera a trava da linha confere o limite de novo
// depois dela: um convite de 1 uso serve a uma pessoa só.
func (r *Repository) Spend(ctx context.Context, tx pgx.Tx, linkID string) error {
	tag, err := tx.Exec(ctx, `
		UPDATE server_invite_links l SET uses = l.uses + 1, last_used_at = NOW()
		WHERE l.id = $1 AND `+activeLink, linkID)
	if err != nil || tag.RowsAffected() == 1 {
		return err
	}
	var expired bool
	err = tx.QueryRow(ctx, `SELECT COALESCE(expires_at <= NOW(), FALSE) FROM server_invite_links WHERE id = $1`, linkID).Scan(&expired)
	if errors.Is(err, pgx.ErrNoRows) {
		return server.ErrInvalidCode // revogado agora
	}
	if err != nil {
		return err
	}
	return refusal(expired, true)
}

// CodeInUse: o código já é, ou já foi, de um convite, ou é de um link próprio.
func (r *Repository) CodeInUse(ctx context.Context, code string) (bool, error) {
	var used bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM server_invite_links WHERE code = $1)
			OR EXISTS (SELECT 1 FROM retired_invite_codes WHERE code = $1)
			OR EXISTS (SELECT 1 FROM server_invite_names WHERE code = $1)`, code).Scan(&used)
	return used, err
}
