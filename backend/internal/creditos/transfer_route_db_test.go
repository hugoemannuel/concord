package creditos

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
)

// POST /creditos/transferencias de ponta a ponta (rota, serviço e banco de
// verdade): cada recusa com o código certo e sem mexer em saldo.

// verifiedBuyer: conta real (e-mail confirmado) que comprou cents para si.
func verifiedBuyer(t *testing.T, db *pgxpool.Pool, repo *Repository, cents int) string {
	t.Helper()
	id := person(t, db)
	if _, err := db.Exec(context.Background(), `UPDATE users SET email_verified_at = NOW() WHERE id = $1`, id); err != nil {
		t.Fatal(err)
	}
	if cents > 0 {
		buyOwn(t, db, repo, id, cents)
	}
	return id
}

// transferDBRouter: as rotas com o usuário do cabeçalho X-User, amizades
// falsas e a prévia dada (nil = todo mundo vê).
func transferDBRouter(repo *Repository, friends Friends, visible func(string) bool) *gin.Engine {
	gin.SetMode(gin.TestMode)
	svc := NewService(repo, &fakePublisher{}, nil, Options{Friends: friends, Visible: visible})
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(svc, "", ""), func(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")); c.Next() })
	return r
}

func postTransfer(r *gin.Engine, from, to string, cents int, key, message string) *httptest.ResponseRecorder {
	body := `{"to_user_id":"` + to + `","amount_cents":` + strconv.Itoa(cents) + `,"message":"` + message + `","key":"` + key + `"}`
	return do(r, http.MethodPost, "/api/creditos/transferencias", body, map[string]string{"X-User": from})
}

func TestRotaDeTransferenciaDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	friends := &fakeFriends{}
	a, b := verifiedBuyer(t, db, repo, 1000), verifiedBuyer(t, db, repo, 0)
	stranger, outsider := verifiedBuyer(t, db, repo, 0), verifiedBuyer(t, db, repo, 0)
	guest, bot, unconfirmed := verifiedBuyer(t, db, repo, 0), verifiedBuyer(t, db, repo, 0), person(t, db)
	db.Exec(ctx, `UPDATE users SET is_guest = TRUE WHERE id = $1`, guest)
	db.Exec(ctx, `UPDATE users SET is_bot = TRUE WHERE id = $1`, bot)
	for _, u := range []string{b, outsider, guest, bot, unconfirmed} {
		friends.befriend(a, u)
	}
	walletCredit(t, db, a, KindPalpitePayout, 2000, "")
	// Um roteador por pedido: o limite por IP (10 por minuto) não entra no meio.
	router := func() *gin.Engine {
		return transferDBRouter(repo, friends, func(id string) bool { return id != outsider })
	}

	t.Run("entre amigos: envia e devolve o lançamento e o saldo", func(t *testing.T) {
		r := router()
		w := postTransfer(r, a, b, 300, "rota-00001", "valeu")
		body := decode(t, w)
		entry, _ := body["entry"].(map[string]any)
		if w.Code != http.StatusOK || body["balance_cents"] != float64(2700) || entry["kind"] != "transferencia_enviada" || entry["message"] != "valeu" {
			t.Fatalf("transferir: %d %v", w.Code, body)
		}
		// a comprou 10 pontos e ganhou 20 em palpite: o prêmio também vai.
		w = postTransfer(r, a, b, 2000, "rota-00018", "")
		if body := decode(t, w); w.Code != http.StatusOK || body["balance_cents"] != float64(700) {
			t.Fatalf("enviar o prêmio: %d %v", w.Code, body)
		}
	})

	cases := []struct {
		name   string
		from   string
		to     string
		cents  int
		key    string
		msg    string
		status int
		code   string
	}{
		{"fora da prévia", a, outsider, 100, "rota-00002", "", 409, "recipient_not_eligible"},
		{"não são amigos", a, stranger, 100, "rota-00003", "", 403, "not_friend"},
		{"para si mesmo", a, a, 100, "rota-00004", "", 400, "same_user"},
		{"destino convidado", a, guest, 100, "rota-00005", "", 409, "recipient_not_eligible"},
		{"destino bot", a, bot, 100, "rota-00006", "", 409, "recipient_not_eligible"},
		{"destino sem e-mail", a, unconfirmed, 100, "rota-00007", "", 409, "recipient_not_eligible"},
		{"remetente convidado", guest, a, 100, "rota-00008", "", 403, "not_eligible"},
		{"remetente bot", bot, a, 100, "rota-00009", "", 403, "not_eligible"},
		{"remetente sem e-mail", unconfirmed, a, 100, "rota-00010", "", 403, "not_eligible"},
		{"zero", a, b, 0, "rota-00011", "", 400, "invalid_amount"},
		{"negativo", a, b, -100, "rota-00012", "", 400, "invalid_amount"},
		{"fração de ponto", a, b, 150, "rota-00013", "", 400, "invalid_amount"},
		{"menos de 1 ponto", a, b, 50, "rota-00014", "", 400, "invalid_amount"},
		{"chave inválida", a, b, 100, "x", "", 400, "invalid_request"},
		{"mensagem longa", a, b, 100, "rota-00015", strings.Repeat("a", 81), 400, "invalid_message"},
		{"acima do saldo", a, b, 5000, "rota-00016", "", 409, "insufficient"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			before := totalOf(t, db, repo, a, b, c.to)
			balA := balanceOf(t, repo, a)
			w := postTransfer(router(), c.from, c.to, c.cents, c.key, c.msg)
			body := decode(t, w)
			if w.Code != c.status || body["code"] != c.code {
				t.Fatalf("%d %v; quer %d %s", w.Code, body, c.status, c.code)
			}
			if balanceOf(t, repo, a) != balA || totalOf(t, db, repo, a, b, c.to) != before {
				t.Fatal("a recusa mexeu em saldo")
			}
		})
	}

	t.Run("pedido sem JSON", func(t *testing.T) {
		w := do(router(), http.MethodPost, "/api/creditos/transferencias", "não é json", map[string]string{"X-User": a})
		if w.Code != http.StatusBadRequest || decode(t, w)["code"] != "invalid_request" {
			t.Fatalf("%d %s", w.Code, w.Body.String())
		}
	})
}
