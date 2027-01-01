package websocket

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	"gin-quickstart/backend/internal/user"
)

// A mesma conta no computador e no celular ao mesmo tempo (ADR 0164).

// comCelular liga também o celular de "a" e esvazia os avisos da entrada.
func comCelular(t *testing.T) (h *Hub, pc, phone, friend *Client) {
	t.Helper()
	h, pc, friend, _ = activityHub()
	phone = newTestClient(h, "a")
	phone.device = onPhone
	h.Register(phone)
	subscribeUser(h, phone, "a")
	drainActivity(t, friend)
	return h, pc, phone, friend
}

func send(c *Client, evType, payload string) {
	c.dispatch(context.Background(), inboundEvent{Type: evType, Payload: json.RawMessage(payload)})
}

// seen: o jogo e a música que o amigo vê agora, e quantos avisos chegaram desde a última vez.
func seen(t *testing.T, h *Hub, friend *Client) (game, song string, events int) {
	t.Helper()
	events = len(drainActivity(t, friend))
	entry := h.ActivitiesFor(context.Background(), "friend", []string{"a"})["a"]
	if entry.Activity != nil {
		game = entry.Activity.Name
	}
	if entry.Listening != nil {
		song = entry.Listening.Title
	}
	return game, song, events
}

func wantSeen(t *testing.T, h *Hub, friend *Client, step, game, song string, events int) {
	t.Helper()
	g, s, n := seen(t, h, friend)
	if g != game || s != song || n != events {
		t.Errorf("%s: amigo vê jogo %q, música %q com %d aviso(s); quer %q, %q com %d", step, g, s, n, game, song, events)
	}
}

func TestJogoDoComputadorGanhaDoCelular(t *testing.T) {
	h, pc, phone, friend := comCelular(t)

	send(phone, "activity:set", `{"name":"Free Fire","kind":"game"}`)
	wantSeen(t, h, friend, "só o celular", "Free Fire", "", 1)
	send(pc, "activity:set", `{"name":"VALORANT","kind":"game"}`)
	wantSeen(t, h, friend, "abriu no PC", "VALORANT", "", 1)

	// O que o celular faz por baixo não muda nada para quem vê, e não limpa o do PC.
	send(phone, "activity:clear", `{"kind":"game"}`)
	wantSeen(t, h, friend, "celular parou", "VALORANT", "", 0)
	ageDeviceLimits(h, "a")
	send(phone, "activity:set", `{"name":"Roblox","kind":"game"}`)
	wantSeen(t, h, friend, "celular voltou", "VALORANT", "", 0)

	send(pc, "activity:clear", `{}`)
	wantSeen(t, h, friend, "PC parou", "Roblox", "", 1)
}

func TestJogoDoCelularGanhaDeAppDoComputador(t *testing.T) {
	h, pc, phone, friend := comCelular(t)
	send(pc, "activity:set", `{"name":"Visual Studio Code","kind":"app"}`)
	send(phone, "activity:set", `{"name":"Free Fire","kind":"game"}`)
	wantSeen(t, h, friend, "VS Code no PC e jogo no celular", "Free Fire", "", 2)
}

func TestJogoNoComputadorEMusicaNoCelularAparecemJuntos(t *testing.T) {
	h, pc, phone, friend := comCelular(t)
	send(pc, "activity:set", `{"name":"VALORANT","kind":"game"}`)
	send(phone, "activity:set", `{"kind":"listening","app":"Spotify","title":"Do celular"}`)
	wantSeen(t, h, friend, "jogo no PC, música no celular", "VALORANT", "Do celular", 2)

	send(pc, "activity:set", `{"kind":"listening","app":"Spotify","title":"Do PC"}`)
	wantSeen(t, h, friend, "música nos dois", "VALORANT", "Do PC", 1)
}

func TestSairDeUmAparelhoLimpaSoOQueEraDele(t *testing.T) {
	h, pc, phone, friend := comCelular(t)
	send(phone, "activity:set", `{"name":"Free Fire","kind":"game"}`)
	send(pc, "activity:set", `{"kind":"listening","app":"Spotify","title":"Do PC"}`)
	seen(t, h, friend)

	h.Unregister(phone)
	wantSeen(t, h, friend, "celular foi para o segundo plano", "", "Do PC", 1)
}

func TestFecharOComputadorDeixaOCelular(t *testing.T) {
	h, pc, phone, friend := comCelular(t)
	send(pc, "activity:set", `{"name":"VALORANT","kind":"game"}`)
	send(phone, "activity:set", `{"name":"Free Fire","kind":"game"}`)
	seen(t, h, friend)

	h.Unregister(pc)
	wantSeen(t, h, friend, "fechou o PC", "Free Fire", "", 1)
}

func TestReconexaoDoCelularNaoLimpa(t *testing.T) {
	h, _, phone, friend := comCelular(t)
	send(phone, "activity:set", `{"name":"Free Fire","kind":"game"}`)
	again := newTestClient(h, "a")
	again.device = onPhone
	h.Register(again)
	seen(t, h, friend)

	// A conexão velha cai depois de a nova abrir.
	h.Unregister(phone)
	wantSeen(t, h, friend, "conexão velha caiu", "Free Fire", "", 0)
}

func TestCelularInvisivelNaoApareceNemAoCair(t *testing.T) {
	h, _, phone, friend := comCelular(t)
	h.SetUserStatus("a", user.StatusInvisible)
	drainActivity(t, friend)

	send(phone, "activity:set", `{"name":"Free Fire","kind":"game"}`)
	wantSeen(t, h, friend, "invisível", "", "", 0)
	h.Unregister(phone)
	wantSeen(t, h, friend, "invisível e o celular caiu", "", "", 0)
}

func TestJogoDoCelularContaNoServidor(t *testing.T) {
	h, _, phone, _ := comCelular(t)
	send(phone, "activity:set", `{"name":"Free Fire","kind":"game"}`)
	plays := h.PlayingGames()
	if len(plays) != 1 || plays[0].UserID != "a" || plays[0].Game.Name != "Free Fire" {
		t.Fatalf("PlayingGames = %+v, quer só o Free Fire de a", plays)
	}
}

// ageDeviceLimits: já passou o limite de uma troca por segundo, nos dois aparelhos.
func ageDeviceLimits(h *Hub, userID string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	past := time.Now().Add(-2 * activityMinInterval)
	for _, d := range h.rich {
		d.games.setAt[userID], d.listening.setAt[userID] = past, past
	}
}
