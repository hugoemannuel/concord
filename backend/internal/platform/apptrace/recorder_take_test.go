package apptrace

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func traced(route string, status int, ms float64, sqls ...string) (Summary, *Trace) {
	start := time.Date(2026, 12, 27, 12, 0, 0, 0, time.UTC)
	tr := NewTrace(start)
	for _, sql := range sqls {
		tr.RecordQuery(0, 2, sql, nil)
	}
	return tr.Finish(route, status, "application/json", start.Add(time.Duration(ms*float64(time.Millisecond)))), tr
}

func record(r *Recorder, route string, status int, ms float64, sqls ...string) {
	s, tr := traced(route, status, ms, sqls...)
	r.record(s, tr.queries)
}

// O total do minuto conta todas as rotas, inclusive as que ficam fora do teto,
// e separa o que o servidor falhou (5xx) do que ele recusou (4xx).
func TestTakeMinuteTotalContaTodasAsRotas(t *testing.T) {
	r := NewRecorder(Config{})
	record(r, "GET /a", 200, 300, "SELECT 1 FROM a")
	record(r, "GET /b", 200, 100)
	record(r, "GET /c", 404, 1)
	record(r, "GET /d", 500, 5)
	record(r, "GET /d", 502, 5)

	got := r.TakeMinute(2)
	if got.Total.Requests != 5 || got.Total.Errors != 3 || got.Total.Errors5xx != 2 || got.Total.QueryCount != 1 {
		t.Fatalf("total = %+v", got.Total)
	}
	if got.Total.MaxMs < 299 || got.Total.TotalMs < 410 || len(got.Total.Buckets) != len(Bounds)+1 {
		t.Fatalf("tempos do total = %+v", got.Total)
	}
	// Rota falhando entra na frente, mesmo gastando pouco tempo.
	if len(got.Endpoints) != 3 || got.Endpoints[0].Route != "GET /d" || got.Endpoints[1].Route != "GET /a" {
		t.Fatalf("rotas = %+v", got.Endpoints)
	}
	if s := got.Endpoints[0].Statuses; s[500] != 1 || s[502] != 1 || got.Endpoints[0].Errors5xx != 2 {
		t.Fatalf("status = %+v", got.Endpoints[0])
	}
	// As que não couberam vão somadas: a soma das rotas bate com o total.
	if rest := got.Endpoints[2]; rest.Route != OtherRoutes || rest.Requests != 2 || rest.Statuses[404] != 1 || rest.TotalMs != 101 {
		t.Fatalf("resto = %+v", rest)
	}
	if empty := r.TakeMinute(2); empty.Total.Requests != 0 || len(empty.Endpoints) != 0 {
		t.Fatalf("a janela não zerou: %+v", empty)
	}
}

func TestTakeQueriesJuntaPorConsultaERota(t *testing.T) {
	r := NewRecorder(Config{})
	record(r, "GET /a", 200, 10, "SELECT 1 FROM x WHERE id = 1", "SELECT 1 FROM x WHERE id = 2", "SELECT 1 FROM x WHERE id = 3")
	record(r, "GET /a", 200, 10, "SELECT 1 FROM x WHERE id = 9")
	record(r, "GET /b", 200, 10, "SELECT 1 FROM x WHERE id = 1")
	record(r, "GET /b", 200, 10, "SELECT 1 FROM y")

	got := r.TakeQueries(2)
	if len(got) != 2 {
		t.Fatalf("teto não valeu: %d", len(got))
	}
	top := got[0]
	if top.Route != "GET /a" || top.Calls != 4 || top.Requests != 2 || top.RepeatedRequests != 1 || top.MaxPerRequest != 3 {
		t.Fatalf("consulta = %+v", top)
	}
	if top.TotalMs != 8 || top.MaxMs != 2 || top.Shape.Label != "SELECT FROM x" {
		t.Fatalf("tempos = %+v", top)
	}
	if len(r.TakeQueries(10)) != 0 {
		t.Fatalf("a janela não zerou")
	}
}

func TestQueryPairsTemTeto(t *testing.T) {
	r := NewRecorder(Config{})
	s, tr := traced("GET /a", 200, 1, "SELECT 1 FROM x")
	for i := range maxQueryPairs + 50 {
		s.Route = "GET /" + time.Duration(i).String()
		r.record(s, tr.queries)
	}
	if len(r.queries) != maxQueryPairs {
		t.Fatalf("pares em memória = %d, teto %d", len(r.queries), maxQueryPairs)
	}
}

// Antes, o exemplo "típico" nunca trocava depois do primeiro pedido e quase
// sempre sumia (era o mesmo do mais rápido).
func TestExemploTipicoFicaPertoDaMediana(t *testing.T) {
	r := NewRecorder(Config{})
	for _, ms := range []float64{10, 900, 200, 210, 190, 205} {
		record(r, "GET /a", 200, ms)
	}
	byBucket := map[string]float64{}
	for _, tr := range r.TakeTraces(10) {
		byBucket[tr.Bucket] = tr.TotalMs
	}
	if byBucket["fast"] != 10 || byBucket["slow"] != 900 {
		t.Fatalf("extremos = %v", byBucket)
	}
	if typical := byBucket["typical"]; typical < 180 || typical > 220 {
		t.Fatalf("típico = %v ms, quer perto de 200", typical)
	}
}

func TestExemploDeFalhaNaoPerdeAVagaParaOsLentos(t *testing.T) {
	r := NewRecorder(Config{})
	record(r, "GET /lenta", 200, 5000)
	record(r, "GET /quebrada", 500, 3)
	if got := r.TakeTraces(1); len(got) != 1 || got[0].Status != 500 {
		t.Fatalf("exemplos = %+v", got)
	}
}

// panic vira 500 na resposta (gin.Recovery) e também na medição.
func TestMiddlewareContaPanicComoFalha(t *testing.T) {
	gin.SetMode(gin.TestMode)
	rec := NewRecorder(Config{})
	e := gin.New()
	e.Use(gin.CustomRecovery(func(c *gin.Context, _ any) { c.AbortWithStatus(http.StatusInternalServerError) }), rec.Middleware())
	e.GET("/quebra", func(*gin.Context) { panic("boom") })
	e.GET("/corta", func(*gin.Context) { panic(http.ErrAbortHandler) })
	for _, path := range []string{"/quebra", "/corta"} {
		e.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, path, nil))
	}
	if got := rec.TakeMinute(10).Total; got.Requests != 2 || got.Errors5xx != 1 {
		t.Fatalf("total = %+v, quer 2 pedidos e 1 falha (conexão cortada pelo cliente não é falha)", got)
	}
}
