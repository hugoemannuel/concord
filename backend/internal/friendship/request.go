package friendship

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/user"

	"github.com/jackc/pgx/v5/pgconn"
)

// Mandar um pedido de amizade.

// SendRequest manda pedido pelo username (sem diferenciar maiúsculas). Se a
// outra pessoa já tinha mandado pedido, aceita na hora e devolve
// RequestAccepted.
func (s *Service) SendRequest(ctx context.Context, requesterID string, addresseeUsername string) (string, error) {
	addressee, err := s.requestTarget(ctx, requesterID, addresseeUsername)
	if err != nil {
		return "", err
	}
	if existing, _ := s.repository.Find(ctx, requesterID, addressee.ID); existing != nil {
		return s.answerExisting(ctx, requesterID, addressee, existing)
	}
	if err := s.checkRequestPolicy(ctx, requesterID, addressee); err != nil {
		return "", err
	}
	if err := s.repository.Create(ctx, requesterID, addressee.ID); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return "", ErrFriendshipExists
		}
		return "", err
	}
	s.publishRequest(ctx, requesterID, addressee.ID)
	return RequestSent, nil
}

// requestTarget: a quem o pedido vai. Bot não tem amizade; bloqueio de um dos
// lados recusa.
func (s *Service) requestTarget(ctx context.Context, requesterID, username string) (*user.User, error) {
	if requesterID == "" {
		return nil, errors.New("requester_id is required")
	}
	if username == "" {
		return nil, errors.New("username is required")
	}
	addressee, err := s.userService.FindByUsernameFold(ctx, username)
	if err != nil {
		return nil, ErrUserNotFound
	}
	if addressee.IsBot || bot.IsBot(addressee.ID) {
		return nil, ErrBotFriend
	}
	if requesterID == addressee.ID {
		return nil, ErrCannotAddSelf
	}
	return addressee, s.checkRequestBlocks(ctx, requesterID, addressee.ID)
}

func (s *Service) checkRequestBlocks(ctx context.Context, requesterID, addresseeID string) error {
	iBlock, theyBlock, err := s.repository.Blocks(ctx, requesterID, addresseeID)
	switch {
	case err != nil:
		return err
	case iBlock:
		return ErrYouBlocked
	case theyBlock:
		return ErrRequestNotAllowed
	}
	return nil
}

// answerExisting: já são amigos, já há um pedido meu, ou o pedido é cruzado (a
// outra pessoa já tinha pedido) e vale como aceite.
func (s *Service) answerExisting(ctx context.Context, requesterID string, addressee *user.User, existing *Friendship) (string, error) {
	if existing.Status == "accepted" {
		return "", ErrAlreadyFriends
	}
	if existing.RequesterID == requesterID {
		return "", ErrFriendshipExists
	}
	if err := s.AcceptRequest(ctx, requesterID, addressee.Username); err != nil {
		return "", err
	}
	return RequestAccepted, nil
}

func (s *Service) publishRequest(ctx context.Context, requesterID, addresseeID string) {
	if s.publisher == nil {
		return
	}
	if requester, err := s.userService.FindByID(ctx, requesterID); err == nil {
		s.publisher.PublishFriendRequest(addresseeID, requester)
	}
}

// checkRequestPolicy aplica "quem pode me mandar pedido de amizade" de quem
// recebe.
func (s *Service) checkRequestPolicy(ctx context.Context, requesterID string, addressee *user.User) error {
	switch addressee.FriendRequestPolicy {
	case "", user.FriendPolicyEveryone:
		return nil
	case user.FriendPolicyNobody:
		return ErrRequestNotAllowed
	}

	mutual, err := s.repository.MutualFriends(ctx, requesterID, addressee.ID)
	if err != nil {
		return err
	}
	if len(mutual) > 0 {
		return nil
	}

	if addressee.FriendRequestPolicy == user.FriendPolicyMutualServers && s.servers != nil {
		shares, err := s.servers.SharesServer(ctx, requesterID, addressee.ID)
		if err != nil {
			return err
		}
		if shares {
			return nil
		}
	}
	return ErrRequestNotAllowed
}
