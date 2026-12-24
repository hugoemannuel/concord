package interaction

import (
	"context"
	"crypto/ed25519"
	"encoding/hex"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"testing"
	"testing/synctest"
	"time"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/linkpreview"
	"gin-quickstart/backend/internal/message"
)

const hook = "https://bot.ex.com/interacoes"

// signedBy confere a assinatura como um bot faria com a biblioteca do Discord.
func signedBy(key ed25519.PrivateKey, headers map[string]string, body []byte) bool {
	signature, err := hex.DecodeString(headers["X-Signature-Ed25519"])
	return err == nil && ed25519.Verify(key.Public().(ed25519.PublicKey), append([]byte(headers["X-Signature-Timestamp"]), body...), signature)
}

// withHTTP liga o endereço HTTP do bot a uma função.
func (w *world) withHTTP(answer func(ev Event) (int, []byte, error)) {
	w.target = botapp.InteractionTarget{URL: hook, Key: testKey()}
	w.http = func(headers map[string]string, body []byte) (int, []byte, error) {
		if !signedBy(testKey(), headers, body) {
			w.t.Error("assinatura não confere")
		}
		var ev Event
		if err := json.Unmarshal(body, &ev); err != nil {
			w.t.Errorf("corpo = %s", body)
		}
		return answer(ev)
	}
}

// use abre pela ana e espera a entrega acabar (dentro de synctest).
func (w *world) use() string {
	w.t.Helper()
	opened, err := w.Open(context.Background(), geral, "ana", Input{Type: TypeCommand, BotID: "robo", Command: "ola"})
	if err != nil {
		w.t.Fatal(err)
	}
	opened.Deliver()
	synctest.Wait()
	return opened.ID
}

func TestEntregaHTTP(t *testing.T) {
	ok := func(body string) func(Event) (int, []byte, error) {
		return func(Event) (int, []byte, error) { return 200, []byte(body), nil }
	}
	tests := []struct {
		name   string
		answer func(ev Event) (int, []byte, error)
		reason string // "" = respondeu
	}{
		{"responde no corpo", ok(`{"type":"reply","data":{"content":"oi"}}`), ""},
		{"erro do bot", func(Event) (int, []byte, error) { return 500, nil, nil }, reasonUnavailable},
		{"redirecionamento", func(Event) (int, []byte, error) { return 302, nil, nil }, reasonUnavailable},
		{"não é JSON", ok(`<html>`), reasonUnavailable},
		{"mensagem inválida", ok(`{"type":"reply","data":{"embeds":[{"color":"x"}]}}`), reasonUnavailable},
		{"tipo inventado", ok(`{"type":"4"}`), reasonUnavailable},
		{"endereço interno", func(Event) (int, []byte, error) { return 0, nil, linkpreview.ErrBlocked }, reasonUnavailable},
		{"corpo gigante", func(Event) (int, []byte, error) { return 200, nil, linkpreview.ErrBodyTooBig }, reasonUnavailable},
		{"demorou", func(Event) (int, []byte, error) { return 0, nil, context.DeadlineExceeded }, reasonTimeout},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				w := newWorld(t)
				w.withHTTP(tt.answer)
				w.use()
				if tt.reason == "" {
					w.wantEvents("update")
					return
				}
				w.wantEvents("failed")
				if got := w.last().Reason; got != tt.reason {
					t.Errorf("motivo = %q, quer %q", got, tt.reason)
				}
			})
		})
	}
}

// Corpo vazio: o bot responde depois, pela API.
func TestEntregaHTTPComRespostaPelaAPI(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		var got Event
		w.withHTTP(func(ev Event) (int, []byte, error) { got = ev; return 202, nil, nil })
		w.use()
		w.wantEvents()
		w.reply(got, Reply, `{"content":"oi"}`)
		// ... ou já respondeu por ela: a resposta HTTP repetida não vira erro.
		w.withHTTP(func(ev Event) (int, []byte, error) {
			w.reply(ev, Reply, `{"content":"pela API"}`)
			return 200, []byte(`{"type":"reply","data":{"content":"de novo"}}`), nil
		})
		w.use()
		w.wantEvents("update", "update")
	})
}

func TestEnderecoQueFalha20VezesSeguidasEDesligado(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		status := 500
		w.withHTTP(func(Event) (int, []byte, error) {
			return status, []byte(`{"type":"reply","data":{"content":"oi"}}`), nil
		})
		fail := func(n int) {
			for range n {
				time.Sleep(time.Minute)
				w.use()
			}
		}
		fail(maxFailures - 1)
		status = 200
		fail(1) // uma que funciona zera a conta
		status = 500
		fail(maxFailures - 1)
		if len(w.disabled) != 0 {
			t.Fatalf("desligou cedo: %v", w.disabled)
		}
		// Falta de permissão no canal não é falha do endereço: nem conta nem zera.
		status, w.sendErr = 200, message.ErrNoRoomAccess
		fail(1)
		status, w.sendErr = 500, nil
		fail(1)
		if want := []string{"robo " + hook + " respondeu com o código 500"}; !slices.Equal(w.disabled, want) {
			t.Errorf("desligados = %v", w.disabled)
		}
	})
}

