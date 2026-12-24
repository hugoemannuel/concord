package apicredential

import (
	"context"
	"log"
	"strings"
	"time"
	"unicode/utf8"

	"gin-quickstart/backend/internal/platform/authctx"
)

type store interface {
	FindByHash(ctx context.Context, hash []byte) (Credential, error)
	Alive(ctx context.Context, id string) (bool, error)
	Insert(ctx context.Context, in New, hash []byte) (Credential, error)
	List(ctx context.Context, userID string, kind authctx.Kind) ([]Credential, error)
	Delete(ctx context.Context, userID, id string) (bool, error)
	DeleteClient(ctx context.Context, userID, clientID string) (bool, error)
	Touch(ctx context.Context, id string, every time.Duration) error
	DeleteDead(ctx context.Context) (int64, error)
}

type Service struct {
	store     store
	cache     *cache
	now       func() time.Time
	onRevoked []func(userID string)
}

func NewService(store store) *Service {
	return &Service{store: store, cache: newCache(), now: time.Now}
}

// OnRevoked roda quando alguma credencial da conta deixa de valer (ex.: fechar
// o gateway do bot). Só no boot.
func (s *Service) OnRevoked(fn func(userID string)) { s.onRevoked = append(s.onRevoked, fn) }

const maxName = 64

func (in *New) clean(now time.Time) error {
	if _, ok := prefixes[in.Kind]; !ok {
		return ErrInvalidKind
	}
	in.Name = strings.TrimSpace(in.Name)
	if n := utf8.RuneCountInString(in.Name); n > maxName || (n == 0 && in.Kind != authctx.Bot) {
		return ErrInvalidName
	}
	if in.ExpiresAt != nil && !now.Before(*in.ExpiresAt) {
		return ErrExpired
	}
	scopes, err := cleanScopes(in.Kind, in.Scopes)
	in.Scopes = scopes
	return err
}

// Issue cria a credencial e devolve o token, que não dá para ver de novo. A de
// bot troca a que existia: o token antigo para de valer na hora.
func (s *Service) Issue(ctx context.Context, in New) (string, Credential, error) {
	if err := in.clean(s.now()); err != nil {
		return "", Credential{}, err
	}
	token, hash, err := newToken(in.Kind)
	if err != nil {
		return "", Credential{}, err
	}
	cred, err := s.store.Insert(ctx, in, hash)
	if err != nil {
		return "", Credential{}, err
	}
	if in.Kind == authctx.Bot {
		s.Forget(in.UserID)
	}
	return token, cred, nil
}

// Resolve: de quem é o token. ErrInvalid = 401; outro erro é do banco.
func (s *Service) Resolve(ctx context.Context, token string) (Credential, error) {
	if !wellFormed(token) {
		return Credential{}, ErrInvalid
	}
	hash := hashToken(token)
	key := string(hash)
	cred, fresh, forgets := s.cache.get(key, s.now())
	if fresh {
		return cred, nil
	}
	cred, err := s.store.FindByHash(ctx, hash)
	if err != nil {
		return Credential{}, err
	}
	s.touch(ctx, cred)
	s.cache.put(key, cred, s.now(), forgets)
	return cred, nil
}

// Alive confere no banco, sem cache, se a credencial ainda vale (abrir uma
// conexão que vai durar horas).
func (s *Service) Alive(ctx context.Context, id string) (bool, error) { return s.store.Alive(ctx, id) }

// touch grava o último uso. Falhar não derruba o pedido.
func (s *Service) touch(ctx context.Context, cred Credential) {
	if err := s.store.Touch(ctx, cred.ID, CacheTTL); err != nil {
		log.Printf("[apicredential] último uso de %s: %v", cred.ID, err)
	}
}

func (s *Service) List(ctx context.Context, userID string, kind authctx.Kind) ([]Credential, error) {
	return s.store.List(ctx, userID, kind)
}

// Revoke apaga uma credencial da pessoa.
func (s *Service) Revoke(ctx context.Context, userID, id string) error {
	return s.revoked(userID)(s.store.Delete(ctx, userID, id))
}

// RevokeClient desliga um programa ligado à conta (OAuth).
func (s *Service) RevokeClient(ctx context.Context, userID, clientID string) error {
	return s.revoked(userID)(s.store.DeleteClient(ctx, userID, clientID))
}

func (s *Service) revoked(userID string) func(found bool, err error) error {
	return func(found bool, err error) error {
		s.Forget(userID)
		if err == nil && !found {
			return ErrNotFound
		}
		return err
	}
}

// Forget: o próximo pedido da conta vai ao banco (suspendeu, encerrou as
// sessões, trocou o token, apagou a conta ou o bot), e quem está ligado cai.
func (s *Service) Forget(userID string) {
	s.cache.forgetUser(userID)
	for _, fn := range s.onRevoked {
		fn(userID)
	}
}

// CleanupInterval: de quanto em quanto tempo as credenciais mortas saem do banco.
const CleanupInterval = 6 * time.Hour

// RunCleanup apaga as mortas até ctx acabar.
func (s *Service) RunCleanup(ctx context.Context, every time.Duration) {
	ticker := time.NewTicker(every)
	defer ticker.Stop()
	for {
		if _, err := s.store.DeleteDead(ctx); err != nil && ctx.Err() == nil {
			log.Printf("[apicredential] limpeza: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
