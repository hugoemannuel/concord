package admin

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// rowQuerier: o pool ou uma transação (o teste conta dentro de uma, isolado
// do que os outros testes gravam no mesmo banco).
type rowQuerier interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// OverviewRepository: as contagens da visão geral, numa ida ao banco.
type OverviewRepository struct {
	db rowQuerier
}

func NewOverviewRepository(db *pgxpool.Pool) *OverviewRepository {
	return &OverviewRepository{db: db}
}

// Contas de gente: sem visitantes, bots e o "Usuário removido". Mensagens:
// só a contagem, pelos índices por canal e por conversa (canal/conversa,
// created_at), sem tocar no conteúdo.
const overviewSQL = `
	WITH people AS (
		SELECT created_at, email_verified_at, suspended_at FROM users
		WHERE NOT is_guest AND NOT is_bot AND active
	)
	SELECT
		(SELECT count(*) FROM people),
		(SELECT count(*) FROM people WHERE created_at > $1),
		(SELECT count(*) FROM people WHERE created_at > $2),
		(SELECT count(*) FROM people WHERE email_verified_at IS NULL),
		(SELECT count(*) FROM people WHERE suspended_at IS NOT NULL),
		(SELECT count(*) FROM servers),
		(SELECT count(*) FROM servers WHERE created_at > $1),
		(SELECT count(*) FROM servers WHERE created_at > $2),
		COALESCE((SELECT sum(n) FROM channels c CROSS JOIN LATERAL (
			SELECT count(*) AS n FROM messages m WHERE m.channel_id = c.id AND m.created_at > $1) x), 0)
		+ COALESCE((SELECT sum(n) FROM conversations v CROSS JOIN LATERAL (
			SELECT count(*) AS n FROM messages m WHERE m.conversation_id = v.id AND m.created_at > $1) x), 0)`

// Counts: os números do banco; now é o "agora" das janelas de 24 h e 7 dias.
func (r *OverviewRepository) Counts(ctx context.Context, now time.Time) (Overview, error) {
	var o Overview
	a, s := &o.Accounts, &o.Servers
	err := r.db.QueryRow(ctx, overviewSQL, now.Add(-24*time.Hour), now.Add(-7*24*time.Hour)).
		Scan(&a.Total, &a.New24h, &a.New7d, &a.Unverified, &a.Suspended, &s.Total, &s.New24h, &s.New7d, &o.Messages24h)
	return o, err
}
