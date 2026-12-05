package creditos

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

// UnseenGifts e MarkGiftsSeen do fakeSource base: a lista programada e os
// ids recebidos.
func (f *fakeSource) UnseenGifts(_ context.Context, userID string) ([]Entry, error) {
	f.gotUser = userID
	return f.entries, f.err
}

func (f *fakeSource) MarkGiftsSeen(_ context.Context, userID string, ids []int64) error {
	f.gotUser, f.gotSeen = userID, ids
	return f.err
}

func TestRotaDosPresentesNovos(t *testing.T) {
	src := &fakeSource{entries: []Entry{{ID: 7, Kind: KindTransferIn, AmountCents: 300, Message: "valeu",
		Peer: &Peer{ID: "u2", Username: "bia", DisplayName: "Bia", AvatarURL: "/b.png"}}}}
	w := do(newRouter(src, "", ""), http.MethodGet, "/api/creditos/presentes/novos", "", nil)
	if w.Code != http.StatusOK || src.gotUser != "u1" {
		t.Fatalf("listar: %d %s", w.Code, w.Body.String())
	}
	gifts := decode(t, w)["gifts"].([]any)
	g := gifts[0].(map[string]any)
	if len(gifts) != 1 || g["id"] != float64(7) || g["message"] != "valeu" || g["peer"].(map[string]any)["avatar_url"] != "/b.png" {
		t.Fatalf("corpo = %s", w.Body.String())
	}
}

func TestRotaDePresentesVistos(t *testing.T) {
	src := &fakeSource{}
	w := do(newRouter(src, "", ""), http.MethodPost, "/api/creditos/presentes/vistos", `{"ids":[7,9]}`, nil)
	if w.Code != http.StatusNoContent || src.gotUser != "u1" || fmt.Sprint(src.gotSeen) != "[7 9]" {
		t.Fatalf("marcar: %d %s %v", w.Code, w.Body.String(), src.gotSeen)
	}
	ids := strings.TrimSuffix(strings.Repeat("1,", maxSeenIDs+1), ",")
	for _, body := range []string{`não é json`, `{"ids":[` + ids + `]}`} {
		if w := do(newRouter(&fakeSource{}, "", ""), http.MethodPost, "/api/creditos/presentes/vistos", body, nil); w.Code != 400 || decode(t, w)["code"] != "invalid_request" {
			t.Errorf("%.20s: %d %s", body, w.Code, w.Body.String())
		}
	}
}

func TestPresentesExigemLogin(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(&fakeSource{}, "", ""), func(c *gin.Context) { c.AbortWithStatus(http.StatusUnauthorized) })
	for _, rt := range []struct{ method, path string }{{http.MethodGet, "/api/creditos/presentes/novos"}, {http.MethodPost, "/api/creditos/presentes/vistos"}} {
		if w := do(r, rt.method, rt.path, `{"ids":[1]}`, nil); w.Code != http.StatusUnauthorized {
			t.Errorf("%s sem login: %d", rt.path, w.Code)
		}
	}
}

// Com o serviço de verdade e a prévia: fora do time a lista vem vazia (o
// app pede depois de todo login) e marcar é 404 disabled, como as outras
// ações.
func TestPreviaRotasDosPresentes(t *testing.T) {
	e, a, _, c := previaEnv(t)
	e.store.add(Entry{UserID: c, Kind: KindTransferIn, AmountCents: 300, CounterpartID: a})
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(e.svc, "", ""), func(ctx *gin.Context) { ctx.Set("userID", ctx.GetHeader("X-User")); ctx.Next() })
	as := map[string]string{"X-User": c}
	w := do(r, http.MethodGet, "/api/creditos/presentes/novos", "", as)
	if w.Code != http.StatusOK || strings.TrimSpace(w.Body.String()) != `{"gifts":[]}` {
		t.Fatalf("lista fora do time: %d %s", w.Code, w.Body.String())
	}
	w = do(r, http.MethodPost, "/api/creditos/presentes/vistos", `{"ids":[1]}`, as)
	if w.Code != http.StatusNotFound || decode(t, w)["code"] != "disabled" {
		t.Fatalf("marcar fora do time: %d %s", w.Code, w.Body.String())
	}
}
