package usageobs

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	// personDays: por quantos dias a linha de cada pessoa fica (30 fechados e o de
	// hoje). É o mínimo para contar as pessoas do mês e a volta do 30º ao 36º dia.
	personDays = 31
	// totalDays: por quantos dias ficam os totais, que não têm ninguém.
	totalDays = 730
	// maxVersions: quantas versões do app entram nos totais de um dia.
	maxVersions = 20
)

// CloseRepository fecha os dias.
type CloseRepository struct{ db *pgxpool.Pool }

func NewCloseRepository(db *pgxpool.Pool) *CloseRepository { return &CloseRepository{db: db} }

// State: até onde o fechamento já foi (usage_state).
type State struct {
	FirstDay, SignalsSince, ClosedThrough time.Time
}

func readState(ctx context.Context, db interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}) (State, error) {
	var st State
	err := db.QueryRow(ctx, `SELECT first_day, signals_since, closed_through FROM usage_state`).
		Scan(&st.FirstDay, &st.SignalsSince, &st.ClosedThrough)
	if err != nil {
		return State{}, fmt.Errorf("ler o estado do uso: %w", err)
	}
	return st, nil
}

func (r *CloseRepository) State(ctx context.Context) (State, error) { return readState(ctx, r.db) }

// StartCounting anota desde quando cada função é contada. Na primeira vez, as do
// banco começam no primeiro dia do passado que a origem ainda tem; depois disso,
// função nova na lista começa a contar hoje.
func (r *CloseRepository) StartCounting(ctx context.Context, features []Feature, today time.Time) error {
	var keys []string
	var history []int32
	for _, f := range features {
		if f.Source == Unmeasured {
			continue
		}
		keys = append(keys, f.Key)
		history = append(history, historyOf(f))
	}
	_, err := r.db.Exec(ctx, `INSERT INTO usage_feature_since (feature, day)
		SELECT n.feature, CASE
			WHEN n.history < 0 OR EXISTS (SELECT 1 FROM usage_feature_since) THEN $3::date
			ELSE GREATEST(st.first_day, $3::date - n.history)
		END
		FROM unnest($1::text[], $2::int[]) AS n (feature, history), usage_state st
		ON CONFLICT DO NOTHING`, keys, history, today)
	if err != nil {
		return fmt.Errorf("anotar desde quando se conta: %w", err)
	}
	return nil
}

// historyOf: quantos dias para trás dá para contar (-1 = só daqui para a frente).
func historyOf(f Feature) int32 {
	switch {
	case f.Source != FromDB:
		return -1
	case f.History > 0:
		return int32(f.History)
	default:
		return totalDays
	}
}

// step é uma parte do fechamento; $1 é sempre o dia.
type step struct{ name, sql string }

// closeSteps: da linha de cada pessoa para os totais. Janela que começa antes do
// primeiro dia contado não é gravada: seria um número menor do que o real.
var closeSteps = []step{
	{"pessoas ativas", `WITH active AS (
			SELECT user_id, day FROM usage_people WHERE day > $1::date - 30 AND day <= $1
			UNION
			SELECT user_id, day FROM usage_presence WHERE day > $1::date - 30 AND day <= $1
		)
		INSERT INTO usage_active_totals (day, days, slice, people)
		SELECT $1, w.days, 'todos', (SELECT count(DISTINCT user_id) FROM active a WHERE a.day > $1::date - w.days)
		FROM (VALUES (1), (7), (30)) AS w (days), usage_state st
		WHERE st.first_day <= $1::date - w.days + 1
		ON CONFLICT (day, days, slice, value) DO UPDATE SET people = EXCLUDED.people`},
	{"pessoas com o app que já conta", `INSERT INTO usage_active_totals (day, days, slice, people)
		SELECT $1, w.days, s.slice, (SELECT count(DISTINCT user_id) FROM usage_presence
			WHERE day > $1::date - w.days AND day <= $1 AND (s.android OR platform <> 'android'))
		FROM (VALUES (1), (7), (30)) AS w (days), (VALUES ('com_sinal', TRUE), ('com_sinal_pc', FALSE)) AS s (slice, android), usage_state st
		WHERE st.signals_since <= $1::date - w.days + 1
		ON CONFLICT (day, days, slice, value) DO UPDATE SET people = EXCLUDED.people`},
	{"plataformas", `INSERT INTO usage_active_totals (day, days, slice, value, people)
		SELECT $1, w.days, 'plataforma', p.platform, count(DISTINCT p.user_id)
		FROM (VALUES (1), (7), (30)) AS w (days)
		JOIN usage_presence p ON p.day > $1::date - w.days AND p.day <= $1
		GROUP BY w.days, p.platform
		ON CONFLICT (day, days, slice, value) DO UPDATE SET people = EXCLUDED.people`},
	// Cada pessoa conta uma vez por plataforma, na versão mais recente que usou.
	{"versões", fmt.Sprintf(`INSERT INTO usage_active_totals (day, days, slice, value, people)
		SELECT $1, days, 'versao', app_version, people FROM (
			SELECT days, app_version, count(DISTINCT user_id) AS people,
				row_number() OVER (PARTITION BY days ORDER BY count(DISTINCT user_id) DESC, app_version DESC) AS place
			FROM (
				SELECT DISTINCT ON (w.days, p.user_id, p.platform) w.days, p.user_id, p.app_version
				FROM (VALUES (1), (7), (30)) AS w (days)
				JOIN usage_presence p ON p.day > $1::date - w.days AND p.day <= $1
				ORDER BY w.days, p.user_id, p.platform, p.day DESC
			) latest GROUP BY days, app_version
		) ranked WHERE place <= %d
		ON CONFLICT (day, days, slice, value) DO UPDATE SET people = EXCLUDED.people`, maxVersions)},
	{"funções", `INSERT INTO usage_feature_totals (day, days, feature, people, times, returnable, returned)
		SELECT $1, u.days, u.feature, count(*), sum(u.times),
			CASE WHEN u.days = 30 THEN count(*) FILTER (WHERE u.first <= $1::date - 7) END,
			CASE WHEN u.days = 30 THEN count(*) FILTER (WHERE u.last - u.first >= 7) END
		FROM (
			SELECT w.days, p.feature, p.user_id, sum(p.times) AS times, min(p.day) AS first, max(p.day) AS last
			FROM (VALUES (7), (30)) AS w (days)
			JOIN usage_people p ON p.day > $1::date - w.days AND p.day <= $1
			GROUP BY w.days, p.feature, p.user_id
		) u
		JOIN usage_feature_since s ON s.feature = u.feature AND s.day <= $1::date - u.days + 1
		GROUP BY u.days, u.feature
		ON CONFLICT (day, days, feature) DO UPDATE SET people = EXCLUDED.people, times = EXCLUDED.times,
			returnable = EXCLUDED.returnable, returned = EXCLUDED.returned`},
}

