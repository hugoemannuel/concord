package oauth

import (
	"context"
	"log"
	"time"

	"gin-quickstart/backend/internal/apicredential"
)

type store interface {
	FindClient(ctx context.Context, id string) (Client, error)
	InsertClient(ctx context.Context, c Client) error
	TouchClient(ctx context.Context, id string) error
	SaveCode(ctx context.Context, hash []byte, code Code) error
	RedeemCode(ctx context.Context, hash []byte, accept func(Code) error, refresh Refresh) (Issued, error)
	RotateRefresh(ctx context.Context, hash []byte, accept func(Grant) error, next Refresh) (Issued, error)
	UndoRotation(ctx context.Context, old, next []byte) error
	DeleteGrant(ctx context.Context, userID, grantID string) (bool, error)
	FindGrantByToken(ctx context.Context, hash []byte) (Issued, error)
	Connections(ctx context.Context, userID string) ([]connectionRow, error)
	Cleanup(ctx context.Context) error
}

// credentials emite e esquece os tokens de acesso (apicredential.Service).
type credentials interface {
	Issue(ctx context.Context, in apicredential.New) (string, apicredential.Credential, error)
	Forget(userID string)
}

// Refresh é o token de renovação que vai ser gravado.
type Refresh struct {
	Hash      []byte
	ExpiresAt time.Time
}

// Issued é uma ligação guardada, com o id dela.
type Issued struct {
	ID string
	Grant
}

type Service struct {
	cfg         Config
	store       store
	credentials credentials
	documents   *documents
	now         func() time.Time
}

func NewService(cfg Config, store store, credentials credentials, fetch jsonFetcher) *Service {
	return &Service{cfg: cfg, store: store, credentials: credentials, documents: newDocuments(fetch), now: time.Now}
}

// client acha quem pede: pela ficha (URL) ou pelo registro.
func (s *Service) client(ctx context.Context, id string) (Client, error) {
	if isDocumentID(id) {
		return s.documents.find(ctx, id)
	}
	return s.store.FindClient(ctx, id)
}

// MCPURL é o endereço que a pessoa cola na IA.
func (s *Service) MCPURL() string { return s.cfg.MCPURL() }

// Connections: o que está ligado à conta, do usado há menos tempo ao mais antigo.
func (s *Service) Connections(ctx context.Context, userID string) ([]Connection, error) {
	rows, err := s.store.Connections(ctx, userID)
	list := make([]Connection, 0, len(rows))
	for _, r := range rows {
		r.ClientHost = clientHost(r.clientID)
		list = append(list, r.Connection)
	}
	return list, err
}

// Disconnect desliga um programa: todos os tokens dele param na hora.
func (s *Service) Disconnect(ctx context.Context, userID, grantID string) error {
	found, err := s.store.DeleteGrant(ctx, userID, grantID)
	if err != nil {
		return err
	}
	if !found {
		return ErrNotFound
	}
	s.credentials.Forget(userID)
	return nil
}

// CleanupInterval: de quanto em quanto tempo sai o que não vale mais.
const CleanupInterval = time.Hour

func (s *Service) RunCleanup(ctx context.Context, every time.Duration) {
	ticker := time.NewTicker(every)
	defer ticker.Stop()
	for {
		if err := s.store.Cleanup(ctx); err != nil && ctx.Err() == nil {
			log.Printf("[oauth] limpeza: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
