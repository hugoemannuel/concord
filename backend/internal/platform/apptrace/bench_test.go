package apptrace

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
)

// benchSQL: consultas parecidas com as do app (várias linhas, literais e placeholders).
func benchSQL(n int) []string {
	out := make([]string, n)
	for i := range out {
		out[i] = fmt.Sprintf(`SELECT m.id, m.content, m.created_at, u.username, u.avatar_url
			FROM messages_%d m
			JOIN users u ON u.id = m.author_id -- autor
			WHERE m.channel_id = $1 AND m.deleted_at IS NULL AND m.kind = 'texto'
			ORDER BY m.created_at DESC LIMIT 50`, i)
	}
	return out
}

// BenchmarkRequestWithQueries mede o custo da medição num pedido com 10
// consultas (o caminho quente: todo pedido da API passa por aqui).
func BenchmarkRequestWithQueries(b *testing.B) {
	gin.SetMode(gin.ReleaseMode)
	rec := NewRecorder(Config{})
	tracer := NewPGXTracer()
	queries := benchSQL(10)
	r := gin.New()
	r.Use(rec.Middleware())
	r.GET("/x/:id", func(c *gin.Context) {
		ctx := c.Request.Context()
		for _, q := range queries {
			tracer.TraceQueryEnd(tracer.TraceQueryStart(ctx, nil, pgx.TraceQueryStartData{SQL: q}), nil, pgx.TraceQueryEndData{})
		}
		c.Status(http.StatusOK)
	})
	req := httptest.NewRequest(http.MethodGet, "/x/1", nil).WithContext(context.Background())
	w := httptest.NewRecorder()
	b.ReportAllocs()
	for b.Loop() {
		r.ServeHTTP(w, req)
	}
}

// BenchmarkQueryOutsideRequest: tarefa de fundo (sem pedido) não paga nada.
func BenchmarkQueryOutsideRequest(b *testing.B) {
	tracer := NewPGXTracer()
	ctx := context.Background()
	b.ReportAllocs()
	for b.Loop() {
		tracer.TraceQueryEnd(tracer.TraceQueryStart(ctx, nil, pgx.TraceQueryStartData{SQL: "SELECT 1"}), nil, pgx.TraceQueryEndData{})
	}
}
