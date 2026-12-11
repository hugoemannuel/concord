package aviso

import (
	"context"
	"log"
	"time"

	"gin-quickstart/backend/internal/platform/wsevent"
)

const (
	updateEvent = "aviso:update"
	// historyLimit: quantos avisos o histórico do time mostra.
	historyLimit = 50
)

type store interface {
	Active(ctx context.Context, now time.Time) ([]Announcement, error)
	Recent(ctx context.Context, limit int) ([]Announcement, error)
	Insert(ctx context.Context, a Announcement, imageID, authorID string) error
	End(ctx context.Context, id string, now time.Time) error
}

type publisher interface {
	BroadcastAll(event []byte)
}

type Service struct {
	store store
	pub   publisher
	tech  map[string]bool
	now   func() time.Time
}

// NewService: techIDs (TECH_TEAM_USER_IDS) podem enviar e encerrar avisos.
func NewService(store store, pub publisher, techIDs []string) *Service {
	tech := make(map[string]bool, len(techIDs))
	for _, id := range techIDs {
		tech[id] = true
	}
	return &Service{store: store, pub: pub, tech: tech, now: time.Now}
}

// CanManage: a pessoa é do time tech.
func (s *Service) CanManage(userID string) bool { return s.tech[userID] }

// View: os avisos no ar, do mais antigo ao mais novo.
func (s *Service) View(ctx context.Context, userID string) (View, error) {
	list, err := s.active(ctx)
	return View{Announcements: list, CanManage: s.CanManage(userID)}, err
}

// History: os últimos avisos enviados, no ar ou não (só o time).
func (s *Service) History(ctx context.Context, userID string) ([]Announcement, error) {
	if !s.CanManage(userID) {
		return nil, ErrForbidden
	}
	list, err := s.store.Recent(ctx, historyLimit)
	return nonNil(list), err
}

// Send grava o aviso e o mostra na hora para quem está online.
func (s *Service) Send(ctx context.Context, userID string, in Input) (Announcement, error) {
	if !s.CanManage(userID) {
		return Announcement{}, ErrForbidden
	}
	in, err := in.normalized()
	if err != nil {
		return Announcement{}, err
	}
	a := in.announcement(s.now())
	if err := s.store.Insert(ctx, a, in.ImageID, userID); err != nil {
		return Announcement{}, err
	}
	s.broadcast(ctx)
	return a, nil
}

// End tira o aviso do ar: quem ainda não viu não vê mais.
func (s *Service) End(ctx context.Context, userID, id string) error {
	if !s.CanManage(userID) {
		return ErrForbidden
	}
	if err := s.store.End(ctx, id, s.now()); err != nil {
		return err
	}
	s.broadcast(ctx)
	return nil
}

// broadcast manda a lista inteira: assim ninguém precisa buscar de novo (todo
// mundo online pediria ao mesmo tempo). A falha só vai para o log: o aviso já
// está gravado e chega na próxima conexão. Não depende do pedido: se a conexão
// de quem enviou cair depois de gravar, os outros recebem do mesmo jeito.
func (s *Service) broadcast(ctx context.Context) {
	ctx = context.WithoutCancel(ctx)
	list, err := s.active(ctx)
	if err != nil {
		log.Printf("[aviso] listar para avisar: %v", err)
		return
	}
	s.pub.BroadcastAll(wsevent.Marshal(updateEvent, struct {
		Announcements []Announcement `json:"announcements"`
	}{list}))
}

func (s *Service) active(ctx context.Context) ([]Announcement, error) {
	list, err := s.store.Active(ctx, s.now())
	return nonNil(list), err
}

// nonNil: lista vazia sai como [] no JSON, não null.
func nonNil(list []Announcement) []Announcement {
	if list == nil {
		return []Announcement{}
	}
	return list
}
