package level

import (
	"context"
	"encoding/json"
	"testing"
	"time"
)

type fakeChatStore struct {
	totals map[string]int64
	today  map[string]int64
	day    map[string]string
	calls  int
}

func newFakeChatStore() *fakeChatStore {
	return &fakeChatStore{
		totals: make(map[string]int64),
		today:  make(map[string]int64),
		day:    make(map[string]string),
	}
}

func (f *fakeChatStore) AddChatXP(_ context.Context, userID string, baseXP int64, percent int, day string, dailyCap int64) (chatGrantResult, error) {
	f.calls++
	if f.day[userID] != day {
		f.day[userID] = day
		f.today[userID] = 0
	}
	rem := dailyCap - f.today[userID]
	if rem <= 0 {
		return chatGrantResult{totalXP: f.totals[userID], dailyXP: f.today[userID]}, nil
	}
	appliedBase := min(baseXP, rem)
	appliedXP := scaleChatXP(appliedBase, percent)
	f.today[userID] += appliedBase
	f.totals[userID] += appliedXP
	return chatGrantResult{
		totalXP:     f.totals[userID],
		appliedXP:   appliedXP,
		appliedBase: appliedBase,
		dailyXP:     f.today[userID],
	}, nil
}

type fakeChatPublisher struct {
	events []sentEvent
}

type sentEvent struct {
	userID string
	kind   string
	data   json.RawMessage
}

func (f *fakeChatPublisher) SendToUser(userID string, raw []byte) {
	var env struct {
		Type string          `json:"type"`
		Data json.RawMessage `json:"data"`
	}
	_ = json.Unmarshal(raw, &env)
	f.events = append(f.events, sentEvent{userID: userID, kind: env.Type, data: env.Data})
}

type fakeRealAccounts struct {
	real map[string]bool
}

func (f fakeRealAccounts) Lookup(_ context.Context, ids []string, _ time.Time) map[string]bool {
	out := make(map[string]bool, len(ids))
	for _, id := range ids {
		if f.real[id] {
			out[id] = true
		}
	}
	return out
}

type fakeEventMultiplier int

func (f fakeEventMultiplier) Multiplier(time.Time) int { return int(f) }

type fakePersonalBonus map[string]int

func (f fakePersonalBonus) Bonus(_ context.Context, _ time.Time, ids []string) map[string]int {
	out := make(map[string]int)
	for _, id := range ids {
		if v := f[id]; v > 0 {
			out[id] = v
		}
	}
	return out
}

func TestChatXP_OpenerAndReplyGrantBoth(t *testing.T) {
	now := time.Date(2026, 12, 28, 15, 0, 0, 0, time.UTC)
	store := newFakeChatStore()
	pub := &fakeChatPublisher{}
	svc := NewChatXP(store, pub).
		WithRealAccounts(fakeRealAccounts{real: map[string]bool{"ana": true, "bia": true}}).
		WithClock(func() time.Time { return now })

	// Ana puxa assunto na sala parada: ainda não ganha.
	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "ana", ChannelID: "c1", Content: "bom dia pessoal"})
	if store.totals["ana"] != 0 {
		t.Fatalf("ana ganhou falando sozinha: %d", store.totals["ana"])
	}

	// Bia responde 2 minutos depois: ambas ganham 5 XP.
	now = now.Add(2 * time.Minute)
	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "bia", ChannelID: "c1", Content: "bom dia ana!"})
	if store.totals["ana"] != 5 || store.totals["bia"] != 5 {
		t.Fatalf("totais = ana:%d bia:%d, want 5 e 5", store.totals["ana"], store.totals["bia"])
	}
}

func TestChatXP_CooldownAndDuplicate(t *testing.T) {
	now := time.Date(2026, 12, 28, 15, 0, 0, 0, time.UTC)
	store := newFakeChatStore()
	pub := &fakeChatPublisher{}
	svc := NewChatXP(store, pub).WithClock(func() time.Time { return now })

	// Conversa ativa: ana e bia.
	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "ana", ConversationID: "dm1", Content: "oi bia"})
	now = now.Add(5 * time.Second)
	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "bia", ConversationID: "dm1", Content: "oi ana"})

	// Ana manda outra mensagem 10 s depois (< 30 s de cooldown): não ganha.
	now = now.Add(10 * time.Second)
	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "ana", ConversationID: "dm1", Content: "tudo certo?"})
	if store.totals["ana"] != 5 {
		t.Fatalf("ana ganhou dentro do cooldown: %d", store.totals["ana"])
	}

	// Após 35 s, ana manda texto idêntico ao último que ganhou: bloqueado.
	now = now.Add(35 * time.Second)
	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "ana", ConversationID: "dm1", Content: "  OI   bia  "})
	if store.totals["ana"] != 5 {
		t.Fatalf("ana ganhou com mensagem repetida: %d", store.totals["ana"])
	}

	// Com texto diferente após cooldown: ganha +5 XP.
	now = now.Add(1 * time.Second)
	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "ana", ConversationID: "dm1", Content: "vamos jogar?"})
	if store.totals["ana"] != 10 {
		t.Fatalf("ana = %d, want 10", store.totals["ana"])
	}
}

