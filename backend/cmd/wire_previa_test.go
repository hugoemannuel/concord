package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/friendship"
	"gin-quickstart/backend/internal/platform/websocket"

	"github.com/gin-gonic/gin"
)

// previaRouter: as rotas com o userID do cabeçalho X-User; hit devolve o
// status e o corpo.
func previaRouter(a *app) func(user, method, path, body string) (int, map[string]any) {
	router := gin.New()
	a.registerRoutes(router)
	return func(user, method, path, body string) (int, map[string]any) {
		w := httptest.NewRecorder()
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		req.Header.Set("X-User", user)
		router.ServeHTTP(w, req)
		var out map[string]any
		json.Unmarshal(w.Body.Bytes(), &out)
		return w.Code, out
	}
}

func headerAuth(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")); c.Next() }

// PREVIA_DO_TIME=creditos: o time vê o saldo e usa as rotas; quem está fora
// vê os créditos desligados e vazios, recebe 404 disabled no resto e não
// pode ganhar transferência. Banco de verdade (TEST_DATABASE_URL).
func TestWireCreditosEmPreviaDoTime(t *testing.T) {
	db := creditosTestDB(t)
	for _, key := range []string{"STRIPE_SECRET_KEY", "NOWPAYMENTS_API_KEY"} {
		t.Setenv(key, "")
	}
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	team, other := creditosUser(t, db), creditosUser(t, db)
	t.Setenv("PREVIA_DO_TIME", "creditos")
	t.Setenv("TECH_TEAM_USER_IDS", team)
	if _, err := db.Exec(ctx, `INSERT INTO friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'accepted')`, team, other); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `INSERT INTO creditos_saldos (user_id, saldo_centavos) VALUES ($1, 1000), ($2, 500)`, team, other); err != nil {
		t.Fatal(err)
	}

	gin.SetMode(gin.TestMode)
	a := &app{ctx: ctx, db: db, hub: websocket.NewHub(), authMiddleware: headerAuth}
	a.friendshipService = friendship.FriendshipService(friendship.FriendshipRepository(db), nil, nil)
	a.wireCreditos()
	hit := previaRouter(a)

	if code, v := hit(team, http.MethodGet, "/api/creditos", ""); code != 200 || v["balance_cents"] != float64(1000) {
		t.Fatalf("time = %d %v", code, v)
	}
	if code, _ := hit(team, http.MethodGet, "/api/creditos/lancamentos", ""); code != 200 {
		t.Fatalf("extrato do time = %d", code)
	}
	if code, v := hit(other, http.MethodGet, "/api/creditos", ""); code != 200 || v["enabled"] != false || v["balance_cents"] != float64(0) {
		t.Fatalf("fora do time = %d %v", code, v)
	}
	if code, out := hit(other, http.MethodGet, "/api/creditos/lancamentos", ""); code != 404 || out["code"] != "disabled" {
		t.Fatalf("extrato fora do time = %d %v", code, out)
	}
	body := `{"to_user_id":"` + other + `","amount_cents":300,"key":"chave-previa-1"}`
	if code, out := hit(team, http.MethodPost, "/api/creditos/transferencias", body); code != 409 || out["code"] != "recipient_not_eligible" {
		t.Fatalf("transferir para fora do time = %d %v", code, out)
	}
}