// returnWindow: a volta de quem criou a conta há `after` a `until` dias. Só é
// contada quando o último dia da janela fecha.
type returnWindow struct {
	column       string
	after, until int
}

var returnWindows = []returnWindow{{"d1", 1, 1}, {"d7", 7, 13}, {"d30", 30, 36}}

// CloseDay conta um dia, grava os totais e apaga o que venceu, tudo de uma vez.
func (r *CloseRepository) CloseDay(ctx context.Context, day time.Time) error {
	err := pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		if err := derive(ctx, tx, day); err != nil {
			return err
		}
		for _, s := range closeSteps {
			if _, err := tx.Exec(ctx, s.sql, day); err != nil {
				return fmt.Errorf("%s: %w", s.name, err)
			}
		}
		if err := closeSignups(ctx, tx, day); err != nil {
			return err
		}
		return finishDay(ctx, tx, day)
	})
	if err != nil {
		return fmt.Errorf("fechar o uso de %s: %w", day.Format(time.DateOnly), err)
	}
	return nil
}

// closeSignups conta as contas novas do dia e quem voltou das que venceram hoje.
func closeSignups(ctx context.Context, tx pgx.Tx, day time.Time) error {
	start, end := bounds(day)
	if _, err := tx.Exec(ctx, `INSERT INTO usage_signups (day, signups)
		SELECT $1, count(*) FROM `+people+` p WHERE p.created_at >= $2 AND p.created_at < $3
		ON CONFLICT (day) DO UPDATE SET signups = EXCLUDED.signups`, day, start, end); err != nil {
		return fmt.Errorf("contas novas: %w", err)
	}
	for _, w := range returnWindows {
		signup := addDays(day, -w.until)
		start, end := bounds(signup)
		if _, err := tx.Exec(ctx, `UPDATE usage_signups SET `+w.column+` = (
				SELECT count(*) FROM `+people+` p
				WHERE p.created_at >= $2 AND p.created_at < $3 AND (
					EXISTS (SELECT 1 FROM usage_people u WHERE u.user_id = p.id AND u.day BETWEEN $4 AND $5)
					OR EXISTS (SELECT 1 FROM usage_presence u WHERE u.user_id = p.id AND u.day BETWEEN $4 AND $5)
				)
			) WHERE day = $1`, signup, start, end, addDays(signup, w.after), day); err != nil {
			return fmt.Errorf("volta %s: %w", w.column, err)
		}
	}
	return nil
}

func finishDay(ctx context.Context, tx pgx.Tx, day time.Time) error {
	oldPerson, oldTotal := addDays(day, 1-personDays), addDays(day, -totalDays)
	for _, s := range []struct {
		sql string
		at  time.Time
	}{
		{`DELETE FROM usage_people WHERE day <= $1`, oldPerson},
		{`DELETE FROM usage_presence WHERE day <= $1`, oldPerson},
		{`DELETE FROM usage_active_totals WHERE day <= $1`, oldTotal},
		{`DELETE FROM usage_feature_totals WHERE day <= $1`, oldTotal},
		{`DELETE FROM usage_signups WHERE day <= $1`, oldTotal},
		{`UPDATE usage_state SET closed_through = $1`, day},
	} {
		if _, err := tx.Exec(ctx, s.sql, s.at); err != nil {
			return fmt.Errorf("terminar o dia: %w", err)
		}
	}
	return nil
}
