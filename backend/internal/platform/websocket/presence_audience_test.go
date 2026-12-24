package websocket

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/user"
)

// fakeViewers: quem vê o status de cada pessoa (a relação vale nos dois sentidos).
type fakeViewers map[string][]string

func (f fakeViewers) PresenceAudience(_ context.Context, id string) ([]string, error) {
	return f[id], nil
}

type brokenViewers struct{}

func (brokenViewers) PresenceAudience(context.Context, string) ([]string, error) {
	return nil, errors.New("banco fora")
}

// anaEBia são amigas; o estranho não tem nada com nenhuma das duas.
func anaEBia(t *testing.T) (h *Hub, bia, stranger *Client) {
	t.Helper()
	h = NewHub()
	h.SetPresenceAudience(fakeViewers{"ana": {"bia"}, "bia": {"ana"}})
	bia, stranger = newTestClient(h, "bia"), newTestClient(h, "estranho")
	h.Register(bia)
	h.Register(stranger)
	drain(t, bia)
	drain(t, stranger)
	return h, bia, stranger
}

func TestStatusSoChegaAQuemConhece(t *testing.T) {
	h, bia, stranger := anaEBia(t)
	ana := newTestClient(h, "ana")

	h.Register(ana)
	h.SetUserStatus("ana", user.StatusDND)
	h.Unregister(ana)

	var got []string
	for _, ev := range drain(t, bia) {
		got = append(got, ev.Payload.UserID+" "+ev.Payload.Status)
	}
	want := []string{"ana online", "ana dnd", "ana offline"}
	if len(got) != len(want) || got[0] != want[0] || got[1] != want[1] || got[2] != want[2] {
		t.Errorf("a amiga recebeu %v; quer %v", got, want)
	}
	if evs := drain(t, stranger); len(evs) != 0 {
		t.Errorf("o estranho recebeu %+v", evs)
	}
	if evs := drain(t, ana); len(evs) != 2 {
		t.Errorf("a própria pessoa recebe o dela em todos os aparelhos: %+v", evs)
	}
}

func TestStatusDeBotSoChegaAQuemDivideServidor(t *testing.T) {
	h, bia, stranger := anaEBia(t)
	h.SetPresenceAudience(fakeViewers{"robo": {"bia"}})
	h.BotConnected("robo")
	h.BotDisconnected("robo")
	if evs := drain(t, bia); len(evs) != 2 {
		t.Errorf("quem divide servidor com o bot: %+v", evs)
	}
	if evs := drain(t, stranger); len(evs) != 0 {
		t.Errorf("o estranho recebeu %+v", evs)
	}
}

// Sem saber quem pode ver, ninguém além da própria pessoa fica sabendo.
func TestStatusNaoSaiQuandoOBancoFalha(t *testing.T) {
	h, bia, _ := anaEBia(t)
	h.SetPresenceAudience(brokenViewers{})
	ana := newTestClient(h, "ana")
	h.Register(ana)
	if evs := drain(t, bia); len(evs) != 0 {
		t.Errorf("a amiga recebeu %+v", evs)
	}
	if evs := drain(t, ana); len(evs) != 1 {
		t.Errorf("a própria pessoa: %+v", evs)
	}
	if _, err := h.PresenceFor(context.Background(), "bia", []string{"ana"}); err == nil {
		t.Error("a consulta precisa dizer que falhou, para o app ficar com o que já sabe")
	}
}

func TestPresenceForEscondeQuemNaoConhece(t *testing.T) {
	h, _, _ := anaEBia(t)
	h.Register(newTestClient(h, "ana"))
	ids := []string{"ana", "bia", "estranho", bot.UserID, ""}

	got, err := h.PresenceFor(context.Background(), "bia", ids)
	if err != nil {
		t.Fatal(err)
	}
	want := map[string]string{"ana": user.StatusOnline, "bia": user.StatusOnline, "estranho": user.StatusOffline, bot.UserID: user.StatusOnline}
	if len(got) != len(want) {
		t.Fatalf("got %v", got)
	}
	for id, status := range want {
		if got[id] != status {
			t.Errorf("%s = %q; quer %q", id, got[id], status)
		}
	}
	if s := h.StatusFor(context.Background(), "estranho", "ana"); s != user.StatusOffline {
		t.Errorf("o estranho vê a ana %q", s)
	}
	if s := h.StatusFor(context.Background(), "bia", "ana"); s != user.StatusOnline {
		t.Errorf("a amiga vê a ana %q", s)
	}
}

// O perfil novo vai para todo mundo (nome e foto aparecem em mensagens e ranking),
// mas o status dentro dele só para quem pode ver.
func TestPerfilNovoNaoEntregaOStatusAEstranho(t *testing.T) {
	h, bia, stranger := anaEBia(t)
	h.PublishUserUpdate(user.PublicProfile{ID: "ana", DisplayName: "Ana", Status: user.StatusIdle})
	for name, c := range map[string]struct {
		client *Client
		status string
	}{"amiga": {bia, user.StatusIdle}, "estranho": {stranger, user.StatusOffline}} {
		var ev struct {
			Type    string `json:"type"`
			Payload struct {
				User user.PublicProfile `json:"user"`
			} `json:"payload"`
		}
		select {
		case raw := <-c.client.send:
			if err := json.Unmarshal(raw, &ev); err != nil {
				t.Fatal(err)
			}
		default:
			t.Fatalf("%s não recebeu o perfil", name)
		}
		if ev.Type != "user:update" || ev.Payload.User.DisplayName != "Ana" || ev.Payload.User.Status != c.status {
			t.Errorf("%s: %+v; quer o status %q", name, ev, c.status)
		}
	}
}
