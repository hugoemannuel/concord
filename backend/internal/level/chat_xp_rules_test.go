package level

import (
	"errors"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

func TestIsEligibleChatMessage(t *testing.T) {
	base := ChatMessage{
		AuthorID:  "u1",
		ChannelID: "c1",
		Content:   "oi tudo bem",
	}
	cases := []struct {
		name string
		msg  ChatMessage
		want bool
	}{
		{"texto valido em canal", base, true},
		{"texto valido em dm", ChatMessage{AuthorID: "u1", ConversationID: "d1", Content: "opa"}, true},
		{"exatamente 3 caracteres", ChatMessage{AuthorID: "u1", ChannelID: "c1", Content: "  sim  "}, true},
		{"curto demais sem midia", ChatMessage{AuthorID: "u1", ChannelID: "c1", Content: "ok"}, false},
		{"vazio sem midia", ChatMessage{AuthorID: "u1", ChannelID: "c1", Content: "   "}, false},
		{"midia sem texto vale", ChatMessage{AuthorID: "u1", ChannelID: "c1", HasMedia: true}, true},
		{"comando barra ignorado", ChatMessage{AuthorID: "u1", ChannelID: "c1", Content: "/play musica"}, false},
		{"comando com midia ignorado", ChatMessage{AuthorID: "u1", ChannelID: "c1", Content: "/tts oi", HasMedia: true}, false},
		{"bot ignorado", ChatMessage{AuthorID: "u1", ChannelID: "c1", Content: "ola", IsBot: true}, false},
		{"sistema ignorado", ChatMessage{AuthorID: "u1", ChannelID: "c1", Content: "ola", IsSystem: true}, false},
		{"sem autor", ChatMessage{ChannelID: "c1", Content: "ola"}, false},
		{"sem sala", ChatMessage{AuthorID: "u1", Content: "ola"}, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := isEligibleChatMessage(tc.msg); got != tc.want {
				t.Fatalf("isEligibleChatMessage(%+v) = %v, want %v", tc.msg, got, tc.want)
			}
		})
	}
}

func TestNormalizeChatContent(t *testing.T) {
	if got := normalizeChatContent("  Oi   TUDO\tbem\n"); got != "oi tudo bem" {
		t.Fatalf("normalizeChatContent = %q", got)
	}
}

func TestScaleChatXP(t *testing.T) {
	cases := []struct {
		base    int64
		percent int
		want    int64
	}{
		{5, 100, 5},
		{5, 0, 5},
		{5, 200, 10},
		{5, 300, 15},
		{5, 400, 20},
		{5, 150, 8},
	}
	for _, tc := range cases {
		if got := scaleChatXP(tc.base, tc.percent); got != tc.want {
			t.Fatalf("scaleChatXP(%d, %d) = %d, want %d", tc.base, tc.percent, got, tc.want)
		}
	}
}

func TestBrasiliaDay(t *testing.T) {
	// 2026-12-29 01:30 UTC ainda é 2026-12-28 22:30 em Brasília (UTC-3).
	ts := time.Date(2026, 12, 29, 1, 30, 0, 0, time.UTC)
	if got := brasiliaDay(ts); got != "2026-12-28" {
		t.Fatalf("brasiliaDay = %q, want 2026-12-28", got)
	}
}

func TestChatGrantHelpers(t *testing.T) {
	if normalizeChatGrantPercent(0) != 100 || normalizeChatGrantPercent(200) != 200 {
		t.Fatal("normalizeChatGrantPercent inesperado")
	}
	if chatGrantError(pgx.ErrNoRows) != nil {
		t.Fatal("ErrNoRows deveria virar nil")
	}
	boom := errors.New("boom")
	if !errors.Is(chatGrantError(boom), boom) {
		t.Fatal("erro real deveria ser preservado")
	}
}
