package interaction

import (
	"context"
	"errors"
	"strings"
	"testing"
	"testing/synctest"
	"time"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
)

// O bot que não lê as mensagens do servidor não descobre, pela resposta do
// callback, o texto da mensagem que a dele cita.
func TestRespostaDoCallbackNaoMostraOTextoCitado(t *testing.T) {
	w := newWorld(t)
	w.reply(w.ola(), Reply, `{"content":"0",`+buttons+`}`)
	w.quote = &message.ReplyPreview{AuthorID: "ana", Content: "segredo"}
	press := Input{Type: TypeComponent, MessageID: "m1", CustomID: "mais"}
	if got := w.reply(w.open("ana", press), Update, `{"content":"1"}`); got.ReplyTo == nil || got.ReplyTo.Content != "" {
		t.Errorf("update mostrou %+v", got.ReplyTo)
	}
	ev := w.open("ana", press)
	w.reply(ev, DeferUpdate, `{}`)
	if got, err := w.EditOriginal(context.Background(), ev.ID, ev.Token, parse(t, `{"content":"2"}`)); err != nil || got.ReplyTo.Content != "" {
		t.Errorf("edição mostrou %+v, %v", got, err)
	}
}

// Quem respondeu pela API não perde a interação porque a resposta HTTP demorou ou
// veio errada, e isso não conta como falha do endereço.
func TestFalhaHTTPDepoisDeResponderPelaAPI(t *testing.T) {
	late := func() (int, []byte, error) { return 0, nil, context.DeadlineExceeded }
	tests := map[string]func() (int, []byte, error){
		"demorou": late,
		"500":     func() (int, []byte, error) { return 500, nil, nil },
		"texto":   func() (int, []byte, error) { return 200, []byte("ok"), nil },
	}
	for name, answer := range tests {
		t.Run(name, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				w := newWorld(t)
				var got Event
				w.withHTTP(func(ev Event) (int, []byte, error) {
					got = ev
					w.reply(ev, Defer, `{}`)
					return answer()
				})
				for range 3 * maxFailures {
					time.Sleep(time.Minute)
					w.use()
				}
				if len(w.disabled) != 0 {
					t.Errorf("desligou um bot que responde: %v", w.disabled)
				}
				if _, err := w.EditOriginal(context.Background(), got.ID, got.Token, parse(t, `{"content":"pronto"}`)); err != nil {
					t.Errorf("a adiada morreu: %v", err)
				}
			})
		})
	}
}

// Uma pessoa em laço (ou um deploy do bot) não desliga o endereço em segundos.
func TestFalhasEmPoucoTempoNaoDesligam(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		w.withHTTP(func(Event) (int, []byte, error) { return 500, nil, nil })
		for range 3 * maxFailures {
			time.Sleep(time.Second)
			w.use()
		}
		if len(w.disabled) != 0 {
			t.Fatalf("desligou em um minuto: %v", w.disabled)
		}
		time.Sleep(failingFor)
		w.use()
		if len(w.disabled) != 1 {
			t.Errorf("falhando há mais de 10 minutos: %v", w.disabled)
		}
	})
}

func TestNULSaiDoTexto(t *testing.T) {
	w := newWorld(t)
	w.reply(w.ola(), Reply, `{"content":"a\u0000b"}`)
	if got := w.posts[0].Content; got != "ab" {
		t.Errorf("publicou %q", got)
	}
}

// O teto é do bot na sala, somando as interações de todo mundo; a efêmera fica fora.
func TestMensagensPublicasTemTetoPorSala(t *testing.T) {
	w := newWorld(t)
	for range publicPerWindow {
		w.reply(w.ola(), Reply, `{"content":"oi"}`)
	}
	ev := w.ola()
	var limit *LimitError
	if _, err := w.Respond(context.Background(), ev.ID, ev.Token, callback(t, Reply, `{"content":"oi"}`)); !errors.As(err, &limit) {
		t.Errorf("acima do teto: %v", err)
	}
	w.reply(ev, Reply, `{"content":"oi","ephemeral":true}`)
}

func TestUmBotNaoDerrubaAsEfemerasDosOutros(t *testing.T) {
	b := newBounded[string](100, 100, time.Hour)
	b.maxPerGroup = 10
	b.putIn("bot-a", "a1", "A1", 5)
	b.putIn("bot-b", "b1", "B1", 6)
	if out := b.putIn("bot-b", "b2", "B2", 6); len(out) != 1 || out[0] != "B1" {
		t.Errorf("saiu %v, quer B1", out)
	}
	if _, ok := b.get("a1"); !ok {
		t.Error("a do outro bot saiu")
	}
	b.remove("b2")
	if len(b.groups) != 1 {
		t.Errorf("sobrou contagem: %v", b.groups)
	}
}

// O SIGTERM corta a chamada em andamento: o app fica sabendo que foi o servidor.
func TestReinicioNoMeioDaEntrega(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		ctx, stop := context.WithCancel(context.Background())
		w := newWorld(t)
		w.ctx = ctx
		w.withHTTP(func(Event) (int, []byte, error) { stop(); return 0, nil, context.Canceled })
		w.use()
		if w.last().Reason != reasonRestarted || len(w.calls.failures) != 0 {
			t.Errorf("evento = %+v, falhas = %v", w.last(), w.calls.failures)
		}
	})
}

// Cair ou dar 500 na assinatura errada não prova que o endereço a confere.
func TestAssinaturaErradaPrecisaDeUmaRecusaDeVerdade(t *testing.T) {
	for name, status := range map[string]int{"500": 500, "fora do ar": 0} {
		client := poster(func(h map[string]string, body []byte) (int, []byte, error) {
			if signedBy(testKey(), h, body) {
				return 200, []byte(`{"type":"pong"}`), nil
			}
			if status == 0 {
				return 0, nil, errors.New("caiu")
			}
			return status, nil, nil
		})
		err := NewURLChecker(keys{}, client).Check(context.Background(), botapp.Bot{}, hook)
		if err == nil || !strings.Contains(err.Error(), "responder 401") {
			t.Errorf("%s: %v", name, err)
		}
	}
}

// Canal em que ninguém escreve (regras, cargos): quem só lê aperta o botão e manda o
// modal dele.
func TestQuemSoLeUsaBotaoEModal(t *testing.T) {
	w := newWorld(t)
	w.reply(w.ola(), Reply, `{"content":"Regras",`+buttons+`}`)
	press := Input{Type: TypeComponent, MessageID: "m1", CustomID: "mais"}
	ev := w.open("bia", press)
	w.reply(ev, OpenModal, `{"custom_id":"f","title":"T","fields":[{"id":"a","label":"A"}]}`)
	w.open("bia", Input{Type: TypeModal, InteractionID: ev.ID, CustomID: "f", Values: []byte(`{}`)})

	// Sem aceitar as regras do servidor, vê e lê, e mais nada: como reagir e votar.
	w.snap.WithUnaccepted("bia")
	if _, err := w.Open(context.Background(), geral, "bia", press); !errors.Is(err, permission.ErrRulesPending) {
		t.Errorf("sem aceitar as regras: %v", err)
	}
}
