package aviso

import (
	"context"
	"strings"
	"time"
)

const (
	updateEvent = "aviso:update"
	// historyLimit: quantos avisos o histórico do time mostra.
	historyLimit = 50
)

type store interface {
	ActiveForUser(ctx context.Context, userID string, now time.Time) ([]Announcement, error)
	ActiveGlobal(ctx context.Context, now time.Time) ([]Announcement, error)
	Recent(ctx context.Context, limit int) ([]Announcement, error)
	TargetLabel(ctx context.Context, targetType, targetID string) (string, error)
	ServerMemberIDs(ctx context.Context, serverID string) ([]string, error)
	ActiveTargetedUserIDs(ctx context.Context, now time.Time) ([]string, error)
	Insert(ctx context.Context, a Announcement, imageID, authorID string) error
	End(ctx context.Context, id string, now time.Time) (Announcement, error)
}

type publisher interface {
	BroadcastAll(event []byte)
	SendToUser(userID string, event []byte)
	IsConnected(userID string) bool
}

type Service struct {
	store store
	pub   publisher
	audit auditor
	tech  map[string]bool
	now   func() time.Time
}

// NewService: techIDs (TECH_TEAM_USER_IDS) podem enviar e encerrar avisos.
func NewService(store store, pub publisher, techIDs []string) *Service {
	tech := make(map[string]bool, len(techIDs))
	for _, id := range techIDs {
		if norm := normalizeID(id); norm != "" {
			tech[norm] = true
		}
	}
	return &Service{store: store, pub: pub, tech: tech, now: time.Now}
}

func normalizeID(id string) string {
	return strings.ToLower(strings.TrimSpace(id))
}

// CanManage: a pessoa é do time tech.
func (s *Service) CanManage(userID string) bool { return s.tech[normalizeID(userID)] }

// View: os avisos no ar visíveis para userID, do mais antigo ao mais novo.
func (s *Service) View(ctx context.Context, userID string) (View, error) {
	list, err := s.activeForUser(ctx, userID)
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

// Send grava o aviso e o entrega na hora para os destinatários online.
func (s *Service) Send(ctx context.Context, userID string, in Input) (Announcement, error) {
	if !s.CanManage(userID) {
		return Announcement{}, ErrForbidden
	}
	in, err := in.normalized()
	if err != nil {
		return Announcement{}, err
	}
	label, err := s.store.TargetLabel(ctx, in.TargetType, in.TargetID)
	if err != nil {
		return Announcement{}, err
	}
	a := in.announcement(s.now())
	a.TargetLabel = label
	if err := s.store.Insert(ctx, a, in.ImageID, userID); err != nil {
		return Announcement{}, err
	}
	s.recordAudit(ctx, userID, auditActionSend, a, map[string]any{
		"aviso_id": a.ID, "titulo": a.Title, "escopo": a.TargetType, "dias": in.Days,
	})
	s.deliver(ctx, a.TargetType, a.TargetID)
	return a, nil
}

// End tira o aviso do ar: quem ainda não viu não vê mais.
func (s *Service) End(ctx context.Context, userID, id string) error {
	if !s.CanManage(userID) {
		return ErrForbidden
	}
	ended, err := s.store.End(ctx, id, s.now())
	if err != nil {
		return err
	}
	s.recordAudit(ctx, userID, auditActionEnd, ended, map[string]any{
		"aviso_id": ended.ID, "titulo": ended.Title, "escopo": ended.TargetType,
	})
	s.deliver(ctx, ended.TargetType, ended.TargetID)
	return nil
}

func (s *Service) activeForUser(ctx context.Context, userID string) ([]Announcement, error) {
	list, err := s.store.ActiveForUser(ctx, userID, s.now())
	return nonNil(list), err
}

// nonNil: lista vazia sai como [] no JSON, não null.
func nonNil(list []Announcement) []Announcement {
	if list == nil {
		return []Announcement{}
	}
	return list
}
