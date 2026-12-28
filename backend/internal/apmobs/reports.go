package apmobs

import (
	"context"
	"time"
)

const (
	maxRoutes         = 200
	maxQueryRows      = 100
	maxRouteQueries   = 25
	maxQueryRoutes    = 50
	maxTracesPerKind  = 6
	maxDetailSamples  = 30
	maxRenderVersions = 20
)

// serverSource: o servidor inteiro, minuto a minuto.
type serverSource interface {
	ServerTotals(ctx context.Context, from, to time.Time) (aggregate, error)
	ServerTimeline(ctx context.Context, from, to time.Time, bucket time.Duration) ([]timelineRow, error)
	MeasuredBounds(ctx context.Context) (measuredBounds, error)
}

// routeSource: as rotas da API.
type routeSource interface {
	Routes(ctx context.Context, from, to time.Time, limit int) ([]routeAggregate, error)
	RoutesByName(ctx context.Context, from, to time.Time, routes []string) ([]routeAggregate, error)
	RouteTimeline(ctx context.Context, from, to time.Time, bucket time.Duration, route string) ([]timelineRow, error)
	RouteStatuses(ctx context.Context, from, to time.Time, route string) ([]StatusCount, error)
	Traces(ctx context.Context, from, to time.Time, route string, perBucket int) ([]StoredTrace, error)
}

// querySource: as consultas ao banco.
type querySource interface {
	Queries(ctx context.Context, from, to time.Time, route string, limit int) ([]QueryRow, error)
	QueryText(ctx context.Context, id int64) (name, sql string, err error)
	QueryRoutes(ctx context.Context, from, to time.Time, id int64, limit int) ([]QueryRouteRow, error)
	QueryTimeline(ctx context.Context, from, to time.Time, bucket time.Duration, id int64) ([]QueryPoint, error)
}

// Source é tudo o que o relatório lê (o Repository).
type Source interface {
	serverSource
	routeSource
	querySource
	renderSource
}

// Reports monta as respostas da aba Desempenho.
type Reports struct {
	server  serverSource
	routes  routeSource
	queries querySource
	render  renderSource
}

// NewReports cria o relatório a partir do repositório.
func NewReports(source Source) *Reports {
	return &Reports{server: source, routes: source, queries: source, render: source}
}

// Summary: o servidor inteiro no trecho, contra o período anterior, e a linha
// do tempo do período todo (a de cima, onde se escolhe o trecho).
func (r *Reports) Summary(ctx context.Context, w Window) (Summary, error) {
	var out Summary
	timeline, err := r.serverTimeline(ctx, w)
	if err != nil {
		return out, err
	}
	period := timeline
	periodBucket := bucketFor(w.PeriodTo.Sub(w.PeriodFrom))
	if w.Zoomed {
		rows, err := r.server.ServerTimeline(ctx, binStart(w.PeriodFrom, periodBucket), w.PeriodTo, periodBucket)
		if err != nil {
			return out, err
		}
		period = fillTimeline(w.PeriodFrom, w.PeriodTo, periodBucket, rows)
	}
	current, previous, err := r.serverTotals(ctx, w)
	if err != nil {
		return out, err
	}
	bounds, err := r.server.MeasuredBounds(ctx)
	if err != nil {
		return out, err
	}
	return Summary{
		WindowInfo: infoOf(w),
		Period:     Series{From: w.PeriodFrom, To: w.PeriodTo, BucketMinutes: int(periodBucket / time.Minute), Points: period},
		Timeline:   timeline,
		Current:    current.totals(),
		Previous:   comparableTotals(w, current, previous),
		Collection: Collection{
			FirstAt: bounds.first, LastAt: bounds.last, DetailedSince: bounds.detailed, Minutes: current.minutes, ExpectedMinutes: int(w.Span() / time.Minute),
			EveryMinutes: int(collectInterval / time.Minute), DetailsEveryMinutes: int(traceWindow / time.Minute),
			RetentionDays: int(retentionAge / (24 * time.Hour)),
		},
	}, nil
}

func (r *Reports) serverTimeline(ctx context.Context, w Window) ([]TimelinePoint, error) {
	rows, err := r.server.ServerTimeline(ctx, w.From, w.To, w.Bucket())
	if err != nil {
		return nil, err
	}
	return fillTimeline(w.From, w.To, w.Bucket(), rows), nil
}

func (r *Reports) serverTotals(ctx context.Context, w Window) (current, previous aggregate, err error) {
	if current, err = r.server.ServerTotals(ctx, w.From, w.To); err != nil {
		return current, previous, err
	}
	prev := w.Previous()
	previous, err = r.server.ServerTotals(ctx, prev.From, prev.To)
	return current, previous, err
}

// coveredBefore: o período anterior foi medido o bastante para comparar.
func coveredBefore(w Window, previous aggregate) bool {
	return float64(previous.minutes) >= w.Span().Minutes()*minPreviousCoverage
}

