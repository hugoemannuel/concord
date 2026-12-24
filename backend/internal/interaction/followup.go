package interaction

import (
	"context"
	"fmt"
	"strconv"
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"
)

// Depois da primeira resposta: por 15 minutos o bot edita ou apaga a @original e
// manda outras mensagens.

// publicPerWindow: mensagens públicas de um bot numa sala a cada publicWindow,
// somando as interações de todos. Mais folgado que o da API (5 a cada 5 s), porque
// cada uma nasce do uso de alguém.
const (
	publicPerWindow = 20
	publicWindow    = 10 * time.Second
)

// writeLimits: por interação, para um bot em laço, e por bot e sala.
type writeLimits struct{ perSession, public *ratelimit.Limiter }

func newWriteLimits() *writeLimits {
	return &writeLimits{
		perSession: ratelimit.New(5, 5*time.Second, maxSessions),
		public:     ratelimit.New(publicPerWindow, publicWindow, maxSessions),
	}
}

// LimitError: escreveu demais; RetryAfter diz quanto esperar.
type LimitError struct{ RetryAfter time.Duration }

func (e *LimitError) Error() string { return "muitos pedidos, espere um pouco" }

// Seconds é o valor do Retry-After.
func (e *LimitError) Seconds() int {
	n, _ := strconv.Atoi(ratelimit.RetryAfterSeconds(e.RetryAfter))
	return n
}

// follow acha uma interação já respondida (ou adiada) e a prende enquanto do roda.
func (s *Service) follow(id, token string, do func(sess *session) (*Message, error)) (*Message, error) {
	sess, err := s.find(id, token)
	if err != nil {
		return nil, err
	}
	if wait, ok := s.writes.perSession.Allow(sess.id); !ok {
		return nil, &LimitError{wait}
	}
	sess.mu.Lock()
	defer sess.mu.Unlock()
	switch sess.state {
	case closed:
		return nil, ErrNotFound
	case pending:
		return nil, fmt.Errorf("%w: responda antes pelo /callback", ErrNoOriginal)
	}
	return do(sess)
}

// EditOriginal: PATCH .../messages/@original. Numa resposta adiada, é ela que sai
// agora.
func (s *Service) EditOriginal(ctx context.Context, id, token string, d Data) (*Message, error) {
	return s.follow(id, token, func(sess *session) (*Message, error) {
		c, err := d.content()
		if err != nil {
			return nil, err
		}
		if sess.state == deferred {
			return s.sendOriginal(ctx, sess, c, sess.hidden)
		}
		if sess.original == nil {
			return nil, ErrNoOriginal
		}
		return s.edit(ctx, sess, *sess.original, c)
	})
}

// DeleteOriginal: DELETE .../messages/@original. Numa resposta adiada, desiste dela.
func (s *Service) DeleteOriginal(ctx context.Context, id, token string) error {
	_, err := s.follow(id, token, func(sess *session) (*Message, error) {
		if sess.state == deferred {
			s.settle(sess, false)
			return nil, nil
		}
		if sess.original == nil {
			return nil, ErrNoOriginal
		}
		if err := s.remove(ctx, sess, *sess.original); err != nil {
			return nil, err
		}
		sess.original = nil
		return nil, nil
	})
	return err
}

func (s *Service) remove(ctx context.Context, sess *session, ref messageRef) error {
	if !ref.ephemeral {
		return s.Sender.Delete(ctx, sess.room, ref.id, sess.botID)
	}
	s.ephemerals.remove(ref.id)
	s.tell(sess, "update", appEvent{DeletedMessageID: ref.id})
	return nil
}

// FollowUp: POST .../messages. Logo depois de um defer, vale como a resposta
// adiada (e é efêmera se ela era).
func (s *Service) FollowUp(ctx context.Context, id, token string, d Data) (*Message, error) {
	return s.follow(id, token, func(sess *session) (*Message, error) {
		c, err := d.content()
		if err != nil {
			return nil, err
		}
		if sess.state == deferred {
			return s.sendOriginal(ctx, sess, c, sess.hidden)
		}
		return s.send(ctx, sess, c, d.Ephemeral)
	})
}
