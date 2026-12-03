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

// A transferência ligada de ponta a ponta: a consulta de amizade é a do
// friendship, a rota existe, o saldo desce e sobe, e quem não é amigo
// recebe not_friend.
func TestWireCreditosTransferenciaEntreAmigos(t *testing.T) {
	db := creditosTestDB(t)
	for _, key := range []string{"STRIPE_SECRET_KEY", "NOWPAYMENTS_API_KEY", "PREVIA_DO_TIME"} {
		t.Setenv(key, "")
	}
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	a, b, c := creditosUser(t, db), creditosUser(t, db), creditosUser(t, db)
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

	post := func(to string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		body := `{"to_user_id":"` + to + `","amount_cents":300,"message":"valeu","key":"` + uuid.NewString() + `"}`
		router.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/api/creditos/transferencias", strings.NewReader(body)))
		return w
	}
	w := post(b)
	var res struct {
		BalanceCents int64 `json:"balance_cents"`
		Entry        struct {
			Kind string `json:"kind"`
			Peer struct {
				ID string `json:"id"`
			} `json:"peer"`
		} `json:"entry"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &res); err != nil || w.Code != http.StatusOK || res.BalanceCents != 700 || res.Entry.Kind != "transferencia_enviada" || res.Entry.Peer.ID != b {
		t.Fatalf("transferir: %d %s", w.Code, w.Body.String())
	}
	var bal int64
	db.QueryRow(ctx, `SELECT saldo_centavos FROM creditos_saldos WHERE user_id = $1`, b).Scan(&bal)
	if bal != 300 {
		t.Fatalf("saldo de quem recebeu = %d", bal)
	}
	if w := post(c); w.Code != http.StatusForbidden || !strings.Contains(w.Body.String(), `"not_friend"`) {
		t.Fatalf("não amigo: %d %s", w.Code, w.Body.String())
	}
	w = httptest.NewRecorder()
	router.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/creditos", nil))
	if !strings.Contains(w.Body.String(), `"transfer_min_cents":100`) {
		t.Fatalf("GET /api/creditos sem o mínimo: %s", w.Body.String())
	}
}
