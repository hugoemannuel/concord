package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/friendship"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/platform/websocket"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func creditosTestDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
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
	return db
}

// creditosUser: conta real (e-mail confirmado), apagada no fim com o que
// ela lançou.
func creditosUser(t *testing.T, db *pgxpool.Pool) string {
	t.Helper()
	ctx := context.Background()
	id := uuid.NewString()
	name := "t" + strings.ReplaceAll(id, "-", "")[:12]
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash, email_verified_at) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x', NOW())`, id, name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		db.Exec(context.Background(), `DELETE FROM creditos_lancamentos WHERE user_id = $1`, id)
		db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id)
	})
	return id
}

// Pontos não passam de uma pessoa para outra (ADR 0086): a rota antiga
// continua no ar, mas recusa sempre (410 transfer_disabled), mesmo entre
// amigos e com saldo, e nenhum saldo se mexe.
func TestWireCreditosTransferenciaSempreRecusa(t *testing.T) {
	db := creditosTestDB(t)
	for _, key := range []string{"STRIPE_SECRET_KEY", "NOWPAYMENTS_API_KEY", "PREVIA_DO_TIME"} {
		t.Setenv(key, "")
	}
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	a, b := creditosUser(t, db), creditosUser(t, db)
	if _, err := db.Exec(ctx, `INSERT INTO friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'accepted')`, a, b); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `INSERT INTO creditos_saldos (user_id, saldo_centavos) VALUES ($1, 1000)`, a); err != nil {
		t.Fatal(err)
	}

	gin.SetMode(gin.TestMode)
	app := &app{ctx: ctx, db: db, hub: websocket.NewHub(), authMiddleware: func(c *gin.Context) { c.Set("userID", a); c.Next() }}
	app.friendshipService = friendship.FriendshipService(friendship.FriendshipRepository(db), nil, nil)
	app.wireCreditos()
	router := gin.New()
	app.registerRoutes(router)

	w := httptest.NewRecorder()
	body := `{"to_user_id":"` + b + `","amount_cents":300,"message":"valeu","key":"` + uuid.NewString() + `"}`
	router.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/api/creditos/transferencias", strings.NewReader(body)))
	var out map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil || w.Code != http.StatusGone || out["code"] != "transfer_disabled" {
		t.Fatalf("transferir: %d %s", w.Code, w.Body.String())
	}
	var balA, balB, entries int64
	db.QueryRow(ctx, `SELECT COALESCE((SELECT saldo_centavos FROM creditos_saldos WHERE user_id = $1), 0)`, a).Scan(&balA)
	db.QueryRow(ctx, `SELECT COALESCE((SELECT saldo_centavos FROM creditos_saldos WHERE user_id = $1), 0)`, b).Scan(&balB)
	db.QueryRow(ctx, `SELECT COUNT(*) FROM creditos_lancamentos WHERE user_id = ANY($1::uuid[])`, []string{a, b}).Scan(&entries)
	if balA != 1000 || balB != 0 || entries != 0 {
		t.Fatalf("saldos = %d, %d; lançamentos = %d", balA, balB, entries)
	}
	w = httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/creditos", nil))
	if !strings.Contains(w.Body.String(), `"transfer_min_cents":100`) {
		t.Fatalf("GET /api/creditos sem o campo dos apps antigos: %s", w.Body.String())
	}
}
