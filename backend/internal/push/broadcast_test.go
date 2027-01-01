package push

import (
	"context"
	"fmt"
	"sync"
	"testing"
	"testing/synctest"
	"time"

	"gin-quickstart/backend/internal/platform/fcm"
)

// slowSender: cada envio leva 60 ms e falha se o prazo acabou, como o FCM.
type slowSender struct {
	mu   sync.Mutex
	sent map[string]bool
}

func (*slowSender) Enabled() bool { return true }

func (s *slowSender) Send(ctx context.Context, m fcm.Message) error {
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-time.After(60 * time.Millisecond):
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.sent[m.Token] = true
	return nil
}

type manyTokens struct{ TokenStore }

func (manyTokens) TokensForUsers(_ context.Context, ids []string) (map[string][]string, error) {
	out := map[string][]string{}
	for _, id := range ids {
		out[id] = []string{"t-" + id}
	}
	return out, nil
}

func TestArrobaAllChegaATodosNumServidorGrande(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		var ids []string
		for i := range 700 {
			ids = append(ids, fmt.Sprintf("u%03d", i))
		}
		sender := &slowSender{sent: map[string]bool{}}
		n := NewNotifier(Deps{Sender: sender, Tokens: manyTokens{}})
		ctx, cancel := context.WithTimeout(t.Context(), sendTimeout)
		defer cancel()
		n.deliverAll(ctx, ids, fcm.Message{Title: "oi"})
		if len(sender.sent) != len(ids) {
			t.Errorf("chegou a %d de %d pessoas", len(sender.sent), len(ids))
		}
	})
}
