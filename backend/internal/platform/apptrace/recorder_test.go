package apptrace

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestRecorderMiddlewareAndTake(t *testing.T) {
	gin.SetMode(gin.TestMode)
	rec := NewRecorder(Config{
		Skip: func(c *gin.Context) bool { return c.FullPath() == "/healthz" },
	})
	r := gin.New()
	r.Use(rec.Middleware())
	r.GET("/healthz", func(c *gin.Context) { c.Status(http.StatusOK) })
	r.GET("/items/:id", func(c *gin.Context) {
		if tr := FromContext(c.Request.Context()); tr != nil {
			tr.RecordQuery(1, 2, "SELECT * FROM items WHERE id = $1", nil)
			tr.RecordQuery(3, 2, "SELECT * FROM items WHERE id = $1", nil)
			tr.RecordQuery(5, 2, "SELECT * FROM items WHERE id = $1", nil)
		}
		c.JSON(http.StatusOK, gin.H{"ok": true})
	})

	req1 := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	r.ServeHTTP(httptest.NewRecorder(), req1)
	req2 := httptest.NewRequest(http.MethodGet, "/items/123", nil)
	r.ServeHTTP(httptest.NewRecorder(), req2)
	req3 := httptest.NewRequest(http.MethodGet, "/nao-existe", nil)
	r.ServeHTTP(httptest.NewRecorder(), req3)

	eps := rec.TakeMinute(10).Endpoints
	if len(eps) != 2 {
		t.Fatalf("esperava 2 endpoints, got %d (%+v)", len(eps), eps)
	}
	foundItem := false
	for _, ep := range eps {
		if ep.Route == "GET /items/:id" {
			foundItem = true
			if ep.Requests != 1 || ep.QueryCount != 3 || ep.NPlusOneRequests != 1 {
				t.Fatalf("ep inesperado: %+v", ep)
			}
		}
	}
	if !foundItem {
		t.Fatalf("GET /items/:id nao encontrado: %+v", eps)
	}

	traces := rec.TakeTraces(10)
	if len(traces) != 2 {
		t.Fatalf("esperava 2 traces, got %d", len(traces))
	}
	if len(rec.TakeMinute(10).Endpoints) != 0 || len(rec.TakeTraces(10)) != 0 {
		t.Fatalf("esperava buffers limpos apos Take")
	}
}
