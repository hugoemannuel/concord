package apptrace

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
)

type querySpanKey struct{}
type batchSpanKey struct{}

type pendingQuery struct {
	sql   string
	start time.Time
}

type pendingBatch struct {
	count int
	start time.Time
}

// PGXTracer implementa pgx.QueryTracer e pgx.BatchTracer, gravando cada query
// no Trace presente no contexto. Fora de pedidos HTTP, não faz nenhuma alocação.
type PGXTracer struct{}

// NewPGXTracer devolve um novo rastreador para o pgxpool.
func NewPGXTracer() *PGXTracer { return &PGXTracer{} }

func (p *PGXTracer) TraceQueryStart(ctx context.Context, _ *pgx.Conn, data pgx.TraceQueryStartData) context.Context {
	if FromContext(ctx) == nil {
		return ctx
	}
	return context.WithValue(ctx, querySpanKey{}, &pendingQuery{sql: data.SQL, start: time.Now()})
}

func (p *PGXTracer) TraceQueryEnd(ctx context.Context, _ *pgx.Conn, data pgx.TraceQueryEndData) {
	tr := FromContext(ctx)
	pq, ok := ctx.Value(querySpanKey{}).(*pendingQuery)
	if tr == nil || !ok {
		return
	}
	now := time.Now()
	tr.RecordQuery(msSince(tr.start, pq.start), msSince(pq.start, now), pq.sql, data.Err)
}

func (p *PGXTracer) TraceBatchStart(ctx context.Context, _ *pgx.Conn, _ pgx.TraceBatchStartData) context.Context {
	if FromContext(ctx) == nil {
		return ctx
	}
	return context.WithValue(ctx, batchSpanKey{}, &pendingBatch{start: time.Now()})
}

func (p *PGXTracer) TraceBatchQuery(ctx context.Context, _ *pgx.Conn, data pgx.TraceBatchQueryData) {
	tr := FromContext(ctx)
	pb, ok := ctx.Value(batchSpanKey{}).(*pendingBatch)
	if tr == nil || !ok {
		return
	}
	now := time.Now()
	pb.count++
	tr.recordQuery(msSince(tr.start, pb.start), msSince(pb.start, now), ShapeOf(data.SQL), data.Err != nil, true)
	pb.start = now
}

func (p *PGXTracer) TraceBatchEnd(ctx context.Context, _ *pgx.Conn, data pgx.TraceBatchEndData) {
	tr := FromContext(ctx)
	pb, ok := ctx.Value(batchSpanKey{}).(*pendingBatch)
	if tr == nil || !ok || data.Err == nil || pb.count > 0 {
		return
	}
	now := time.Now()
	tr.RecordQuery(msSince(tr.start, pb.start), msSince(pb.start, now), "BATCH", data.Err)
}