func TestChatXP_OpenerExpiresAfter15Min(t *testing.T) {
	now := time.Date(2026, 12, 28, 15, 0, 0, 0, time.UTC)
	store := newFakeChatStore()
	pub := &fakeChatPublisher{}
	svc := NewChatXP(store, pub).WithClock(func() time.Time { return now })

	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "ana", ChannelID: "c1", Content: "alguem ai?"})
	// Bia responde 20 min depois: passou dos 15 min de abertura, mas dentro dos 30 min de sala ativa.
	now = now.Add(20 * time.Minute)
	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "bia", ChannelID: "c1", Content: "agora cheguei"})
	if store.totals["ana"] != 0 {
		t.Fatalf("abertura expirada nao devia creditar ana: %d", store.totals["ana"])
	}
	if store.totals["bia"] != 5 {
		t.Fatalf("bia devia ganhar (sala ativa 30 min): %d", store.totals["bia"])
	}
}

func TestChatXP_UnverifiedAccountDoesNotEarnOrUnlock(t *testing.T) {
	now := time.Date(2026, 12, 28, 15, 0, 0, 0, time.UTC)
	store := newFakeChatStore()
	pub := &fakeChatPublisher{}
	svc := NewChatXP(store, pub).
		WithRealAccounts(fakeRealAccounts{real: map[string]bool{"ana": true}}).
		WithClock(func() time.Time { return now })

	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "ana", ChannelID: "c1", Content: "oi gente"})
	now = now.Add(1 * time.Minute)
	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "fake", ChannelID: "c1", Content: "oi ana"})

	if store.totals["ana"] != 0 || store.totals["fake"] != 0 {
		t.Fatalf("conta falsa nao devia gerar nem destravar XP: %+v", store.totals)
	}
}

func TestChatXP_EventMultiplierPersonalBonusAndLevelUp(t *testing.T) {
	now := time.Date(2026, 12, 25, 15, 0, 0, 0, time.UTC)
	store := newFakeChatStore()
	// Nível 1 -> 2 precisa de 155 XP; ana está com 145 XP.
	store.totals["ana"] = 145
	pub := &fakeChatPublisher{}
	svc := NewChatXP(store, pub).
		WithEvents(fakeEventMultiplier(200)).
		WithPersonalBonus(fakePersonalBonus{"ana": 100}).
		WithClock(func() time.Time { return now })

	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "bia", ChannelID: "c1", Content: "feliz natal"})
	now = now.Add(10 * time.Second)
	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "ana", ChannelID: "c1", Content: "feliz natal bia!"})

	// ana: evento 200% + natal 100% = 300% -> 5 * 3 = 15 XP -> 145 + 15 = 160 XP (subiu para nível 2!)
	if store.totals["ana"] != 160 {
		t.Fatalf("ana = %d, want 160", store.totals["ana"])
	}
	var gotChatXP, gotLevelUp bool
	for _, ev := range pub.events {
		if ev.userID == "ana" && ev.kind == "level:chat_xp" {
			gotChatXP = true
		}
		if ev.userID == "ana" && ev.kind == "level:up" {
			gotLevelUp = true
		}
	}
	if !gotChatXP || !gotLevelUp {
		t.Fatalf("eventos ana: chat_xp=%v level_up=%v (todos=%+v)", gotChatXP, gotLevelUp, pub.events)
	}
}

func TestChatXP_PruneExpiredEntries(t *testing.T) {
	now := time.Date(2026, 12, 28, 15, 0, 0, 0, time.UTC)
	store := newFakeChatStore()
	pub := &fakeChatPublisher{}
	svc := NewChatXP(store, pub).WithClock(func() time.Time { return now })

	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "ana", ChannelID: "c1", Content: "alguem ai?"})
	if len(svc.roomActivity) != 1 || len(svc.pendingOpener) != 1 {
		t.Fatalf("esperava 1 sala e 1 abertura antes da limpeza")
	}

	// Depois de mais de 30 min, outra mensagem dispara a limpeza das salas vencidas.
	now = now.Add(35 * time.Minute)
	svc.OnMessage(context.Background(), ChatMessage{AuthorID: "bia", ChannelID: "c2", Content: "ola sala 2"})
	if _, ok := svc.roomActivity["channel:c1"]; ok {
		t.Fatal("sala vencida c1 deveria ter sido limpa")
	}
	if _, ok := svc.pendingOpener["channel:c1"]; ok {
		t.Fatal("abertura vencida c1 deveria ter sido limpa")
	}
}
