package retrospectiva

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository lê as tabelas dos outros domínios (só SELECT), sempre pelos
// índices por pessoa.
type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// account: quem pede e os contadores que não têm histórico por dia.
type account struct {
	Name           string
	AvatarURL      *string
	CreatedAt      time.Time
	Eligible       bool
	ShowInRankings bool
	XP             int64
	counters
}

// counters somam desde sempre; na virada do ano o Freezer guarda o valor, e
// daí em diante vale o guardado (o que veio depois não é do ano).
type counters struct {
	VoiceSeconds   int64
	LongestSession int64
	StreamSeconds  int64
	Gifts          int64
}

// countersSQL: os contadores de cada pessoa no ano $1.
const countersSQL = `
	SELECT u.id AS user_id,
		CASE WHEN fz.done THEN COALESCE(f.voice_seconds, 0) ELSE COALESCE(l.voice_seconds, 0) END AS voice_seconds,
		CASE WHEN fz.done THEN COALESCE(f.longest_session_seconds, 0) ELSE COALESCE(b.longest_session_seconds, 0) END AS longest_session_seconds,
		CASE WHEN fz.done THEN COALESCE(f.stream_seconds, 0) ELSE COALESCE(b.stream_seconds, 0) END AS stream_seconds,
		CASE WHEN fz.done THEN COALESCE(f.gifts_caught, 0) ELSE COALESCE(b.gifts_caught, 0) END AS gifts_caught
	FROM users u
	CROSS JOIN (SELECT EXISTS (SELECT 1 FROM retrospectiva_contadores WHERE year = $1) AS done) fz
	LEFT JOIN retrospectiva_contadores f ON f.year = $1 AND f.user_id = u.id
	LEFT JOIN user_levels l ON l.user_id = u.id
	LEFT JOIN user_badge_stats b ON b.user_id = u.id`

// Account: a pessoa que pediu. Conta que não existe não é elegível.
func (r *Repository) Account(ctx context.Context, userID string) (account, error) {
	var a account
	err := r.db.QueryRow(ctx, `
		SELECT u.display_name, u.avatar_url, u.created_at, NOT u.is_bot AND NOT u.is_guest, u.show_in_rankings,
			COALESCE(l.xp, 0), c.voice_seconds, c.longest_session_seconds, c.stream_seconds, c.gifts_caught
		FROM users u
		JOIN (`+countersSQL+`) c ON c.user_id = u.id
		LEFT JOIN user_levels l ON l.user_id = u.id
		WHERE u.id = $2`, Year, userID).
		Scan(&a.Name, &a.AvatarURL, &a.CreatedAt, &a.Eligible, &a.ShowInRankings,
			&a.XP, &a.VoiceSeconds, &a.LongestSession, &a.StreamSeconds, &a.Gifts)
	if errors.Is(err, pgx.ErrNoRows) {
		return account{}, nil
	}
	if err != nil {
		return account{}, fmt.Errorf("retrospectiva, conta: %w", err)
	}
	return a, nil
}

// placeRow: o canal em que a pessoa mais escreveu, e se dá para citar o nome
// (ela ainda é do servidor e ele não é privado).
type placeRow struct {
	Place
	ChannelID string
	ServerID  string
	Citable   bool
}

// Messages: quantas a pessoa mandou (canais, DMs e grupos; as apagadas não
// estão mais no banco) e o dia em que mais mandou.
func (r *Repository) Messages(ctx context.Context, userID string, p period) (total int, busiest *DayCount, err error) {
	rows, _ := r.db.Query(ctx, `
		SELECT to_char(day, 'YYYY-MM-DD'), n::int, SUM(n) OVER ()::int FROM (
			SELECT (created_at AT TIME ZONE '`+timezone+`')::date AS day, COUNT(*) AS n
			FROM messages
			WHERE author_id = $1 AND created_at >= $2 AND created_at < $3 AND system_kind IS NULL
			GROUP BY 1
		) d ORDER BY n DESC, day DESC LIMIT 1`, userID, p.From, p.To)
	var day DayCount
	_, err = pgx.ForEachRow(rows, []any{&day.Date, &day.Count, &total}, func() error {
		busiest = &day
		return nil
	})
	if err != nil {
		return 0, nil, fmt.Errorf("retrospectiva, mensagens: %w", err)
	}
	return total, busiest, nil
}

// TopPlace: o canal campeão; o tópico conta para o canal dele. Nil sem
// mensagem em canal.
func (r *Repository) TopPlace(ctx context.Context, userID string, p period) (*placeRow, error) {
	var row placeRow
	err := r.db.QueryRow(ctx, `
		WITH top AS (
			SELECT COALESCE(c.parent_id, c.id) AS id, COUNT(*) AS n
			FROM messages m JOIN channels c ON c.id = m.channel_id
			WHERE m.author_id = $1 AND m.created_at >= $2 AND m.created_at < $3 AND m.system_kind IS NULL
			GROUP BY 1 ORDER BY n DESC, id LIMIT 1
		)
		SELECT c.name, s.name, top.n::int, c.id::text, s.id::text,
			NOT c.age_restricted
			AND EXISTS (SELECT 1 FROM server_members sm WHERE sm.server_id = s.id AND sm.user_id = $1)
			AND NOT EXISTS (SELECT 1 FROM server_profiles sp WHERE sp.server_id = s.id AND sp.private)
		FROM top JOIN channels c ON c.id = top.id JOIN servers s ON s.id = c.server_id`, userID, p.From, p.To).
		Scan(&row.Channel, &row.Server, &row.Count, &row.ChannelID, &row.ServerID, &row.Citable)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("retrospectiva, canal: %w", err)
	}
	return &row, nil
}

// slot: uma hora de um dia em que a pessoa apareceu.
type slot struct {
	Day  string
	Hour int
}

// Slots: as horas em que a pessoa escreveu, reagiu ou esteve em call.
func (r *Repository) Slots(ctx context.Context, userID string, p period) ([]slot, error) {
	rows, _ := r.db.Query(ctx, `
		WITH minhas AS (`+spansSQL+` WHERE cp.user_id = $1), quando AS (
			SELECT created_at AT TIME ZONE '`+timezone+`' AS t FROM messages
			WHERE author_id = $1 AND created_at >= $2 AND created_at < $3 AND system_kind IS NULL
			UNION ALL
			SELECT created_at AT TIME ZONE '`+timezone+`' FROM message_reactions
			WHERE user_id = $1 AND created_at >= $2 AND created_at < $3
			UNION ALL
			SELECT generate_series(date_trunc('hour', start_at AT TIME ZONE '`+timezone+`'),
				end_at AT TIME ZONE '`+timezone+`' - interval '1 microsecond', interval '1 hour')
			FROM minhas WHERE end_at > start_at
		)
		SELECT DISTINCT to_char(t, 'YYYY-MM-DD'), extract(hour FROM t)::int FROM quando ORDER BY 1, 2`, userID, p.From, p.To)
	slots, err := pgx.CollectRows(rows, pgx.RowToStructByPos[slot])
	if err != nil {
		return nil, fmt.Errorf("retrospectiva, horários: %w", err)
	}
	return slots, nil
}
