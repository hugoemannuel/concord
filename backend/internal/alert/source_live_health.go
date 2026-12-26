package alert

import (
	"context"
	"fmt"
	"time"
)

// O que as regras da live leem (ADR 0136). Sempre pessoas diferentes, nunca lives: uma
// pessoa insistindo dez vezes não é um problema de muita gente.

// EngineFalls: quem teve o motor novo caindo para o Chromium, entre quem o usou.
type EngineFalls struct {
	// Tried: as pessoas que tentaram o motor novo; Fell: as que caíram dele.
	Tried, Fell int
	// Reason e Version: o motivo e a versão do app com mais gente caindo.
	Reason, Version string
}

// SlowLives: quem está com a live muito abaixo do fps escolhido, entre quem dá para medir.
type SlowLives struct{ Measured, Slow int }

// PeopleWithLiveFailure: quem não conseguiu começar a live desde since. Não conta a falha
// só do motor novo ("nativo · …"): o Chromium assume e a live começa.
func (r *Repository) PeopleWithLiveFailure(ctx context.Context, since time.Time) (int, error) {
	var n int
	err := r.db.QueryRow(ctx, `SELECT count(DISTINCT s.user_id) FROM live_events e
		JOIN live_sessions s ON s.id = e.session_id
		WHERE e.at >= $1 AND e.type = 'live_falhou' AND NOT starts_with(e.detail, 'nativo')`, since).Scan(&n)
	if err != nil {
		return 0, fmt.Errorf("contar live_falhou: %w", err)
	}
	return n, nil
}

// O detalhe do motor_caiu é "ao iniciar · <motivo> · <N> s · <erro>" (ou "no ar · …"). A
// queda por conexão ou por falta da entrada (token) fica fora: é a internet da pessoa ou o
// servidor, e as regras da voz já cobrem. Só Windows: o motor do Linux é outro. Quem usou o
// motor novo: quem tem leitura dele ou caiu dele.
const engineFallsSQL = `
WITH falls AS (
	SELECT s.id, s.user_id, s.app_version, split_part(e.detail, ' · ', 2) AS reason
	FROM live_events e JOIN live_sessions s ON s.id = e.session_id
	WHERE e.at >= $1 AND e.at < $2 AND e.type = 'motor_caiu' AND s.os LIKE 'Windows%'
		AND split_part(e.detail, ' · ', 2) NOT IN ('connect_failed', 'disconnected', 'token')
), tried AS (
	SELECT s.user_id FROM live_sessions s
	WHERE s.kind = 'transmite' AND s.os LIKE 'Windows%' AND s.last_seen_at >= $1 AND s.started_at < $2
		AND EXISTS (SELECT 1 FROM live_samples x WHERE x.session_id = s.id AND x.engine = 'nativo' AND x.at >= $1 AND x.at < $2)
	UNION SELECT user_id FROM falls
)
SELECT (SELECT count(*) FROM tried), (SELECT count(DISTINCT user_id) FROM falls),
	COALESCE((SELECT reason FROM falls GROUP BY reason ORDER BY count(DISTINCT user_id) DESC, reason LIMIT 1), ''),
	COALESCE((SELECT app_version FROM falls GROUP BY app_version ORDER BY count(DISTINCT user_id) DESC, app_version DESC LIMIT 1), '')`

// EngineFalls conta de from até to.
func (r *Repository) EngineFalls(ctx context.Context, from, to time.Time) (EngineFalls, error) {
	var f EngineFalls
	if err := r.db.QueryRow(ctx, engineFallsSQL, from, to).Scan(&f.Tried, &f.Fell, &f.Reason, &f.Version); err != nil {
		return EngineFalls{}, fmt.Errorf("contar quedas do motor da live: %w", err)
	}
	return f, nil
}

// Só entra a leitura em que a tela entregou quadros novos no ritmo escolhido e alguém
// recebia: tela parada, jogo lento e live sem ninguém assistindo ficam de fora. A live é
// lenta quando metade ou mais das leituras dela ficou abaixo de slowRatio do escolhido.
const slowLivesSQL = `
SELECT count(DISTINCT user_id), count(DISTINCT user_id) FILTER (WHERE slow) FROM (
	SELECT s.user_id, percentile_cont(0.5) WITHIN GROUP (ORDER BY x.fps / x.target_fps) < $3 AS slow
	FROM live_sessions s JOIN live_samples x ON x.session_id = s.id
	WHERE s.kind = 'transmite' AND s.last_seen_at >= $1 AND x.at >= $1
		AND x.seconds > 0 AND x.target_fps > 0 AND x.fps > 0 AND x.bitrate_kbps > 0
		AND x.source_fps >= 0.8 * x.target_fps AND x.bitrate_kbps * 125.0 / x.fps >= 1000
	GROUP BY s.id, s.user_id HAVING count(*) >= $2
) lives`

// SlowLives: as lives desde since com minSamples leituras que dizem algo.
func (r *Repository) SlowLives(ctx context.Context, since time.Time, minSamples int, slowRatio float64) (SlowLives, error) {
	var s SlowLives
	if err := r.db.QueryRow(ctx, slowLivesSQL, since, minSamples, slowRatio).Scan(&s.Measured, &s.Slow); err != nil {
		return SlowLives{}, fmt.Errorf("contar lives lentas: %w", err)
	}
	return s, nil
}
