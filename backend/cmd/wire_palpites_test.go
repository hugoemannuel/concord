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
	"gin-quickstart/backend/internal/call"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/platform/websocket"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func newVerifiedUser(t *testing.T, ctx context.Context, db *pgxpool.Pool) string {
	t.Helper()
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

// Sem RIOT_API_KEY: os palpites ficam no ar (pontos, rotas da call) e a
// Riot responde enabled:false; os 1.000 iniciais só para o time
// (TECH_TEAM_USER_IDS), uma vez, como ajuste no razão único dos pontos (a
// carteira do creditos). Banco de verdade (TEST_DATABASE_URL).
func TestWirePalpitesSemChaveDaRiot(t *testing.T) {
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
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	team, other := newVerifiedUser(t, ctx, db), newVerifiedUser(t, ctx, db)
	t.Setenv("RIOT_API_KEY", "")
	t.Setenv("PREVIA_DO_TIME", "")
	t.Setenv("TECH_TEAM_USER_IDS", "outro-id, "+team)

	gin.SetMode(gin.TestMode)
	hub := botevent.NewPublisher(websocket.NewHub(), botevent.NewBus())
	auth := func(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")); c.Next() }
	a := &app{ctx: ctx, db: db, hub: hub, authMiddleware: auth, memberOrGuest: auth,
		callService: call.CallService(nil, hub, nil, nil, nil, nil, nil)}
	a.wirePalpites(a.wireRiot())
	router := gin.New()
	a.registerRoutes(router)
	get := func(user, method, path, body string) (int, map[string]any) {
		w := httptest.NewRecorder()
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		req.Header.Set("X-User", user)
		router.ServeHTTP(w, req)
		var out map[string]any
		json.Unmarshal(w.Body.Bytes(), &out)
		return w.Code, out
	}

	for i := 0; i < 2; i++ {
		if code, v := get(team, http.MethodGet, "/api/palpites/pontos", ""); code != 200 || v["points"] != float64(1000) || v["balance_cents"] != float64(100000) || v["can_play"] != true || v["enabled"] != true {
			t.Fatalf("time (%d) = %d %v", i, code, v)
		}
	}
	if code, v := get(other, http.MethodGet, "/api/palpites/pontos", ""); code != 200 || v["points"] != float64(0) || v["can_play"] != true || v["enabled"] != true {
		t.Fatalf("fora do time = %d %v", code, v)
	}
	var entries int
	db.QueryRow(ctx, `SELECT COUNT(*) FROM creditos_lancamentos WHERE user_id = ANY($1::uuid[]) AND chave = 'ajuste:pontos_iniciais:' || user_id::text`, []string{team, other}).Scan(&entries)
	if entries != 1 {
		t.Fatalf("lançamentos = %d (só o inicial do time)", entries)
	}
	callID := uuid.NewString()
	if code, out := get(team, http.MethodGet, "/api/calls/"+callID+"/palpites", ""); code != 403 || out["code"] != "not_participant" {
		t.Fatalf("lista fora da call = %d %v", code, out)
	}
	if code, out := get(team, http.MethodPost, "/api/palpites/"+uuid.NewString()+"/apostas", `{"option":"a","points":10}`); code != 404 || out["code"] != "not_found" {
		t.Fatalf("apostar em palpite inexistente = %d %v", code, out)
	}
	if code, v := get(team, http.MethodGet, "/api/riot/conta", ""); code != 200 || v["enabled"] != false || v["linked"] != false {
		t.Fatalf("riot = %d %v", code, v)
	}
	if code, out := get(team, http.MethodPut, "/api/riot/conta", `{"riot_id":"Mugis#BR1","platform":"br1"}`); code != 503 || out["code"] != "disabled" {
		t.Fatalf("vincular sem chave = %d %v", code, out)
	}
}
