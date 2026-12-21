package serverstats

import (
	"context"
	"fmt"
	"time"

	"gin-quickstart/backend/internal/accountdeletion"

	"github.com/jackc/pgx/v5"
)

// O fechamento de um dia, numa transação. Cada passo grava o total, não soma
// (o tempo em voz, que só existe aqui, nunca é tocado), e cada dia fecha uma
// vez: a transação começa marcando o dia e desiste se outro processo já marcou.

// closeMessagesSQL lê as mensagens do dia uma vez só, pelo índice por canal:
// marca quem participou e grava o total de cada canal. Aviso de sistema e bot
// não contam. Mensagem de conta excluída conta como mensagem, mas não como
// pessoa (todas ficam na mesma conta). A de tópico ou post conta no canal pai:
// tópico não existe nas estatísticas (ADR 0115).
const closeMessagesSQL = `
	WITH dia AS (
		SELECT c.server_id, COALESCE(c.parent_id, c.id) AS channel_id, m.author_id,
			EXTRACT(HOUR FROM m.created_at AT TIME ZONE 'America/Sao_Paulo')::int AS hour, COUNT(*) AS n
		FROM channels c
		JOIN messages m ON m.channel_id = c.id AND m.created_at >= $2 AND m.created_at < $3
		JOIN users u ON u.id = m.author_id AND NOT u.is_bot AND NOT u.is_guest
		WHERE m.system_kind IS NULL
		GROUP BY 1, 2, 3, 4
	), pessoas AS (
		INSERT INTO server_stats_people AS p (server_id, day, channel_id, user_id, hours)
		SELECT server_id, $1::date, channel_id, author_id, bit_or(1 << hour)
		FROM dia WHERE author_id <> $4::uuid GROUP BY 1, 3, 4
		ON CONFLICT (server_id, day, channel_id, user_id) DO UPDATE SET hours = p.hours | EXCLUDED.hours
	)
	INSERT INTO server_stats_channels (server_id, day, channel_id, messages)
	SELECT server_id, $1::date, channel_id, SUM(n) FROM dia GROUP BY 1, 3
	ON CONFLICT (server_id, day, channel_id) DO UPDATE SET messages = EXCLUDED.messages`

const closeHoursSQL = `
	INSERT INTO server_stats_hours (server_id, day, hour, people)
	SELECT p.server_id, p.day, h, COUNT(DISTINCT p.user_id)
	FROM server_stats_people p, generate_series(0, 23) h
	WHERE p.day = $1 AND p.hours & (1 << h) <> 0
	GROUP BY 1, 2, 3
	ON CONFLICT (server_id, day, hour) DO UPDATE SET people = EXCLUDED.people`

// closeDaysSQL: as entradas são as anotadas pelo gatilho; antes dele, só dá
// para ver as de quem ainda é membro. Com $4 (o dia de ontem), todo servidor
// ganha a linha, com quantos membros tem; no passado, só os que têm algo.
const closeDaysSQL = `
	WITH gente AS (
		SELECT sm.server_id, COUNT(*) AS members,
			COUNT(*) FILTER (WHERE sm.joined_at >= $2 AND sm.joined_at < $3 AND s.owner_id <> sm.user_id) AS joined
		FROM server_members sm
		JOIN servers s ON s.id = sm.server_id
		JOIN users u ON u.id = sm.user_id AND NOT u.is_bot AND NOT u.is_guest
		GROUP BY 1
	), idas AS (
		SELECT server_id, COUNT(*) FILTER (WHERE delta > 0) AS joins, COUNT(*) FILTER (WHERE delta < 0) AS leaves
		FROM server_stats_moves WHERE day = $1 GROUP BY 1
	), canais AS (
		SELECT server_id, SUM(messages) AS messages FROM server_stats_channels WHERE day = $1 GROUP BY 1
	), pessoas AS (
		SELECT server_id, COUNT(DISTINCT user_id) AS active FROM server_stats_people WHERE day = $1 GROUP BY 1
	), dia AS (
		SELECT s.id AS server_id,
			CASE WHEN $4::boolean THEN COALESCE(g.members, 0) END AS members,
			GREATEST(COALESCE(i.joins, 0), COALESCE(g.joined, 0)) AS joins,
			COALESCE(i.leaves, 0) AS leaves,
			COALESCE(c.messages, 0) AS messages,
			COALESCE(p.active, 0) AS active
		FROM servers s
		LEFT JOIN gente g ON g.server_id = s.id
		LEFT JOIN idas i ON i.server_id = s.id
		LEFT JOIN canais c ON c.server_id = s.id
		LEFT JOIN pessoas p ON p.server_id = s.id
		WHERE s.created_at < $3
	)
	INSERT INTO server_stats_days AS d (server_id, day, members, joins, leaves, messages, active)
	SELECT server_id, $1::date, members, joins, leaves, messages, active FROM dia
	WHERE $4::boolean OR joins + leaves + messages + active > 0
	ON CONFLICT (server_id, day) DO UPDATE SET
		members = COALESCE(EXCLUDED.members, d.members), joins = EXCLUDED.joins, leaves = EXCLUDED.leaves,
		messages = EXCLUDED.messages, active = EXCLUDED.active`

