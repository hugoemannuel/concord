package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/creditos"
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

// creditosBuy: uma compra paga de cents da própria pessoa, pelo caminho de
// verdade (Plan → Commit).
func creditosBuy(t *testing.T, db *pgxpool.Pool, userID string, cents int) {
	t.Helper()
	ctx := context.Background()
	repo := creditos.NewRepository(db)
	now := time.Now().UTC()
	tu := creditos.TopUp{ID: uuid.NewString(), UserID: userID, Provider: creditos.ProviderStripePix, Method: creditos.MethodPix,
		AmountCents: cents, CreatedAt: now, ExpiresAt: now.Add(30 * time.Minute)}
	if err := repo.CreateTopUp(ctx, tu); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		db.Exec(context.Background(), `DELETE FROM creditos_lancamentos WHERE recarga_id = $1`, tu.ID)
		db.Exec(context.Background(), `DELETE FROM creditos_recargas WHERE id = $1`, tu.ID)
	})
	tu.Status = creditos.StatusPending
	change, _ := creditos.Plan(tu, creditos.ChargeState{Status: creditos.StatusPaid, PaymentRef: "pi_" + tu.ID, Method: creditos.MethodPix, PaidAt: &now}, map[string]bool{})
	if _, err := repo.Commit(ctx, tu.ID, creditos.StatusPending, change); err != nil {
		t.Fatal(err)
	}
}

// O envio do saldo ligado de ponta a ponta (ADR 0088): a consulta de
// amizade é a do friendship, a rota existe, o saldo desce e sobe, quem não
// é amigo recebe not_friend, e os pontos iniciais do time (ajuste) e o
// prêmio dos palpites se enviam como qualquer ponto.
func TestWireCreditosEnvioEntreAmigos(t *testing.T) {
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
	creditosBuy(t, db, a, 1000)
	w := creditos.NewWallet(db)
	tx, err := db.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err := w.Credit(ctx, tx, a, 1000, string(creditos.KindAdjust), "pontos_iniciais:"+a, "Pontos iniciais"); err != nil {
		t.Fatal(err)
	}
	if _, _, err := w.Credit(ctx, tx, a, 100000, string(creditos.KindPalpitePayout), "wire:"+a, "Prêmio"); err != nil {
		t.Fatal(err)
	}
	if err := tx.Commit(ctx); err != nil {
		t.Fatal(err)
	}

	gin.SetMode(gin.TestMode)
	app := &app{ctx: ctx, db: db, hub: botevent.NewPublisher(websocket.NewHub(), botevent.NewBus()), authMiddleware: func(c *gin.Context) { c.Set("userID", a); c.Next() }}
	app.friendshipService = friendship.FriendshipService(friendship.FriendshipRepository(db), nil, nil)
	app.wireCreditos()
	router := gin.New()
	app.registerRoutes(router)

	post := func(to string, cents int) (int, map[string]any) {
		w := httptest.NewRecorder()
		body := `{"to_user_id":"` + to + `","amount_cents":` + strconv.Itoa(cents) + `,"message":"valeu","key":"` + uuid.NewString() + `"}`
		router.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/api/creditos/transferencias", strings.NewReader(body)))
		var out map[string]any
		json.Unmarshal(w.Body.Bytes(), &out)
		return w.Code, out
	}
	code, out := post(b, 300)
	entry, _ := out["entry"].(map[string]any)
	if code != http.StatusOK || out["balance_cents"] != float64(101700) || entry["kind"] != "transferencia_enviada" {
		t.Fatalf("enviar: %d %v", code, out)
	}
	var bal int64
	db.QueryRow(ctx, `SELECT saldo_centavos FROM creditos_saldos WHERE user_id = $1`, b).Scan(&bal)
	if bal != 300 {
		t.Fatalf("saldo de quem recebeu = %d", bal)
	}
	// O prêmio de palpite também se envia: o teto é só o saldo.
	if code, out := post(b, 1800); code != http.StatusOK || out["balance_cents"] != float64(99900) {
		t.Fatalf("enviar do prêmio: %d %v", code, out)
	}
	if code, out := post(b, 200000); code != http.StatusConflict || out["code"] != "insufficient" {
		t.Fatalf("acima do saldo: %d %v", code, out)
	}
	if code, out := post(c, 100); code != http.StatusForbidden || out["code"] != "not_friend" {
		t.Fatalf("não amigo: %d %v", code, out)
	}
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/creditos", nil))
	var view map[string]any
	json.Unmarshal(rec.Body.Bytes(), &view)
	if _, has := view["sendable_cents"]; has || view["transfer_min_cents"] != float64(100) || view["balance_cents"] != float64(99900) {
		t.Fatalf("GET /api/creditos = %v", view)
	}
}
