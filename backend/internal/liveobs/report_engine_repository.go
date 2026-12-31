package liveobs

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

// As leituras do painel "motor novo × Chromium" (ADR 0136).

// targetFPSSQL: o fps que esta leitura podia entregar. Com gente assistindo só pela camada
// extra de 720p, o servidor pausa a principal e o que sai é ela, que vai a 30 no máximo: não é
// defeito (1 586 leituras de 43 pessoas de 26/12 a 31/12/2026 contavam como fps perdido).
const targetFPSSQL = `(CASE WHEN x.layers = 1 AND COALESCE(x.step, 0) = 0 AND x.limitation NOT IN ('cpu', 'bandwidth')
	AND x.target_height > 720 AND COALESCE(x.source_height, x.target_height) > 720
	AND LEAST(x.width, x.height) BETWEEN 1 AND 720 THEN LEAST(x.target_fps, 30) ELSE x.target_fps END)`

// engineGapSQL: por que a leitura x ficou abaixo do fps escolhido (gapReasons). Nula = não
// diz nada: a base (sem intervalo) ou a live sem ninguém assistindo (o envio pausa).
//
//   - parada: a tela quase não mudou (menos de 5 quadros novos/s, ou menos de 1 000 bytes
//     por quadro, a regra da ADR 0074). Não é defeito.
//   - captura e encoder: a etapa jogou fora 5% dos quadros ou mais (ou o WebRTC culpou o PC).
//   - rede: falta de banda, ou o controle de qualidade baixou o degrau.
//   - fonte: o jogo ou o vídeo entregou menos quadros que o escolhido.
const engineGapSQL = `CASE
	WHEN x.seconds <= 0 OR COALESCE(x.target_fps, 0) = 0 OR COALESCE(x.fps, 0) = 0 OR COALESCE(x.bitrate_kbps, 0) = 0 THEN NULL
	WHEN x.fps >= 0.8 * ` + targetFPSSQL + ` AND COALESCE(x.step, 0) = 0 THEN 'ok'
	WHEN x.fps < 0.8 * ` + targetFPSSQL + ` AND (COALESCE(x.source_fps, x.capture_fps) < 5
		OR x.bitrate_kbps * 125.0 / x.fps < ` + staticFrameSQL + `) THEN 'parada'
	WHEN x.drop_capture >= 0.05 * ` + targetFPSSQL + ` * x.seconds THEN 'captura'
	WHEN x.drop_encode >= 0.05 * ` + targetFPSSQL + ` * x.seconds OR x.limitation = 'cpu' THEN 'encoder'
	WHEN x.limitation = 'bandwidth' OR x.step > 0 THEN 'rede'
	WHEN COALESCE(x.source_fps, x.capture_fps) < 0.8 * ` + targetFPSSQL + ` THEN 'fonte'
	ELSE 'outro' END`

