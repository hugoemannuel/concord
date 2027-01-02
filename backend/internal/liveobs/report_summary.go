package liveobs

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// O resumo de cada sessão (live_session_stats, docs/adr/0168): as contas sobre as
// amostras são feitas uma vez, e só de novo nas sessões que mandaram dado depois. Lendo
// as amostras a cada abertura, o painel levava 8 s com 13 mil sessões.

const (
	statsInterval = 5 * time.Minute
	// statsOverlap: refaz também o que mandou dado nesse tempo antes do último resumo: o
	// app reenvia eventos de até 15 min atrás com a hora do fato (maxAgoMs).
	statsOverlap = "20 minutes"
)

// statsNames: as colunas de live_session_stats, na ordem de SessionStats.fields (de
// Seconds em diante) e de statsSelectSQL.
const statsNames = `seconds, codec, transport, fps, target_fps, height, hardware_ratio, below_ratio,
	cpu_ratio, bandwidth_ratio, backup_ratio, paused_ratio, freezes, freeze_ms, step_changes,
	bitrate_kbps, loss_pct, rtt_ms, capture_fps, recv_fps, codec_ms, concealed_pct, recv_loss_pct, connect_ms,
	robotic_minutes, loss_minutes, bad_minutes, reconnects, failures, access_failures, backgrounds, network_changes,
	static_freezes, qp, start_ms, source_height, surface, engine, dsp_underrun_pct, dsp, playout_synth_pct,
	cam_fps, cam_freezes, cam_seconds`

// belowRatioSQL: a fração do tempo medido abaixo do escolhido (engineGapSQL). Fora da
// conta: tela parada, live sem ninguém assistindo e a fonte lenta (slowSourceSQL).
const belowRatioSQL = `SUM(x.seconds) FILTER (WHERE x.gap IN ('captura', 'encoder', 'rede', 'outro', 'fonte')
		AND NOT ` + slowSourceSQL + `)`

// slowSourceSQL: a fonte entregou menos quadros que o escolhido e não é defeito: o jogo, no
// motor nativo; a tela do celular, que só manda quadro quando muda (89% do tempo no Android).
// No Chromium não dá para separar isso da captura dele, então conta como abaixo.
const slowSourceSQL = `(x.gap = 'fonte' AND (x.engine IS NOT DISTINCT FROM 'nativo' OR s.target = 'android'))`

// measuredSQL: o tempo que entra na conta de belowRatioSQL (o divisor).
const measuredSQL = `SUM(x.seconds) FILTER (WHERE x.gap <> 'parada'
		AND NOT ` + slowSourceSQL + `)`

// accessFailurePrefix: a falha na etapa de acesso (o token: chamada encerrada,
// sem permissão) não é queda de rede (telemetryConnection.ts, wherePhase).
const accessFailurePrefix = "entrando (acesso)"

