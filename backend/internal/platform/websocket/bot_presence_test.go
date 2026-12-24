package websocket

import (
	"context"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/user"
)

func TestPresencaDoBotSegueAConexaoDoGateway(t *testing.T) {
	h := NewHub()
	h.SetPresenceAudience(fakeViewers{"bot": {"ana"}}) // dividem servidor
	ana := newTestClient(h, "ana")
	h.Register(ana)
	drain(t, ana)

	h.BotConnected("bot")
	h.BotConnected("bot") // a segunda conexão não avisa de novo
	if got := drain(t, ana); len(got) != 1 || !got[0].Payload.Online || h.EffectiveStatus("bot") != user.StatusOnline {
		t.Fatalf("conectou: %+v, status %s", got, h.EffectiveStatus("bot"))
	}
	if h.IsOnline("bot") || len(h.OnlineUserIDs()) != 1 {
		t.Error("bot não conta como gente conectada (chamada, badges)")
	}
	h.BotDisconnected("bot")
	if got := drain(t, ana); len(got) != 0 {
		t.Errorf("ainda tem uma conexão: %+v", got)
	}
	h.BotDisconnected("bot")
	if got := drain(t, ana); len(got) != 1 || got[0].Payload.Online || h.EffectiveStatus("bot") != user.StatusOffline {
		t.Errorf("caiu: %+v", got)
	}
}

func TestPresencaDoBotInvisivelENoReinicio(t *testing.T) {
	h := NewHub()
	h.SetPresenceAudience(fakeViewers{"bot": {"ana"}}) // dividem servidor
	ana := newTestClient(h, "ana")
	h.Register(ana)
	drain(t, ana)
	h.SetStatusLookup(func(context.Context, string) (string, error) { return user.StatusInvisible, nil })
	h.BotConnected("bot")
	h.BotDisconnected("bot")
	if got := drain(t, ana); len(got) != 0 {
		t.Errorf("invisível avisou: %+v", got)
	}
	h.SetStatusLookup(func(context.Context, string) (string, error) { return "", errors.New("banco fora") })
	h.BotConnected("bot")
	if got := drain(t, ana); len(got) != 1 || got[0].Payload.Status != user.StatusOnline {
		t.Errorf("sem ler o status fica online: %+v", got)
	}
	h.mu.Lock()
	h.shuttingDown = true
	h.mu.Unlock()
	h.BotDisconnected("bot")
	if got := drain(t, ana); len(got) != 0 {
		t.Errorf("no reinício o bot não aparece offline: %+v", got)
	}
}
