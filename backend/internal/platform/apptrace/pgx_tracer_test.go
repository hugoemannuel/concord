package apptrace

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

func TestPGXTracerIgnoresUntracedContext(t *testing.T) {
	tracer := NewPGXTracer()
	ctx := context.Background()
	if got := tracer.TraceQueryStart(ctx, nil, pgx.TraceQueryStartData{SQL: "SELECT 1"}); got != ctx {
		t.Fatalf("nao deveria embrulhar contexto sem trace")
	}
	tracer.TraceQueryEnd(ctx, nil, pgx.TraceQueryEndData{})
	if got := tracer.TraceBatchStart(ctx, nil, pgx.TraceBatchStartData{}); got != ctx {
		t.Fatalf("nao deveria embrulhar contexto sem trace no batch")
	}
	tracer.TraceBatchQuery(ctx, nil, pgx.TraceBatchQueryData{SQL: "SELECT 1"})
	tracer.TraceBatchEnd(ctx, nil, pgx.TraceBatchEndData{})
}

func TestPGXTracerRecordsQueryAndBatch(t *testing.T) {
	tracer := NewPGXTracer()
	tr := NewTrace(time.Now())
	ctx := WithTrace(context.Background(), tr)

	qCtx := tracer.TraceQueryStart(ctx, nil, pgx.TraceQueryStartData{SQL: "SELECT * FROM users WHERE id = 42"})
	tracer.TraceQueryEnd(qCtx, nil, pgx.TraceQueryEndData{})

	bCtx := tracer.TraceBatchStart(ctx, nil, pgx.TraceBatchStartData{})
	tracer.TraceBatchQuery(bCtx, nil, pgx.TraceBatchQueryData{SQL: "INSERT INTO logs VALUES (1)"})
	tracer.TraceBatchEnd(bCtx, nil, pgx.TraceBatchEndData{})

	bErrCtx := tracer.TraceBatchStart(ctx, nil, pgx.TraceBatchStartData{})
	tracer.TraceBatchEnd(bErrCtx, nil, pgx.TraceBatchEndData{Err: errors.New("falhou")})

	if tr.queryCount != 3 || len(tr.spans) != 3 {
		t.Fatalf("queryCount=%d spans=%d", tr.queryCount, len(tr.spans))
	}
	if tr.spans[0].Name != "SELECT FROM users" {
		t.Fatalf("span[0].Name = %q", tr.spans[0].Name)
	}
	if tr.spans[2].Name != "BATCH" || !tr.spans[2].Error {
		t.Fatalf("span[2] inesperado: %+v", tr.spans[2])
	}
}
