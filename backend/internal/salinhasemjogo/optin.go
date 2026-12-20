package salinhasemjogo

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/permission"
)

// OptIn: se o servidor participa (para a seção das configurações).
func (s *Service) OptIn(ctx context.Context, actorID, serverID string) (bool, error) {
	if err := s.deps.Perms.Require(ctx, serverID, actorID, permission.ManageServer); err != nil {
		return false, mapPermErr(err)
	}
	return s.store.OptIn(ctx, serverID)
}

// SetOptIn liga ou desliga a participação (Gerenciar servidor). Desligar
// cancela as partidas abertas do servidor, como se quem publicou cancelasse.
func (s *Service) SetOptIn(ctx context.Context, actorID, serverID string, on bool) error {
	if err := s.deps.Perms.Require(ctx, serverID, actorID, permission.ManageServer); err != nil {
		return mapPermErr(err)
	}
	if err := s.store.SetOptIn(ctx, serverID, on); err != nil {
		return err
	}
	if !on {
		s.cancelAllOf(ctx, serverID, actorID)
	}
	return nil
}

func (s *Service) cancelAllOf(ctx context.Context, serverID, actorID string) {
	ids, err := s.store.OpenOfServer(ctx, serverID)
	if err != nil {
		log.Printf("[salinhas] partidas abertas de %s: %v", serverID, err)
		return
	}
	for _, id := range ids {
		m, _, err := s.store.Get(ctx, id)
		if err == nil {
			err = s.cancel(ctx, m, actorID)
		}
		if err != nil {
			log.Printf("[salinhas] cancelar %s: %v", id, err)
		}
	}
}

// Settings: a seção das configurações (participa e canal dos convites).
type Settings struct {
	Enabled       bool    `json:"enabled"`
	PostChannelID *string `json:"post_channel_id"`
}

// Settings lê a configuração do servidor (Gerenciar servidor).
func (s *Service) Settings(ctx context.Context, actorID, serverID string) (Settings, error) {
	on, err := s.OptIn(ctx, actorID, serverID)
	if err != nil {
		return Settings{}, err
	}
	ch, err := s.store.PostChannel(ctx, serverID)
	return Settings{Enabled: on, PostChannelID: ch}, err
}

// SetPostChannel escolhe o canal de texto em que o servidor recebe os convites
// de outros servidores ("" = o primeiro canal de texto).
func (s *Service) SetPostChannel(ctx context.Context, actorID, serverID, channelID string) error {
	if err := s.deps.Perms.Require(ctx, serverID, actorID, permission.ManageServer); err != nil {
		return mapPermErr(err)
	}
	if channelID == "" {
		return s.store.SetPostChannel(ctx, serverID, nil)
	}
	if !s.isTextOf(ctx, channelID, serverID) {
		return ErrInvalidPostChannel
	}
	return s.store.SetPostChannel(ctx, serverID, &channelID)
}