// closeReturnedSQL avalia quem entrou no dia $1 ([$2, $3)): quantos ainda são
// membros e, deles, quantos participaram entre $4 e $5. Só dias em que as entradas foram
// anotadas inteiras (depois do primeiro): antes, faltaria quem já saiu.
const closeReturnedSQL = `
	UPDATE server_stats_days d SET (stayed, returned) = (
		SELECT COUNT(*), COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM server_stats_people p
			WHERE p.server_id = d.server_id AND p.user_id = sm.user_id AND p.day BETWEEN $4 AND $5))
		FROM server_members sm
		JOIN servers s ON s.id = sm.server_id AND s.owner_id <> sm.user_id
		JOIN users u ON u.id = sm.user_id AND NOT u.is_bot AND NOT u.is_guest
		WHERE sm.server_id = d.server_id AND sm.joined_at >= $2 AND sm.joined_at < $3
	)
	WHERE d.day = $1 AND d.joins > 0 AND d.day > (SELECT since FROM server_stats_state)`

// State: até onde o processo já foi.
func (r *Repository) State(ctx context.Context) (state, error) {
	var s state
	err := r.db.QueryRow(ctx, `SELECT since, closed_through, filled_from FROM server_stats_state`).
		Scan(&s.Since, &s.ClosedThrough, &s.FilledFrom)
	if err != nil {
		return state{}, fmt.Errorf("ler o estado das estatísticas: %w", err)
	}
	return s, nil
}

// CloseDay fecha um dia. live: é o de ontem, então os membros de agora são os
// do fim dele.
func (r *Repository) CloseDay(ctx context.Context, day time.Time, live bool) error {
	mark := `UPDATE server_stats_state SET closed_through = $1 WHERE closed_through < $1`
	return r.inDay(ctx, day, mark, func(tx pgx.Tx) error {
		if err := writeDay(ctx, tx, day, live); err != nil {
			return err
		}
		joined := addDays(day, -returnTo)
		start, end := bounds(joined)
		if _, err := tx.Exec(ctx, closeReturnedSQL, joined, start, end, addDays(joined, returnFrom), day); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `DELETE FROM server_stats_moves WHERE day <= $1`, day)
		return err
	})
}

// FillDay preenche um dia de antes de as estatísticas existirem.
func (r *Repository) FillDay(ctx context.Context, day time.Time) error {
	mark := `UPDATE server_stats_state SET filled_from = $1 WHERE filled_from > $1`
	return r.inDay(ctx, day, mark, func(tx pgx.Tx) error {
		if err := writeDay(ctx, tx, day, false); err != nil {
			return err
		}
		// Quem participou só serve no maior período: do mais velho fica só o total.
		_, err := tx.Exec(ctx, `
			DELETE FROM server_stats_people
			WHERE day = $1 AND day <= (SELECT closed_through FROM server_stats_state) - $2::int`, day, maxDays)
		return err
	})
}

// inDay marca o dia no estado (mark) e roda fn na mesma transação; se o dia já
// estava marcado, não faz nada.
func (r *Repository) inDay(ctx context.Context, day time.Time, mark string, fn func(pgx.Tx) error) error {
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, mark, day)
		if err != nil || tag.RowsAffected() == 0 {
			return err
		}
		return fn(tx)
	})
	if err != nil {
		return fmt.Errorf("fechar o dia %s: %w", day.Format(time.DateOnly), err)
	}
	return nil
}

func writeDay(ctx context.Context, tx pgx.Tx, day time.Time, live bool) error {
	start, end := bounds(day)
	// Sem isto, com muitos canais o Postgres prefere ler a tabela de mensagens
	// inteira (com as DMs) a cada dia, em paralelo.
	if _, err := tx.Exec(ctx, `SET LOCAL enable_seqscan = off`); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, closeMessagesSQL, day, start, end, accountdeletion.DeletedUserID); err != nil {
		return fmt.Errorf("mensagens: %w", err)
	}
	if _, err := tx.Exec(ctx, `SET LOCAL enable_seqscan = on`); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, closeHoursSQL, day); err != nil {
		return fmt.Errorf("horários: %w", err)
	}
	if _, err := tx.Exec(ctx, closeDaysSQL, day, start, end, live); err != nil {
		return fmt.Errorf("totais: %w", err)
	}
	return nil
}

// Prune apaga o que saiu dos períodos que terminam em lastDay: quem participou
// em 90 dias, os totais em 180.
func (r *Repository) Prune(ctx context.Context, lastDay time.Time) error {
	for table, days := range map[string]int{
		"server_stats_people":   maxDays,
		"server_stats_days":     historyDays,
		"server_stats_channels": historyDays,
		"server_stats_hours":    historyDays,
	} {
		if _, err := r.db.Exec(ctx, `DELETE FROM `+table+` WHERE day <= $1::date`, addDays(lastDay, -days)); err != nil {
			return fmt.Errorf("limpar %s: %w", table, err)
		}
	}
	return nil
}
