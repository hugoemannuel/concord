package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/platform/websocket"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// Sem as chaves dos provedores, os créditos ficam desligados: GET
// /api/creditos responde enabled:false (o saldo ainda aparece) e criar
// recarga responde 503. Banco de verdade (TEST_DATABASE_URL).
func TestWireCreditosSemChavesFicaDesligado(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../migrations"); err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{"STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "NOWPAYMENTS_API_KEY", "NOWPAYMENTS_IPN_SECRET", "NOWPAYMENTS_BASE_URL", "PREVIA_DO_TIME"} {
		t.Setenv(key, "")
	}
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	userID := uuid.NewString()
	name := "t" + strings.ReplaceAll(userID, "-", "")[:12]
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash, email_verified_at) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x', NOW())`, userID, name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, userID) })

	gin.SetMode(gin.TestMode)
	a := &app{ctx: ctx, db: db, hub: botevent.NewPublisher(websocket.NewHub(), botevent.NewBus()), authMiddleware: func(c *gin.Context) { c.Set("userID", userID); c.Next() }}
	a.wireCreditos()
	router := gin.New()
	a.registerRoutes(router)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/creditos", nil))
	var view map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &view); err != nil || w.Code != http.StatusOK {
		t.Fatalf("GET /api/creditos: %d %s", w.Code, w.Body.String())
	}
	if view["enabled"] != false || view["can_top_up"] != false || view["balance_cents"] != float64(0) {
		t.Fatalf("view = %v", view)
	}
	w = httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/api/creditos/recargas", strings.NewReader(`{"amount_cents":1000}`)))
	if w.Code != http.StatusServiceUnavailable {
		t.Fatalf("POST sem provedor: %d %s", w.Code, w.Body.String())
	}
	w = httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/api/creditos/webhook/stripe", strings.NewReader(`{}`)))
	if w.Code != http.StatusServiceUnavailable {
		t.Fatalf("webhook sem segredo: %d", w.Code)
	}
}
