package level

import (
	"context"
	"testing"
	"time"

	"gin-quickstart/backend/internal/message"
)

type spyMessagePublisher struct {
	created int
}

func (s *spyMessagePublisher) PublishMessageCreate(message.CreateEvent)    { s.created++ }
func (s *spyMessagePublisher) PublishMessageDelete(message.DeleteEvent)    {}
func (s *spyMessagePublisher) PublishMessageUpdate(message.UpdateEvent)    {}
func (s *spyMessagePublisher) PublishPollUpdate(message.PollUpdateEvent)   {}
func (s *spyMessagePublisher) PublishReactionAdd(message.ReactionEvent)    {}
func (s *spyMessagePublisher) PublishReactionRemove(message.ReactionEvent) {}
func (s *spyMessagePublisher) PublishMessagePin(message.PinEvent)          {}
func (s *spyMessagePublisher) PublishMessageUnpin(message.UnpinEvent)      {}

func TestChatMessageFromEvent(t *testing.T) {
	chID := "c1"
	gif := "https://ex.com/g.gif"
	sys := "birthday"
	msg := chatMessageFromEvent(message.CreateEvent{
		ChannelID: &chID,
		Message: message.Message{
			AuthorID:   "u1",
			Author:     &message.Author{IsBot: true},
			SystemKind: &sys,
			Content:    "oi",
			GifURL:     &gif,
		},
	})
	if msg.ChannelID != "c1" || !msg.IsBot || !msg.IsSystem || !msg.HasMedia || msg.AuthorID != "u1" {
		t.Fatalf("chatMessageFromEvent = %+v", msg)
	}
}

func TestWrapMessages_ForwardsAndTriggersChatXP(t *testing.T) {
	spy := &spyMessagePublisher{}
	if WrapMessages(spy, nil) != spy {
		t.Fatal("nil tap deveria devolver inner")
	}

	tap := NewChatTap(context.Background())
	pub := WrapMessages(spy, tap)

	chID := "c1"
	store := newFakeChatStore()
	ws := &fakeChatPublisher{}
	now := time.Date(2026, 12, 28, 15, 0, 0, 0, time.UTC)
	chatXP := NewChatXP(store, ws).WithClock(func() time.Time { return now })
	tap.Attach(chatXP)

	pub.PublishMessageCreate(message.CreateEvent{
		ChannelID: &chID,
		Message:   message.Message{AuthorID: "ana", Content: "oi gente"},
	})
	// Pequena espera para a goroutine da primeira mensagem registrar a abertura.
	time.Sleep(30 * time.Millisecond)
	pub.PublishMessageCreate(message.CreateEvent{
		ChannelID: &chID,
		Message:   message.Message{AuthorID: "bia", Content: "oi ana!"},
	})
	deadline := time.Now().Add(time.Second)
	for time.Now().Before(deadline) {
		if store.totals["ana"] == 5 && store.totals["bia"] == 5 {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	if spy.created != 2 || store.totals["ana"] != 5 || store.totals["bia"] != 5 {
		t.Fatalf("spy=%d totals=%+v", spy.created, store.totals)
	}
}
