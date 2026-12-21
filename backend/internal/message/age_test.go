package message

import (
	"context"
	"errors"
	"net/http"
	"reflect"
	"testing"
	"time"

	"gin-quickstart/backend/internal/permission"
)

// adultRooms: os canais 18+ (os outros são comuns); "sumiu" dá erro.
type adultRooms map[string]bool

func (a adultRooms) ChannelAgeRestricted(_ context.Context, channelID string) (bool, error) {
	if channelID == "sumiu" {
		return false, errors.New("banco fora")
	}
	return a[channelID], nil
}

type unconfirmed struct{}

func (unconfirmed) ChannelPerms(context.Context, string, string) (int64, error) {
	return 0, permission.ErrAgeRestricted
}

func TestChannelAccessPedeAIdade(t *testing.T) {
	err := channelAccess(context.Background(), unconfirmed{}, "adulto", "ana", permission.ViewChannel)
	// Quem só conhece "sem acesso à sala" (servir anexo, favoritas) segue negando.
	if !errors.Is(err, ErrAgeRestricted) || !errors.Is(err, ErrNoRoomAccess) || !errors.Is(err, permission.ErrAgeRestricted) || errors.Is(err, ErrRoomNotFound) {
		t.Fatalf("err = %v", err)
	}
}

func TestEncaminharSoEntreCanais18(t *testing.T) {
	rooms := NewForwardRooms(nil, nil, adultRooms{"adulto": true, "adulto2": true})
	tests := []struct {
		name           string
		origin, target Room
		want           error
	}{
		{"18+ para 18+", Room{ChannelID: "adulto"}, Room{ChannelID: "adulto2"}, nil},
		{"18+ para comum", Room{ChannelID: "adulto"}, Room{ChannelID: "geral"}, ErrForwardAgeRestricted},
		{"18+ para DM", Room{ChannelID: "adulto"}, Room{ConversationID: "dm1"}, ErrForwardAgeRestricted},
		{"comum para 18+", Room{ChannelID: "geral"}, Room{ChannelID: "adulto"}, nil},
		{"DM para comum", Room{ConversationID: "dm1"}, Room{ChannelID: "geral"}, nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if err := rooms.CanLeave(context.Background(), tt.origin, tt.target); !errors.Is(err, tt.want) {
				t.Errorf("err = %v, quero %v", err, tt.want)
			}
		})
	}
	for _, target := range []Room{{ChannelID: "geral"}, {ChannelID: "adulto"}} {
		if err := rooms.CanLeave(context.Background(), Room{ChannelID: "sumiu"}, target); err == nil {
			t.Error("sem saber se a origem é 18+, não encaminha")
		}
	}
	if err := rooms.CanLeave(context.Background(), Room{ChannelID: "adulto"}, Room{ChannelID: "sumiu"}); err == nil {
		t.Error("sem saber se o destino é 18+, não encaminha")
	}
}

func TestEncaminharDeCanal18Responde403(t *testing.T) {
	adult := "adulto"
	msg := authored(channelMsg("m1", "ana", "segredo"), "ana", "Ana")
	msg.ChannelID = &adult
	env := newForwardEnv(t, sender, fakeAccess{}, msg)
	router := forwardRouter(env, nil, "bia")
	rec := postJSON(router, "/api/channels/adulto/messages/m1/forward", map[string]any{"channel_id": "geral"})
	if rec.Code != http.StatusForbidden || len(env.store.created) != 0 {
		t.Fatalf("resposta %d %s, gravadas %d", rec.Code, rec.Body, len(env.store.created))
	}
}

// A lista de quem podia abrir vai para todos que leem a mensagem: quem não
// confirmou a idade não pode faltar nela.
func TestVisualizacaoUnicaNaoContaQuemNaoConfirmou(t *testing.T) {
	snap := permission.NewSnapshot("s1", "dono", permission.DefaultEveryone).WithMember("ana").WithMember("bia").
		WithChannel("adulto", permission.ChannelText).WithAgeRestricted("adulto").WithAdult("bia", time.Now().Add(-time.Hour))
	if got := channelReaders(snap, "adulto"); !reflect.DeepEqual(got, []string{"ana", "bia"}) {
		t.Fatalf("destinatários = %v", got)
	}
	// Num tópico do canal, os mesmos.
	snap.WithTopic("t1", "adulto", false)
	if got := channelReaders(snap, "t1"); !reflect.DeepEqual(got, []string{"ana", "bia"}) {
		t.Fatalf("destinatários no tópico = %v", got)
	}
}