func comparableTotals(w Window, current, previous aggregate) *Totals {
	if !coveredBefore(w, previous) || min(current.requests, previous.requests) < minComparableRequests {
		return nil
	}
	t := previous.totals()
	return &t
}

// Attention: a lista curta do que olhar primeiro.
func (r *Reports) Attention(ctx context.Context, w Window) ([]AttentionItem, error) {
	current, previous, err := r.serverTotals(ctx, w)
	if err != nil {
		return nil, err
	}
	routes, err := r.routeRows(ctx, w, current, previous)
	if err != nil {
		return nil, err
	}
	queries, err := r.queryRows(ctx, w, current, "", maxRouteQueries)
	if err != nil {
		return nil, err
	}
	screens, err := r.render.RenderScreens(ctx, w.From, w.To)
	if err != nil {
		return nil, err
	}
	return buildAttention(attentionInput{routes: routes, queries: queries, screens: screenRows(screens, nil)}), nil
}

// Endpoints: a tabela de rotas (e os totais, que o app antigo mostra dela).
func (r *Reports) Endpoints(ctx context.Context, w Window) (EndpointsOverview, error) {
	current, previous, err := r.serverTotals(ctx, w)
	if err != nil {
		return EndpointsOverview{}, err
	}
	rows, err := r.routeRows(ctx, w, current, previous)
	if err != nil {
		return EndpointsOverview{}, err
	}
	timeline, err := r.serverTimeline(ctx, w)
	if err != nil {
		return EndpointsOverview{}, err
	}
	totals := current.totals()
	return EndpointsOverview{
		WindowInfo: infoOf(w), ProblemMs: totals.P95Ms, TypicalMs: totals.P50Ms,
		RequestsPerMin: totals.RequestsPerMin, TotalRequests: totals.Requests,
		Timeline: timeline, Endpoints: rows,
	}, nil
}

func (r *Reports) routeRows(ctx context.Context, w Window, current, previous aggregate) ([]EndpointRow, error) {
	list, err := r.routes.Routes(ctx, w.From, w.To, maxRoutes)
	if err != nil {
		return nil, err
	}
	before := map[string]aggregate{}
	if coveredBefore(w, previous) && len(list) > 0 {
		if before, err = r.routesBefore(ctx, w, list); err != nil {
			return nil, err
		}
	}
	return endpointRows(list, before, current), nil
}

func (r *Reports) routesBefore(ctx context.Context, w Window, list []routeAggregate) (map[string]aggregate, error) {
	names := make([]string, len(list))
	for i, item := range list {
		names[i] = item.route
	}
	prev := w.Previous()
	rows, err := r.routes.RoutesByName(ctx, prev.From, prev.To, names)
	if err != nil {
		return nil, err
	}
	out := make(map[string]aggregate, len(rows))
	for _, row := range rows {
		out[row.route] = row.aggregate
	}
	return out, nil
}

// EndpointDetail: tudo de uma rota.
func (r *Reports) EndpointDetail(ctx context.Context, w Window, route string) (EndpointDetail, error) {
	server, serverBefore, err := r.serverTotals(ctx, w)
	if err != nil {
		return EndpointDetail{}, err
	}
	current, err := r.routeTotals(ctx, w, route, server.minutes)
	if err != nil {
		return EndpointDetail{}, err
	}
	previous, err := r.routeTotals(ctx, w.Previous(), route, serverBefore.minutes)
	if err != nil {
		return EndpointDetail{}, err
	}
	d := endpointDetail(route, current)
	d.WindowInfo = infoOf(w)
	d.Previous = comparableTotals(w, current, previous)
	if d.Timeline, err = r.routeTimeline(ctx, w, route); err != nil {
		return d, err
	}
	if d.Statuses, err = list(r.routes.RouteStatuses(ctx, w.From, w.To, route)); err != nil {
		return d, err
	}
	if d.Queries, err = r.queryRows(ctx, w, current, route, maxRouteQueries); err != nil {
		return d, err
	}
	d.Traces, err = list(r.routes.Traces(ctx, w.From, w.To, route, maxTracesPerKind))
	return d, err
}

func (r *Reports) routeTotals(ctx context.Context, w Window, route string, minutes int) (aggregate, error) {
	rows, err := r.routes.RoutesByName(ctx, w.From, w.To, []string{route})
	if err != nil || len(rows) == 0 {
		return aggregate{minutes: minutes}, err
	}
	a := rows[0].aggregate
	a.minutes = minutes
	return a, nil
}

func (r *Reports) routeTimeline(ctx context.Context, w Window, route string) ([]TimelinePoint, error) {
	measured, err := r.serverTimeline(ctx, w)
	if err != nil {
		return nil, err
	}
	rows, err := r.routes.RouteTimeline(ctx, w.From, w.To, w.Bucket(), route)
	if err != nil {
		return nil, err
	}
	return fillRoute(measured, rows), nil
}

// list troca a lista nula por vazia (o app espera [] no JSON).
func list[T any](items []T, err error) ([]T, error) {
	if items == nil {
		items = []T{}
	}
	return items, err
}
