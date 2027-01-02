package liveobs

import (
	"context"
	"fmt"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ReportRepository: as leituras do painel (sessões agregadas, eventos e quem
// é dev). As séries do LiveKit vêm do ServerRepository.
type ReportRepository struct {
	db *pgxpool.Pool
	// refreshing: um resumo por vez (o painel e o relógio podem pedir juntos).
	refreshing sync.Mutex
}

func NewReportRepository(db *pgxpool.Pool) *ReportRepository {
	return &ReportRepository{db: db}
}

// maxSessions: teto de sessões lidas por painel. Só protege a memória de um período
// absurdo (14 dias com 3 mil por dia dão 42 mil); quando corta, o relatório diz
// (Truncated): em 30/12/2026 o teto era 3000 e "7 dias" mostrava só as últimas 23 h.
const maxSessions = 60_000

// sessionsSQL: as sessões do período com o resumo pronto (report_summary.go; nenhum nome
// de coluna dele repete em live_sessions ou users).
const sessionsSQL = `
SELECT s.id, s.user_id, COALESCE(u.username, ''), s.kind, COALESCE(s.call_id::text, ''),
	COALESCE(s.streamer_id::text, ''), s.os, s.gpu, s.app_version, s.target, s.cores, s.network, s.device,
	s.started_at, COALESCE(s.ended_at, s.last_seen_at), ` + statsNames + `
FROM live_sessions s
JOIN live_session_stats t ON t.session_id = s.id
LEFT JOIN users u ON u.id = s.user_id
WHERE s.last_seen_at >= $1
ORDER BY s.started_at DESC
LIMIT $2`

func (s *SessionStats) fields() []any {
	return append([]any{&s.ID, &s.UserID, &s.Username, &s.Kind, &s.CallID, &s.StreamerID, &s.OS, &s.GPU,
		&s.AppVersion, &s.Target, &s.Cores, &s.Network, &s.Device, &s.StartedAt, &s.EndedAt, &s.Seconds, &s.Codec, &s.Transport,
		&s.FPS, &s.TargetFPS, &s.Height, &s.HardwareRatio, &s.BelowRatio, &s.CPURatio, &s.BandwidthRatio,
		&s.BackupRatio, &s.PausedRatio, &s.Freezes, &s.FreezeMs, &s.StepChanges, &s.BitrateKbps, &s.LossPct, &s.RTTMs,
		&s.CaptureFPS, &s.RecvFPS, &s.CodecMs, &s.ConcealedPct, &s.RecvLossPct, &s.ConnectMs,
		&s.RoboticMinutes, &s.LossMinutes, &s.BadMinutes, &s.Reconnects, &s.Failures, &s.AccessFailures,
		&s.Backgrounds, &s.NetworkChanges}, s.MediaStats.fields()...)
}

// Sessions: as sessões vistas desde from, agregadas, da mais recente. Antes, refaz o
// resumo das que mandaram dado desde a última vez.
func (r *ReportRepository) Sessions(ctx context.Context, from time.Time) ([]SessionStats, error) {
	if err := r.RefreshStats(ctx); err != nil {
		return nil, err
	}
	rows, err := r.db.Query(ctx, sessionsSQL, from, maxSessions)
	if err != nil {
		return nil, fmt.Errorf("ler sessões: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (SessionStats, error) {
		var s SessionStats
		return s, row.Scan(s.fields()...)
	})
}

const eventsSQL = `SELECT e.at, e.type, e.detail, s.kind, COALESCE(u.username, ''), s.target, s.app_version
	FROM live_events e
	JOIN live_sessions s ON s.id = e.session_id
	LEFT JOIN users u ON u.id = s.user_id
	WHERE e.at >= $1 AND ($3::text[] IS NULL OR e.type = ANY($3))
		AND ($4 = '' OR s.target = $4) AND ($5 = '' OR s.app_version = $5)
	ORDER BY e.at DESC, e.id DESC
	LIMIT $2`

// callEventTypes: as quedas e falhas da voz (e "retomou", o app que reiniciou
// no meio da call). São poucas (64 em 14 dias): vêm do período inteiro, para
// não sumirem atrás dos ~310 congelamentos longos por dia.
var callEventTypes = []string{EventReconnected, EventConnectFailed, "retomou"}

// Events: os eventos mais recentes desde from.
func (r *ReportRepository) Events(ctx context.Context, from time.Time, limit int, only AppFilter) ([]EventRow, error) {
	return r.events(ctx, from, limit, nil, only)
}

// CallEvents: as quedas e falhas da voz desde from (do período inteiro, até limit).
func (r *ReportRepository) CallEvents(ctx context.Context, from time.Time, limit int, only AppFilter) ([]EventRow, error) {
	return r.events(ctx, from, limit, callEventTypes, only)
}

func (r *ReportRepository) events(ctx context.Context, from time.Time, limit int, types []string, only AppFilter) ([]EventRow, error) {
	rows, err := r.db.Query(ctx, eventsSQL, from, limit, types, only.Target, only.Version)
	if err != nil {
		return nil, fmt.Errorf("ler eventos: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (EventRow, error) {
		var e EventRow
		return e, row.Scan(&e.At, &e.Type, &e.Detail, &e.Kind, &e.Username, &e.Target, &e.AppVersion)
	})
}

// IsDev: a pessoa está em dev_badge_users (os devs do Salinha, badge Fundador).
func (r *ReportRepository) IsDev(ctx context.Context, userID string) (bool, error) {
	var dev bool
	err := r.db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM dev_badge_users WHERE user_id = $1)`, userID).Scan(&dev)
	if err != nil {
		return false, fmt.Errorf("conferir dev: %w", err)
	}
	return dev, nil
}
