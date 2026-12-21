package serverstats

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Repository é a gravação dos totais: a voz conforme acontece e o dia quando
// fecha (close_repository.go). A leitura da tela fica no ReportRepository.
type Repository struct {
	db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

// AddVoice soma o tempo em voz numa escrita só. Canal ou conta que sumiu no
// meio da call é pulado; bot e visitante não contam.
func (r *Repository) AddVoice(ctx context.Context, times []voiceTime) error {
	n := len(times)
	channels, users, days := make([]string, n), make([]string, n), make([]time.Time, n)
	hours, seconds := make([]int, n), make([]int, n)
	for i, v := range times {
		channels[i], users[i], days[i], hours[i], seconds[i] = v.channelID, v.userID, v.day, v.hour, v.seconds
	}
	_, err := r.db.Exec(ctx, `
		WITH novo AS (
			SELECT c.server_id, x.day, c.id AS channel_id, u.id AS user_id, x.hour, x.seconds
			FROM unnest($1::uuid[], $2::uuid[], $3::date[], $4::int[], $5::int[]) AS x(channel_id, user_id, day, hour, seconds)
			JOIN channels c ON c.id = x.channel_id
			JOIN users u ON u.id = x.user_id AND NOT u.is_bot AND NOT u.is_guest
		), pessoas AS (
			INSERT INTO server_stats_people AS p (server_id, day, channel_id, user_id, hours)
			SELECT server_id, day, channel_id, user_id, bit_or(1 << hour) FROM novo GROUP BY 1, 2, 3, 4
			ON CONFLICT (server_id, day, channel_id, user_id) DO UPDATE SET hours = p.hours | EXCLUDED.hours
		), canais AS (
			INSERT INTO server_stats_channels AS c (server_id, day, channel_id, voice_seconds)
			SELECT server_id, day, channel_id, SUM(seconds) FROM novo GROUP BY 1, 2, 3
			ON CONFLICT (server_id, day, channel_id) DO UPDATE SET voice_seconds = c.voice_seconds + EXCLUDED.voice_seconds
		)
		INSERT INTO server_stats_days AS d (server_id, day, voice_seconds)
		SELECT server_id, day, SUM(seconds) FROM novo GROUP BY 1, 2
		ON CONFLICT (server_id, day) DO UPDATE SET voice_seconds = d.voice_seconds + EXCLUDED.voice_seconds`,
		channels, users, days, hours, seconds)
	if err != nil {
		return fmt.Errorf("somar tempo em voz: %w", err)
	}
	return nil
}