func TestChamadasAoMesmoTempoTemTeto(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		w.withHTTP(func(Event) (int, []byte, error) { time.Sleep(time.Second); return 202, nil, nil })
		for range maxCallsPerBot {
			w.use()
		}
		w.wantEvents()
		w.use()
		w.wantEvents("failed")
		time.Sleep(time.Second)
		synctest.Wait()
		if len(w.calls.perBot) != 0 || w.calls.running != 0 {
			t.Errorf("sobrou chamada aberta: %+v", w.calls)
		}
	})
}

func TestGatewayDesconectado(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		w.connected = false
		w.use()
		w.wantEvents("failed")
		if w.last().Reason != reasonUnavailable || len(w.toBot) != 0 {
			t.Errorf("evento = %+v", w.last())
		}
	})
}

type engine struct {
	handles bool
	answer  *Callback
	err     error
	panics  bool
}

func (e engine) Handles(string, Event) bool { return e.handles }
func (e engine) Interact(context.Context, string, Event) (*Callback, error) {
	if e.panics {
		panic("regra ruim")
	}
	return e.answer, e.err
}

func TestMotorSemCodigoVemPrimeiro(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		w.withHTTP(func(Event) (int, []byte, error) { return 200, []byte(`{"type":"defer"}`), nil })
		text := "da regra"
		w.SetEngine(engine{handles: true, answer: &Callback{Type: Reply, Data: Data{Content: &text}}})
		w.use()
		if len(w.posts) != 1 || w.posts[0].Content != text {
			t.Errorf("publicou %+v", w.posts)
		}
		w.SetEngine(engine{}) // sem regra para esta: segue para o endereço
		w.use()
		w.SetEngine(engine{handles: true, err: errors.New("canal apagado")})
		w.use()
		w.SetEngine(engine{handles: true, panics: true})
		w.use()
		time.Sleep(AnswerTime)
		synctest.Wait()
		w.wantEvents("update", "deferred", "failed", "failed")
	})
}

type keys struct{ err error }

func (k keys) SigningKey(context.Context, string) (ed25519.PrivateKey, error) {
	return testKey(), k.err
}

type poster func(headers map[string]string, body []byte) (int, []byte, error)

func (p poster) PostJSON(_ context.Context, _ string, h map[string]string, body []byte, _ int64) (int, []byte, error) {
	return p(h, body)
}

func TestConfereOEnderecoAoSalvar(t *testing.T) {
	careful := func(pong string) poster {
		return func(h map[string]string, body []byte) (int, []byte, error) {
			if !signedBy(testKey(), h, body) {
				return 401, nil, nil
			}
			if !strings.Contains(string(body), `"type":"ping"`) {
				t.Errorf("corpo = %s", body)
			}
			return 200, []byte(pong), nil
		}
	}
	owner := "ana"
	tests := []struct {
		name   string
		client poster
		want   string
	}{
		{"certo", careful(`{"type":"pong"}`), ""},
		{"pong do Discord", careful(`{"type":1}`), ""},
		{"sem pong", careful(`{"ok":true}`), "não com"},
		{"não é JSON", careful(`oi`), "não com"},
		{"não confere a assinatura", func(map[string]string, []byte) (int, []byte, error) { return 200, []byte(`{"type":"pong"}`), nil }, "assinatura errada"},
		{"404", func(map[string]string, []byte) (int, []byte, error) { return 404, nil, nil }, "O endereço respondeu com o código 404."},
		{"fora do ar", func(map[string]string, []byte) (int, []byte, error) { return 0, nil, errors.New("x") }, "O endereço não aceitou a conexão."},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := NewURLChecker(keys{}, tt.client).Check(context.Background(), botapp.Bot{OwnerID: &owner}, hook)
			var refused *botapp.URLCheckError
			if tt.want == "" && err != nil || tt.want != "" && (!errors.As(err, &refused) || !strings.Contains(refused.Reason, tt.want)) {
				t.Errorf("Check = %v, quer %q", err, tt.want)
			}
		})
	}
	broken := errors.New("banco")
	if err := NewURLChecker(keys{broken}, careful("")).Check(context.Background(), botapp.Bot{}, hook); !errors.Is(err, broken) {
		t.Errorf("sem a chave: %v", err)
	}
	c := NewURLChecker(keys{}, careful(`{"type":"pong"}`))
	var err error
	for range 11 {
		err = c.Check(context.Background(), botapp.Bot{OwnerID: &owner}, hook)
	}
	if err == nil || !strings.Contains(err.Error(), "Espere um minuto") {
		t.Errorf("salvar em laço: %v", err)
	}
}

func TestCut(t *testing.T) {
	if got := cut("ação longa", 4); got != "açã…" || cut("oi", 4) != "oi" {
		t.Errorf("cut = %q", got)
	}
}
