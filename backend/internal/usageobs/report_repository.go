package usageobs

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	// seriesDays: até onde vai o gráfico de pessoas ativas.
	seriesDays = 90
	// cohortWeeks: quantas semanas de cadastro aparecem.
	cohortWeeks = 12
)

// ReportRepository lê os totais do painel: nunca as tabelas com pessoa.
type ReportRepository struct{ db *pgxpool.Pool }

func NewReportRepository(db *pgxpool.Pool) *ReportRepository { return &ReportRepository{db: db} }

// Load lê tudo de um período que termina no último dia fechado.
func (r *ReportRepository) Load(ctx context.Context, days int) (reportData, error) {
	in := reportData{days: days}
	var err error
	if in.state, err = readState(ctx, r.db); err != nil {
		return in, err
	}
	through := in.state.ClosedThrough
	before := addDays(through, -days)
	for _, load := range []func() error{
		func() (err error) { in.now, err = r.active(ctx, through); return },
		func() (err error) { in.before, err = r.active(ctx, before); return },
		func() (err error) { in.feature, err = r.features(ctx, through, days); return },
		func() (err error) { in.was, err = r.features(ctx, before, days); return },
		func() (err error) { in.month, err = r.features(ctx, through, 30); return },
		func() (err error) { in.since, err = r.since(ctx); return },
		func() (err error) { in.series, err = r.series(ctx, through); return },
		func() (err error) { in.signups, err = r.signups(ctx, through); return },
	} {
		if err := load(); err != nil {
			return in, fmt.Errorf("ler o uso: %w", err)
		}
	}
	return in, nil
}

func (r *ReportRepository) active(ctx context.Context, day time.Time) (map[activeKey]int, error) {
	totals := map[activeKey]int{}
	var k activeKey
	var people int
	rows, err := r.db.Query(ctx, `SELECT days, slice, value, people FROM usage_active_totals WHERE day = $1`, day)
	if err != nil {
		return nil, err
	}
	_, err = pgx.ForEachRow(rows, []any{&k.days, &k.slice, &k.value, &people}, func() error {
		totals[k] = people
		return nil
	})
	return totals, err
}

func (r *ReportRepository) features(ctx context.Context, day time.Time, days int) (map[string]FeatureTotal, error) {
	totals := map[string]FeatureTotal{}
	rows, err := r.db.Query(ctx, `SELECT feature, people, times, returnable, returned
		FROM usage_feature_totals WHERE day = $1 AND days = $2`, day, days)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var key string
		var t FeatureTotal
		if err := rows.Scan(&key, &t.People, &t.Times, &t.Returnable, &t.Returned); err != nil {
			rows.Close()
			return nil, err
		}
		totals[key] = t
	}
	return totals, rows.Err()
}

func (r *ReportRepository) since(ctx context.Context) (map[string]time.Time, error) {
	since := map[string]time.Time{}
	var key string
	var day time.Time
	rows, err := r.db.Query(ctx, `SELECT feature, day FROM usage_feature_since`)
	if err != nil {
		return nil, err
	}
	_, err = pgx.ForEachRow(rows, []any{&key, &day}, func() error {
		since[key] = day
		return nil
	})
	return since, err
}

func (r *ReportRepository) series(ctx context.Context, through time.Time) ([]ActiveDay, error) {
	rows, err := r.db.Query(ctx, `SELECT day, max(people) FILTER (WHERE days = 1),
			max(people) FILTER (WHERE days = 7), max(people) FILTER (WHERE days = 30)
		FROM usage_active_totals WHERE slice = 'todos' AND day > $1 AND day <= $2 GROUP BY day ORDER BY day`,
		addDays(through, -seriesDays), through)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (ActiveDay, error) {
		var day time.Time
		var one, week, month *int
		err := row.Scan(&day, &one, &week, &month)
		return ActiveDay{Day: day.Format(time.DateOnly), People: shown(one), Week: shown(week), Month: shown(month)}, err
	})
}

// signups: semanas inteiras, para a primeira não sair pela metade.
func (r *ReportRepository) signups(ctx context.Context, through time.Time) ([]SignupDay, error) {
	monday := addDays(through, -(int(through.Weekday())+6)%7)
	rows, err := r.db.Query(ctx, `SELECT day, signups, d1, d7, d30 FROM usage_signups WHERE day >= $1 AND day <= $2 ORDER BY day`,
		addDays(monday, -7*(cohortWeeks-1)), through)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (SignupDay, error) {
		var d SignupDay
		err := row.Scan(&d.Day, &d.Signups, &d.D1, &d.D7, &d.D30)
		return d, err
	})
}
