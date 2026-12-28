package apptrace

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

func TestTraceFinishAndNPlusOne(t *testing.T) {
	start := time.Date(2026, 12, 27, 12, 0, 0, 0, time.UTC)
	tr := NewTrace(start)

	tr.RecordQuery(2, 10, "SELECT * FROM devices WHERE id = 1", nil)
	tr.RecordQuery(14, 12, "SELECT * FROM devices WHERE id = 2", nil)
	tr.RecordQuery(28, 8, "SELECT * FROM devices WHERE id = 3", errors.New("boom"))
	tr.RecordSpan(Span{Kind: KindOther, Name: "POST external", OffsetMs: 40, DurationMs: 20})

	got := tr.Finish("GET /devices", 200, "application/json; charset=utf-8", start.Add(100*time.Millisecond))
	if got.ResponseKind != "json" {
		t.Fatalf("kind = %q, want json", got.ResponseKind)
	}
	if !got.HasNPlusOne {
		t.Fatalf("esperava deteccao de N+1")
	}
	if got.QueryCount != 3 || len(got.Spans) != 4 {
		t.Fatalf("queries=%d spans=%d", got.QueryCount, len(got.Spans))
	}
	if got.DBMs != 30 || got.OtherMs != 20 || got.AppMs != 50 {
		t.Fatalf("db=%v other=%v app=%v", got.DBMs, got.OtherMs, got.AppMs)
	}
	if !got.Spans[2].Error {
		t.Fatalf("esperava erro marcado no terceiro span")
	}
}

func TestTraceCapsSpansAndResponseKinds(t *testing.T) {
	start := time.Now()
	tr := NewTrace(start)
	for i := 0; i < maxSpansPerTrace+10; i++ {
		tr.RecordQuery(1, 1, "SELECT 1", nil)
	}
	got := tr.Finish("GET /x", 500, "text/plain", start.Add(10*time.Millisecond))
	if len(got.Spans) != maxSpansPerTrace {
		t.Fatalf("len(spans) = %d, want %d", len(got.Spans), maxSpansPerTrace)
	}
	if got.QueryCount != maxSpansPerTrace+10 {
		t.Fatalf("queryCount = %d", got.QueryCount)
	}
	if got.ResponseKind != "error" {
		t.Fatalf("kind = %q, want error", got.ResponseKind)
	}
	if responseKindOf(200, "text/html") != "other" {
		t.Fatalf("esperava other para text/html")
	}
}

func TestStartSpanWithAndWithoutContext(t *testing.T) {
	// Sem trace no contexto: no-op seguro.
	StartSpan(context.Background(), KindOther, "noop")(nil)

	if FromContext(nil) != nil {
		t.Fatalf("esperava nil para contexto nil")
	}

	tr := NewTrace(time.Now())
	ctx := WithTrace(context.Background(), tr)
	end := StartSpan(ctx, KindOther, "livekit")
	end(errors.New("timeout"))
	if len(tr.spans) != 1 || tr.spans[0].Name != "livekit" || !tr.spans[0].Error {
		t.Fatalf("span inesperado: %+v", tr.spans)
	}
}

// Um lote vai e volta numa viagem só, e begin/commit se repetem em todo pedido
// com mais de uma transação: nenhum dos dois é N+1.
func TestLoteETransacaoNaoSaoNPlusOne(t *testing.T) {
	tracer := NewPGXTracer()
	tr := NewTrace(time.Now())
	ctx := WithTrace(context.Background(), tr)
	batch := tracer.TraceBatchStart(ctx, nil, pgx.TraceBatchStartData{})
	for range 5 {
		tracer.TraceBatchQuery(batch, nil, pgx.TraceBatchQueryData{SQL: "INSERT INTO logs VALUES ($1)"})
		tr.RecordQuery(0, 1, "begin", nil)
	}
	if got := tr.Finish("POST /x", 200, "application/json", time.Now()); got.HasNPlusOne {
		t.Fatalf("lote e transação viraram N+1")
	}
}

// O teto é dos exemplos guardados: o tempo de banco conta todas as consultas
// (é justamente no N+1 que ele passa do teto).
func TestTempoDeBancoContaAlemDoTeto(t *testing.T) {
	start := time.Now()
	tr := NewTrace(start)
	for range maxSpansPerTrace * 2 {
		tr.RecordQuery(0, 1, "SELECT 1 FROM a", nil)
	}
	got := tr.Finish("GET /x", 200, "", start.Add(time.Second))
	if got.DBMs != maxSpansPerTrace*2 || len(got.Spans) != maxSpansPerTrace {
		t.Fatalf("db = %v ms em %d spans", got.DBMs, len(got.Spans))
	}
	tr.RecordQuery(0, 1, "SELECT 1 FROM a", nil)
	if tr.queryCount != maxSpansPerTrace*2 {
		t.Fatalf("consulta depois do fim do pedido entrou na conta")
	}
}
