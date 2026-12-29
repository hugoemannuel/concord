package oficial

import (
	"context"
	"errors"
	"fmt"

	"gin-quickstart/backend/internal/serverlevel"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// ServerID é o servidor oficial ("" = não há).
func (r *Repository) ServerID(ctx context.Context) (string, error) {
	var id string
	err := r.db.QueryRow(ctx, `SELECT id::text FROM servers WHERE official`).Scan(&id)
	return id, ignoreMissing(err, "servidor oficial")
}

// View: nil = não há servidor oficial.
func (r *Repository) View(ctx context.Context, userID string) (*View, error) {
	var v View
	var xp int64
	var seen bool
	err := r.db.QueryRow(ctx, `
		SELECT s.id::text, s.name, NULLIF(s.icon_url, ''), COALESCE(l.xp, 0),
			(SELECT COUNT(*) FROM server_members m JOIN users u ON u.id = m.user_id WHERE m.server_id = s.id AND NOT u.is_bot),
			EXISTS (SELECT 1 FROM server_members m WHERE m.server_id = s.id AND m.user_id = $1::uuid),
			EXISTS (SELECT 1 FROM official_server_intros i WHERE i.user_id = $1::uuid)
		FROM servers s
		LEFT JOIN server_levels l ON l.server_id = s.id
		WHERE s.official`, userID).Scan(&v.ServerID, &v.Name, &v.IconURL, &xp, &v.MemberCount, &v.IsMember, &seen)
	if err != nil {
		return nil, ignoreMissing(err, "ler o servidor oficial")
	}
	v.Level, _, _ = serverlevel.FromXP(xp)
	v.IntroPending = v.IsMember && !seen
	return &v, nil
}

// MarkSeen grava que a pessoa respondeu à janela; false = já tinha respondido.
func (r *Repository) MarkSeen(ctx context.Context, userID string) (bool, error) {
	tag, err := r.db.Exec(ctx, `INSERT INTO official_server_intros (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, userID)
	if err != nil {
		return false, fmt.Errorf("janela do servidor oficial: %w", err)
	}
	return tag.RowsAffected() > 0, nil
}

// MarkArrived é o MarkSeen de quem entrou num servidor: só vale se for o oficial.
func (r *Repository) MarkArrived(ctx context.Context, serverID, userID string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO official_server_intros (user_id)
		SELECT $2::uuid FROM servers WHERE id = $1 AND official
		ON CONFLICT DO NOTHING`, serverID, userID)
	if err != nil {
		return fmt.Errorf("entrada no servidor oficial: %w", err)
	}
	return nil
}

// OnlyMentions: o servidor começa avisando só menções, porque ninguém pediu para
// estar nele. Quem já escolheu outra coisa fica como está.
func (r *Repository) OnlyMentions(ctx context.Context, serverID, userID string) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO server_notification_settings (user_id, server_id, level) VALUES ($1, $2, 'mentions')
		ON CONFLICT DO NOTHING`, userID, serverID)
	if err != nil {
		return fmt.Errorf("notificações do servidor oficial: %w", err)
	}
	return nil
}

// IsOwner: userID é o admin, a conta dona do servidor oficial.
func (r *Repository) IsOwner(ctx context.Context, userID string) (bool, error) {
	var is bool
	if err := r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM servers WHERE official AND owner_id = $1)`, userID).Scan(&is); err != nil {
		return false, fmt.Errorf("dono do servidor oficial: %w", err)
	}
	return is, nil
}

// WroteToOwner: userID já mandou mensagem direta para ownerID.
func (r *Repository) WroteToOwner(ctx context.Context, ownerID, userID string) (bool, error) {
	var wrote bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (SELECT 1 FROM conversations c JOIN messages m ON m.conversation_id = c.id AND m.author_id = $2::uuid
		WHERE c.user_a_id = LEAST($1::uuid, $2::uuid) AND c.user_b_id = GREATEST($1::uuid, $2::uuid))`, ownerID, userID).Scan(&wrote)
	if err != nil {
		return false, fmt.Errorf("conversa com o dono do servidor oficial: %w", err)
	}
	return wrote, nil
}

func ignoreMissing(err error, what string) error {
	if err == nil || errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	return fmt.Errorf("%s: %w", what, err)
}
