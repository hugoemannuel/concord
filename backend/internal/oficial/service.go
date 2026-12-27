package oficial

import (
	"context"
	"errors"
	"log"
	"time"

	"gin-quickstart/backend/internal/server"
)

type store interface {
	ServerID(ctx context.Context) (string, error)
	View(ctx context.Context, userID string) (*View, error)
	MarkSeen(ctx context.Context, userID string) (bool, error)
	MarkArrived(ctx context.Context, serverID, userID string) error
	OnlyMentions(ctx context.Context, serverID, userID string) error
}

// admitter põe gente no servidor (server.Service).
type admitter interface {
	Admit(ctx context.Context, serverID, userID string) error
	AdmitQuietly(ctx context.Context, serverID, userID string) error
	Announce(ctx context.Context, serverID, userID string) error
}

// leaver tira a pessoa do servidor (server.Moderation).
type leaver interface {
	Leave(ctx context.Context, serverID, userID string) error
}

type Service struct {
	store  store
	enter  admitter
	leaver leaver
}

func NewService(st store, enter admitter, leaver leaver) *Service {
	return &Service{store: st, enter: enter, leaver: leaver}
}

// View é o servidor oficial para userID (nil = não há).
func (s *Service) View(ctx context.Context, userID string) (*View, error) {
	return s.store.View(ctx, userID)
}

// enrollTimeout: o cadastro espera a entrada, mas não por muito tempo.
const enrollTimeout = 5 * time.Second

// Enroll põe a conta nova no servidor oficial, sem anunciar: quem anuncia é o
// "continuar" (Answer). Falhar não atrapalha o cadastro; a pessoa entra depois
// pelo rank de servidores.
func (s *Service) Enroll(ctx context.Context, userID string) {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), enrollTimeout)
	defer cancel()
	id, err := s.store.ServerID(ctx)
	if err == nil && id != "" {
		err = s.admit(ctx, id, userID, s.enter.AdmitQuietly)
	}
	if err != nil {
		log.Printf("[oficial] conta nova %s fora do servidor oficial: %v", userID, err)
	}
}

// Join é a volta de quem saiu: entra como em qualquer servidor e a janela da
// primeira abertura não aparece (a escolha já foi feita). Já estar dentro não é erro.
func (s *Service) Join(ctx context.Context, userID string) (*View, error) {
	id, err := s.serverID(ctx)
	if err != nil {
		return nil, err
	}
	if err := s.admit(ctx, id, userID, s.enter.Admit); err != nil && !errors.Is(err, server.ErrAlreadyMember) {
		return nil, err
	}
	if _, err := s.store.MarkSeen(ctx, userID); err != nil {
		return nil, err
	}
	return s.store.View(ctx, userID)
}

// Answer é a resposta à janela: ficar (e aí o servidor sabe da chegada) ou sair.
func (s *Service) Answer(ctx context.Context, userID string, stay bool) (*View, error) {
	id, err := s.serverID(ctx)
	if err != nil {
		return nil, err
	}
	if stay {
		err = s.stay(ctx, id, userID)
	} else {
		err = s.leave(ctx, id, userID)
	}
	if err != nil {
		return nil, err
	}
	return s.store.View(ctx, userID)
}

func (s *Service) stay(ctx context.Context, serverID, userID string) error {
	view, err := s.store.View(ctx, userID)
	if err != nil {
		return err
	}
	if view == nil || !view.IsMember {
		return ErrNotMember
	}
	first, err := s.store.MarkSeen(ctx, userID)
	if err != nil || !first {
		return err
	}
	if err := s.enter.Announce(ctx, serverID, userID); err != nil {
		// A resposta já valeu: só o aviso de chegada se perde.
		log.Printf("[oficial] chegada de %s sem aviso: %v", userID, err)
	}
	return nil
}

// Arrived: userID entrou em serverID por conta própria (convite, pedido aprovado). No
// oficial, a escolha já está feita e a janela não aparece.
func (s *Service) Arrived(ctx context.Context, serverID, userID string) {
	if err := s.store.MarkArrived(ctx, serverID, userID); err != nil {
		log.Printf("[oficial] entrada de %s: %v", userID, err)
	}
}

func (s *Service) leave(ctx context.Context, serverID, userID string) error {
	if err := s.leaver.Leave(ctx, serverID, userID); err != nil {
		return err
	}
	_, err := s.store.MarkSeen(ctx, userID)
	return err
}

// admit: a preferência de notificação vem antes, para a primeira mensagem já
// encontrar a escolha certa.
func (s *Service) admit(ctx context.Context, serverID, userID string, enter func(ctx context.Context, serverID, userID string) error) error {
	if err := s.store.OnlyMentions(ctx, serverID, userID); err != nil {
		return err
	}
	return enter(ctx, serverID, userID)
}

func (s *Service) serverID(ctx context.Context) (string, error) {
	id, err := s.store.ServerID(ctx)
	if err == nil && id == "" {
		err = ErrNoServer
	}
	return id, err
}
