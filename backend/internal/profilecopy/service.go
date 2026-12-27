package profilecopy

import (
	"context"

	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/user"
)

// profiles lê o perfil de alguém (com as regras de quem pode ver) e veste a
// personalização em outro (user.ProfileService).
type profiles interface {
	Profile(ctx context.Context, viewerID, userID string) (user.PublicProfile, error)
	ApplyLook(ctx context.Context, userID string, look user.ProfileLook) (*user.User, *string, error)
}

// members lê o que a pessoa trocou no perfil de um servidor
// (memberprofile.Service); quem não é membro não vê.
type members interface {
	Seen(ctx context.Context, serverID, viewerID, userID string) (memberprofile.Overrides, error)
}

type Service struct {
	profiles profiles
	members  members
}

func NewService(profiles profiles, members members) *Service {
	return &Service{profiles: profiles, members: members}
}

// Source é de quem copiar. ServerID preenchido: o perfil que ela usa naquele
// servidor, como no cartão aberto de lá.
type Source struct {
	UserID   string
	ServerID string
}

// Copy veste em userID a personalização de from. Devolve a conta e a imagem de
// faixa que deixou de ser usada (nil = nenhuma).
func (s *Service) Copy(ctx context.Context, userID string, from Source) (*user.User, *string, error) {
	if from.UserID == userID {
		return nil, nil, ErrCannotCopy
	}
	profile, err := s.profiles.Profile(ctx, userID, from.UserID)
	if err != nil {
		return nil, nil, err
	}
	if profile.IsBot {
		return nil, nil, ErrCannotCopy
	}
	server, err := s.inServer(ctx, userID, from)
	if err != nil {
		return nil, nil, err
	}
	return s.profiles.ApplyLook(ctx, userID, lookOf(profile, server))
}

func (s *Service) inServer(ctx context.Context, viewerID string, from Source) (memberprofile.Overrides, error) {
	if from.ServerID == "" {
		return memberprofile.Overrides{}, nil
	}
	return s.members.Seen(ctx, from.ServerID, viewerID, from.UserID)
}
