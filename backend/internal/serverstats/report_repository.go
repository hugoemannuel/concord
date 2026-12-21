package serverstats

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ReportRepository lê os totais. O piso de MinPeople é aplicado aqui, no SQL:
// o recorte com menos gente nem chega ao Go.
type ReportRepository struct {
	db *pgxpool.Pool
}

func NewReportRepository(db *pgxpool.Pool) *ReportRepository {
	return &ReportRepository{db: db}
}

// Window: os períodos do pedido, contados do último dia fechado.
func (r *ReportRepository) Window(ctx context.Context, serverID string, days int) (window, error) {
	var st state
	var created time.Time
	err := r.db.QueryRow(ctx, `
		SELECT st.since, st.closed_through, st.filled_from, s.created_at
		FROM servers s, server_stats_state st WHERE s.id = $1`, serverID).Scan(&st.Since, &st.ClosedThrough, &st.FilledFrom, &created)
	if errors.Is(err, pgx.ErrNoRows) {
		return window{}, ErrServerNotFound
	}
	if err != nil {
		return window{}, fmt.Errorf("períodos das estatísticas: %w", err)
	}
	return newWindow(days, st, dayOf(created)), nil
}

// Load lê o que a tela mostra. visible: os canais que quem pediu enxerga.
func (r *ReportRepository) Load(ctx context.Context, serverID string, w window, visible []string) (reportData, error) {
	var d reportData
	var err error
	if d.Members, err = r.members(ctx, serverID); err != nil {
		return d, fmt.Errorf("estatísticas, membros: %w", err)
	}
	if d.Days, err = r.days(ctx, serverID, w); err != nil {
		return d, fmt.Errorf("estatísticas, dias: %w", err)
	}
	if d.Channels, err = r.channels(ctx, serverID, w.Current, visible); err != nil {
		return d, fmt.Errorf("estatísticas, canais: %w", err)
	}
	if d.Hours, err = r.hours(ctx, serverID, w.Current); err != nil {
		return d, fmt.Errorf("estatísticas, horários: %w", err)
	}
	if d.Newcomers, err = r.newcomers(ctx, serverID, w.Joined); err != nil {
		return d, fmt.Errorf("estatísticas, entradas: %w", err)
	}
	return d, nil
}

func (r *ReportRepository) members(ctx context.Context, serverID string) (n int, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT COUNT(*) FROM server_members sm JOIN users u ON u.id = sm.user_id
		WHERE sm.server_id = $1 AND NOT u.is_bot AND NOT u.is_guest`, serverID).Scan(&n)
	return n, err
}

func (r *ReportRepository) days(ctx context.Context, serverID string, w window) ([]dayRow, error) {
	rows, _ := r.db.Query(ctx, `
		SELECT day, members, joins, leaves, messages, active, voice_seconds FROM server_stats_days
		WHERE server_id = $1 AND day BETWEEN $2 AND $3`, serverID, w.Previous.From, w.Current.To)
	return pgx.CollectRows(rows, pgx.RowToStructByPos[dayRow])
}

// channels: os mais usados, por quantas pessoas participaram.
func (r *ReportRepository) channels(ctx context.Context, serverID string, s span, visible []string) ([]ChannelUse, error) {
	rows, _ := r.db.Query(ctx, `
		WITH gente AS (
			SELECT channel_id, COUNT(*) AS people FROM (
				SELECT DISTINCT channel_id, user_id FROM server_stats_people
				WHERE server_id = $1 AND day BETWEEN $2 AND $3 AND channel_id = ANY($4::uuid[])
			) p GROUP BY 1 HAVING COUNT(*) >= $5
		), uso AS (
			SELECT channel_id, SUM(messages) AS messages, SUM(voice_seconds) AS voice FROM server_stats_channels
			WHERE server_id = $1 AND day BETWEEN $2 AND $3 GROUP BY 1
		)
		SELECT c.id::text, c.name, c.type, g.people::int, COALESCE(u.messages, 0)::int, COALESCE(u.voice, 0)::bigint
		FROM gente g JOIN channels c ON c.id = g.channel_id LEFT JOIN uso u ON u.channel_id = c.id
		ORDER BY g.people DESC, u.messages DESC NULLS LAST, c.name LIMIT $6`,
		serverID, s.From, s.To, visible, MinPeople, maxChannels)
	return pgx.CollectRows(rows, pgx.RowToStructByPos[ChannelUse])
}

// hours: só as horas em que MinPeople pessoas participaram no período.
func (r *ReportRepository) hours(ctx context.Context, serverID string, s span) ([]hourUse, error) {
	rows, _ := r.db.Query(ctx, `
		WITH pessoa AS (
			SELECT user_id, bit_or(hours) AS hours FROM server_stats_people
			WHERE server_id = $1 AND day BETWEEN $2 AND $3 GROUP BY 1
		), cheias AS (
			SELECT h FROM pessoa, generate_series(0, 23) h
			WHERE hours & (1 << h) <> 0 GROUP BY h HAVING COUNT(*) >= $4
		)
		SELECT hour::int, SUM(people)::int FROM server_stats_hours
		WHERE server_id = $1 AND day BETWEEN $2 AND $3 AND hour IN (SELECT h FROM cheias)
		GROUP BY 1 ORDER BY 1`, serverID, s.From, s.To, MinPeople)
	return pgx.CollectRows(rows, pgx.RowToStructByPos[hourUse])
}

// newcomers: o piso é de pessoas (stayed), não de entradas: quem entra e sai
// cinco vezes é uma pessoa só.
func (r *ReportRepository) newcomers(ctx context.Context, serverID string, s span) (*Newcomers, error) {
	var joined, stayed, returned int
	err := r.db.QueryRow(ctx, `
		SELECT COALESCE(SUM(joins), 0)::int, COALESCE(SUM(stayed), 0)::int, COALESCE(SUM(returned), 0)::int
		FROM server_stats_days
		WHERE server_id = $1 AND day BETWEEN $2 AND $3 AND stayed IS NOT NULL`, serverID, s.From, s.To).
		Scan(&joined, &stayed, &returned)
	if err != nil || stayed < MinPeople {
		return nil, err
	}
	return &Newcomers{From: day(s.From), To: day(s.To), Joined: joined, ReturnedPct: tens(returned, joined)}, nil
}
