package apmobs

import (
	"context"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
)

// renderSource: as medições de tela que o app manda.
type renderSource interface {
	RenderTotals(ctx context.Context, from, to time.Time, screen string) (renderAggregate, error)
	RenderTimeline(ctx context.Context, from, to time.Time, bucket time.Duration, screen string) ([]renderPoint, error)
	RenderScreens(ctx context.Context, from, to time.Time) ([]screenAggregate, error)
	RenderVersions(ctx context.Context, from, to time.Time, screen string, limit int) ([]RenderVersionRow, error)
	RenderSamples(ctx context.Context, from, to time.Time, screen string, limit int) ([]RenderSample, error)
}

// renderBlock é o que a visão geral e o detalhe da tela têm em comum.
type renderBlock struct {
	total    renderAggregate
	previous *RenderTotals
	timeline []TimelinePoint
	versions []RenderVersionRow
}

func (r *Reports) renderBlock(ctx context.Context, w Window, screen string) (renderBlock, error) {
	var b renderBlock
	var err error
	if b.total, err = r.render.RenderTotals(ctx, w.From, w.To, screen); err != nil {
		return b, err
	}
	prev := w.Previous()
	before, err := r.render.RenderTotals(ctx, prev.From, prev.To, screen)
	if err != nil {
		return b, err
	}
	b.previous = comparableRender(b.total, before)
	points, err := r.render.RenderTimeline(ctx, w.From, w.To, w.Bucket(), screen)
	if err != nil {
		return b, err
	}
	b.timeline = fillRenderTimeline(axis(w.From, w.To, w.Bucket()), points, w.Bucket())
	b.versions, err = list(r.render.RenderVersions(ctx, w.From, w.To, screen, maxRenderVersions))
	return b, err
}

func comparableRender(now, before renderAggregate) *RenderTotals {
	if min(now.renders, before.renders) < minComparableRenders {
		return nil
	}
	t := before.totals()
	return &t
}

// fillRenderTimeline: Errors são os desenhos acima de 16 ms. Minutes fica zero
// sem medição nenhuma (ninguém com o app aberto, ou o lote ainda não chegou).
func fillRenderTimeline(times []time.Time, points []renderPoint, bucket time.Duration) []TimelinePoint {
	byAt := make(map[int64]renderPoint, len(points))
	for _, p := range points {
		byAt[p.at.Unix()] = p
	}
	out := make([]TimelinePoint, 0, len(times))
	for _, at := range times {
		p := TimelinePoint{At: at}
		if row, ok := byAt[at.Unix()]; ok && row.renders > 0 {
			p50, p95 := row.quantile(0.50), row.quantile(0.95)
			p = TimelinePoint{
				At: at, P50Ms: &p50, P95Ms: &p95, Count: row.renders, Errors: row.slowRenders,
				Minutes: bucket.Minutes(), Rate: float64(row.renders) / bucket.Minutes(),
			}
		}
		out = append(out, p)
	}
	return out
}

// Render: todas as telas no trecho.
func (r *Reports) Render(ctx context.Context, w Window) (RenderOverview, error) {
	block, err := r.renderBlock(ctx, w, "")
	if err != nil {
		return RenderOverview{}, err
	}
	screens, err := r.render.RenderScreens(ctx, w.From, w.To)
	if err != nil {
		return RenderOverview{}, err
	}
	prev := w.Previous()
	before, err := r.render.RenderScreens(ctx, prev.From, prev.To)
	if err != nil {
		return RenderOverview{}, err
	}
	totals := block.total.totals()
	return RenderOverview{
		WindowInfo: infoOf(w), ProblemMs: totals.P95Ms, TypicalMs: totals.P50Ms,
		RendersPerMin: ratio(float64(totals.Renders), w.Span().Minutes()), TotalRenders: totals.Renders,
		Current: totals, Previous: block.previous,
		Timeline: block.timeline, Versions: block.versions, Screens: screenRows(screens, before),
	}, nil
}

// RenderDetail: uma tela.
func (r *Reports) RenderDetail(ctx context.Context, w Window, screen string) (RenderDetail, error) {
	block, err := r.renderBlock(ctx, w, screen)
	if err != nil {
		return RenderDetail{}, err
	}
	samples, err := list(r.render.RenderSamples(ctx, w.From, w.To, screen, maxDetailSamples))
	if err != nil {
		return RenderDetail{}, err
	}
	a := block.total
	t := a.totals()
	return RenderDetail{
		WindowInfo: infoOf(w), Screen: screen, Renders: t.Renders, SlowRenders: t.SlowRenders,
		AvgMs: t.AvgMs, AvgBaseMs: ratio(a.baseTotalMs, float64(a.renders)),
		MemoSavedPct: MemoSavedPercent(a.totalMs, a.baseTotalMs),
		P50Ms:        t.P50Ms, P95Ms: t.P95Ms, MaxMs: t.MaxMs, Current: t, Previous: block.previous,
		Timeline: block.timeline, Distribution: BuildDistribution(a.buckets, apptrace.RenderBounds),
		Versions: block.versions, Samples: samples,
	}, nil
}

func screenRows(rows, before []screenAggregate) []RenderScreenRow {
	maxRenders, grandTotal := 0, 0.0
	for _, s := range rows {
		maxRenders = max(maxRenders, s.renders)
		grandTotal += s.totalMs
	}
	previous := make(map[[2]string]renderAggregate, len(before))
	for _, s := range before {
		previous[[2]string{s.screen, s.phase}] = s.renderAggregate
	}
	out := make([]RenderScreenRow, 0, len(rows))
	for _, s := range rows {
		row := screenRow(s)
		row.Popularity = PopularityScore(s.renders, maxRenders)
		row.Agony = AgonyScore(s.totalMs, grandTotal, row.ProblemMs)
		if prev, ok := previous[[2]string{s.screen, s.phase}]; ok {
			row.PrevProblemMs = comparableQuantile(s.renders, prev.renders, minComparableRenders, prev.quantile)
		}
		out = append(out, row)
	}
	return out
}

func screenRow(s screenAggregate) RenderScreenRow {
	t := s.totals()
	return RenderScreenRow{
		Screen: s.screen, Phase: s.phase, Renders: s.renders, SlowRenders: s.slowRenders, SlowPct: int(t.SlowPct),
		TypicalMs: t.P50Ms, ProblemMs: t.P95Ms, MaxMs: t.MaxMs, AvgMs: t.AvgMs, TotalMs: s.totalMs,
		AvgBaseMs:    ratio(s.baseTotalMs, float64(s.renders)),
		MemoSavedPct: MemoSavedPercent(s.totalMs, s.baseTotalMs),
	}
}