// Minuto ruim da voz: os limites robotPct e badLossPct (report_quality.go).
var statsSelectSQL = `
SELECT s.id, s.last_seen_at,
	COALESCE(SUM(x.seconds), 0),
	COALESCE(mode() WITHIN GROUP (ORDER BY x.codec) FILTER (WHERE x.codec <> ''), ''),
	COALESCE(mode() WITHIN GROUP (ORDER BY x.transport) FILTER (WHERE x.transport <> ''), ''),
	AVG(x.fps), AVG(x.target_fps), AVG(x.height),
	AVG(CASE WHEN x.hardware THEN 1.0 WHEN NOT x.hardware THEN 0.0 END),
	COALESCE(` + belowRatioSQL + `, 0) / NULLIF(` + measuredSQL + `, 0),
	COALESCE(AVG(CASE WHEN x.limitation = 'cpu' THEN 1.0 ELSE 0.0 END), 0),
	COALESCE(AVG(CASE WHEN x.limitation = 'bandwidth' THEN 1.0 ELSE 0.0 END), 0),
	COALESCE(AVG(CASE WHEN x.backup THEN 1.0 ELSE 0.0 END), 0),
	COALESCE(AVG(CASE WHEN x.paused THEN 1.0 ELSE 0.0 END), 0),
	COALESCE(SUM(x.freezes), 0), COALESCE(SUM(x.freeze_ms), 0), COALESCE(SUM(x.step_changes), 0),
	AVG(x.bitrate_kbps), AVG(x.loss_pct), AVG(x.rtt_ms),
	AVG(x.capture_fps), AVG(x.recv_fps), AVG(x.codec_ms), AVG(x.concealed_pct), AVG(x.recv_loss_pct),
	AVG(x.connect_ms),
	COALESCE(SUM(x.seconds) FILTER (WHERE x.concealed_pct >= 3), 0) / 60,
	COALESCE(SUM(x.seconds) FILTER (WHERE x.recv_loss_pct >= 5), 0) / 60,
	COALESCE(SUM(x.seconds) FILTER (WHERE x.concealed_pct >= 3 OR x.recv_loss_pct >= 5), 0) / 60,
	e.reconnects, e.failures, e.access_failures, e.backgrounds, e.network_changes,
	COALESCE(SUM(x.freezes) FILTER (WHERE x.recv_fps > 0
		AND x.bitrate_kbps * 125.0 / x.recv_fps < ` + staticFrameSQL + `), 0),
	AVG(x.qp), AVG(x.start_ms), MAX(x.source_height),
	COALESCE(mode() WITHIN GROUP (ORDER BY x.surface) FILTER (WHERE x.surface IS NOT NULL), ''),
	COALESCE(mode() WITHIN GROUP (ORDER BY x.engine), e.engine),
	AVG(x.dsp_underrun_pct),
	COALESCE(mode() WITHIN GROUP (ORDER BY x.dsp) FILTER (WHERE x.dsp IS NOT NULL), ''),
	AVG(x.playout_synth_pct), AVG(x.cam_fps),
	COALESCE(SUM(x.cam_freezes), 0), COALESCE(SUM(x.seconds) FILTER (WHERE x.cam_freezes IS NOT NULL), 0)
FROM live_sessions s
LEFT JOIN LATERAL (SELECT x.*, ` + engineGapSQL + ` AS gap FROM live_samples x WHERE x.session_id = s.id) x ON true
CROSS JOIN LATERAL (
	SELECT count(*) FILTER (WHERE e.type = 'reconectou') AS reconnects,
		count(*) FILTER (WHERE e.type = 'conexao_falhou' AND e.detail NOT LIKE '` + accessFailurePrefix + `%') AS failures,
		count(*) FILTER (WHERE e.type = 'conexao_falhou' AND e.detail LIKE '` + accessFailurePrefix + `%') AS access_failures,
		count(*) FILTER (WHERE e.type = 'segundo_plano') AS backgrounds,
		count(*) FILTER (WHERE e.type = 'rede_trocou') AS network_changes,
		CASE WHEN count(*) FILTER (WHERE e.type = 'codec_escolhido') = 0 THEN ''
			WHEN bool_or(e.type = 'codec_escolhido' AND e.detail LIKE 'nativo%') THEN 'nativo' ELSE 'chromium' END AS engine
	FROM live_events e WHERE e.session_id = s.id) e
WHERE s.last_seen_at >= $1
GROUP BY s.id, e.reconnects, e.failures, e.access_failures, e.backgrounds, e.network_changes, e.engine`

// ON CONFLICT: a sessão antiga que mandou dado entre o DELETE e o INSERT fica para a próxima.
var statsInsertSQL = `INSERT INTO live_session_stats (session_id, seen_at, ` + statsNames + `) ` + statsSelectSQL + `
ON CONFLICT (session_id) DO NOTHING`

// RefreshStats refaz o resumo das sessões que mandaram dado desde a última vez (todas,
// na primeira). Quem lê o painel no meio vê o resumo anterior: é uma transação só.
func (r *ReportRepository) RefreshStats(ctx context.Context) error {
	r.refreshing.Lock()
	defer r.refreshing.Unlock()
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error { return rebuildStats(ctx, tx) })
}

// statsTx: o que rebuildStats usa da transação.
type statsTx interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

func rebuildStats(ctx context.Context, tx statsTx) error {
	var since time.Time
	err := tx.QueryRow(ctx, `SELECT COALESCE(MAX(seen_at) - interval '`+statsOverlap+`', 'epoch') FROM live_session_stats`).Scan(&since)
	if err != nil {
		return fmt.Errorf("ler o último resumo: %w", err)
	}
	if _, err := tx.Exec(ctx, `DELETE FROM live_session_stats t USING live_sessions s
		WHERE s.id = t.session_id AND s.last_seen_at >= $1`, since); err != nil {
		return fmt.Errorf("apagar o resumo antigo: %w", err)
	}
	if _, err := tx.Exec(ctx, statsInsertSQL, since); err != nil {
		return fmt.Errorf("resumir sessões: %w", err)
	}
	return nil
}

// RunStats mantém o resumo em dia, para o painel abrir rápido.
func (r *ReportRepository) RunStats(ctx context.Context) {
	runNow(ctx, statsInterval, "resumo das sessões", r.RefreshStats)
}
