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
	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/platform/websocket"

	"github.com/gin-gonic/gin"
)

// O Dota nasce desligado, mesmo com a chave do plano pago: só liga com
// OPENDOTA_LIGADO=1 (não precisa de chave, então quem decide é o dono do
// servidor).
func TestDotaAPISoLigaComAVariavel(t *testing.T) {
	if dotaAPI("", "") != nil || dotaAPI("0", "chave") != nil || dotaAPI("", "chave") != nil {
		t.Fatal("ligou sem a variável")
	}
	if dotaAPI("1", "") == nil || dotaAPI(" 1 ", "chave") == nil {
		t.Fatal("não ligou com OPENDOTA_LIGADO=1")
	}
}

// O CS2 só liga com FACEIT_API_KEY.
func TestCS2APIPelaChave(t *testing.T) {
	if cs2API("") != nil || cs2API("  ") != nil || cs2API("chave") == nil {
		t.Fatal("chave da FACEIT")
	}
}

// Ligado, GET /api/dota/conta responde enabled:true e o modo dota entra
// nos resolvers; desligado, enabled:false e sem o modo. Banco de verdade
// (TEST_DATABASE_URL); nada vai para a OpenDota.
func TestWireJogosComODota(t *testing.T) {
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
	ctx := context.Background()
	user := newVerifiedUser(t, ctx, db)
	t.Setenv("RIOT_API_KEY", "")
	t.Setenv("PREVIA_DO_TIME", "")
	t.Setenv("FACEIT_API_KEY", "")
	for _, flag := range []string{"", "1"} {
		t.Setenv("OPENDOTA_LIGADO", flag)
		gin.SetMode(gin.TestMode)
		hub := botevent.NewPublisher(websocket.NewHub(), botevent.NewBus())
		auth := func(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")); c.Next() }
		a := &app{ctx: ctx, db: db, hub: hub, authMiddleware: auth, memberOrGuest: auth,
			callService: call.CallService(nil, hub, nil, nil, nil, nil, nil)}
		resolvers := a.wireJogos()
		router := gin.New()
		a.registerRoutes(router)
		w := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/api/dota/conta", strings.NewReader(""))
		req.Header.Set("X-User", user)
		router.ServeHTTP(w, req)
		var out map[string]any
		json.Unmarshal(w.Body.Bytes(), &out)
		on := flag == "1"
		if w.Code != 200 || out["enabled"] != on || (resolvers[palpite.ModeDota] != nil) != on || resolvers[palpite.ModeCS2] != nil {
			t.Fatalf("OPENDOTA_LIGADO=%q: %d %v, resolvers %v", flag, w.Code, out, resolvers)
		}
	}
}