// Só o app no Windows: é onde os dois motores existem (o helper do Linux é outro). Sem o
// motor na leitura (versões de antes), vale o do codec_escolhido.
var engineUsesSQL = `
WITH lives AS (
	SELECT s.id, s.user_id, s.app_version, s.gpu,
		CASE WHEN EXISTS (SELECT 1 FROM live_events e WHERE e.session_id = s.id AND e.type = 'codec_escolhido'
			AND e.detail LIKE 'nativo%') THEN 'nativo' ELSE 'chromium' END AS chosen,
		COALESCE((SELECT e.detail FROM live_events e WHERE e.session_id = s.id AND e.type = 'motor_caiu'
			ORDER BY e.at, e.id LIMIT 1), '') AS fell
	FROM live_sessions s
	WHERE s.kind = 'transmite' AND s.target = 'desktop' AND s.os LIKE 'Windows%' AND s.last_seen_at >= $1
	ORDER BY s.started_at DESC LIMIT $2
), samples AS (
	SELECT x.*, ` + engineGapSQL + ` AS gap FROM lives l JOIN live_samples x ON x.session_id = l.id
)
SELECT l.id, l.user_id, l.app_version, l.gpu, l.fell, COALESCE(x.engine, l.chosen),
	COALESCE(mode() WITHIN GROUP (ORDER BY x.encoder), ''), COALESCE(mode() WITHIN GROUP (ORDER BY x.encoder_gpu), ''),
	COALESCE(SUM(x.seconds), 0),
	COALESCE(SUM(x.seconds) FILTER (WHERE x.gap NOT IN ('parada', 'fonte')), 0),
	COALESCE(SUM(x.seconds * LEAST(x.fps / ` + targetFPSSQL + `, 1)) FILTER (WHERE x.gap NOT IN ('parada', 'fonte')), 0),
	AVG(x.start_ms), AVG(x.codec_ms), AVG(x.capture_ms), AVG(x.convert_ms),
	AVG(x.bitrate_kbps::real / NULLIF(x.target_kbps, 0)) FILTER (WHERE x.gap IS NOT NULL AND x.gap <> 'parada'),
	COALESCE(SUM(x.capture_fps * x.seconds) FILTER (WHERE x.drop_encode IS NOT NULL), 0),
	COALESCE(SUM(x.drop_capture), 0), COALESCE(SUM(x.drop_encode), 0)` + gapColumnsSQL() + `
FROM lives l LEFT JOIN samples x ON x.session_id = l.id
GROUP BY l.id, l.user_id, l.app_version, l.gpu, l.fell, COALESCE(x.engine, l.chosen)`

func gapColumnsSQL() string {
	var sql strings.Builder
	for _, reason := range gapReasons {
		sql.WriteString(",\n	COALESCE(SUM(x.seconds) FILTER (WHERE x.gap = '" + reason + "'), 0)")
	}
	return sql.String()
}

func (u *EngineUse) fields() []any {
	fields := []any{&u.LiveID, &u.UserID, &u.Version, &u.GPU, &u.Fell, &u.Engine, &u.Encoder, &u.EncoderGPU,
		&u.Seconds, &u.MovingSeconds, &u.RatioSeconds, &u.StartMs, &u.CodecMs, &u.CaptureMs, &u.ConvertMs,
		&u.SentRatio, &u.Frames, &u.DropCapture, &u.DropEncode}
	for i := range u.Gaps {
		fields = append(fields, &u.Gaps[i])
	}
	return fields
}

// EngineUses: as lives do app no Windows vistas desde from, uma linha por motor que usaram.
func (r *ReportRepository) EngineUses(ctx context.Context, from time.Time) ([]EngineUse, error) {
	rows, err := r.db.Query(ctx, engineUsesSQL, from, maxSessions)
	if err != nil {
		return nil, fmt.Errorf("ler lives por motor: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (EngineUse, error) {
		var u EngineUse
		return u, row.Scan(u.fields()...)
	})
}

var engineNoteTypes = []string{EventEngineFell, EventEngineSkipped, EventEngineResumed, EventEncoderRefused, EventEncoderFast}

// maxEngineNotes: teto dos motivos diferentes.
const maxEngineNotes = 60

// EngineNotes: os motivos do motor (os dois primeiros pedaços do detalhe), de quem atingiu
// mais gente a menos.
func (r *ReportRepository) EngineNotes(ctx context.Context, from time.Time) ([]EngineNote, error) {
	rows, err := r.db.Query(ctx, `SELECT e.type, split_part(e.detail, ' · ', 1), split_part(e.detail, ' · ', 2),
		count(DISTINCT e.session_id)::int, count(DISTINCT s.user_id)::int
		FROM live_events e JOIN live_sessions s ON s.id = e.session_id
		WHERE e.at >= $1 AND e.type = ANY($2) AND s.os LIKE 'Windows%'
		GROUP BY 1, 2, 3 ORDER BY 5 DESC, 4 DESC, 1, 2, 3 LIMIT $3`, from, engineNoteTypes, maxEngineNotes)
	if err != nil {
		return nil, fmt.Errorf("ler motivos do motor: %w", err)
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (EngineNote, error) {
		var n EngineNote
		return n, row.Scan(&n.Type, &n.What, &n.Reason, &n.Lives, &n.People)
	})
}
