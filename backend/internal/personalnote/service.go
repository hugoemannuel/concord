package personalnote

import (
	"context"
	"fmt"
	"strings"
	"unicode"
	"unicode/utf8"

	"gin-quickstart/backend/internal/platform/wsevent"
	"gin-quickstart/backend/internal/user"
)

type store interface {
	Nicknames(ctx context.Context, ownerID string) ([]Nickname, error)
	Note(ctx context.Context, ownerID, targetID string) (string, error)
	// SetNickname e SetNote: texto vazio tira.
	SetNickname(ctx context.Context, ownerID, targetID, nickname string) error
	SetNote(ctx context.Context, ownerID, targetID, note string) error
}

type friendLookup interface {
	AreFriends(ctx context.Context, a, b string) (bool, error)
}

// ownSessions entrega um evento a todos os aparelhos de uma pessoa (o Hub).
type ownSessions interface {
	SendToUser(userID string, event []byte)
}

type Service struct {
	store    store
	friends  friendLookup
	sessions ownSessions
}

func NewService(store store, friends friendLookup, sessions ownSessions) *Service {
	return &Service{store: store, friends: friends, sessions: sessions}
}

// Nicknames: os apelidos que o dono deu a quem é amigo dele agora.
func (s *Service) Nicknames(ctx context.Context, ownerID string) ([]Nickname, error) {
	return s.store.Nicknames(ctx, ownerID)
}

func (s *Service) Note(ctx context.Context, ownerID, targetID string) (string, error) {
	return s.store.Note(ctx, ownerID, targetID)
}

// SetNickname grava o apelido de um amigo e devolve como ficou; vazio tira
// (vale também para quem já não é amigo).
func (s *Service) SetNickname(ctx context.Context, ownerID, targetID, raw string) (string, error) {
	if ownerID == targetID {
		return "", ErrSelf
	}
	nickname, err := s.checkNickname(ctx, ownerID, targetID, raw)
	if err != nil {
		return "", err
	}
	if err := s.store.SetNickname(ctx, ownerID, targetID, nickname); err != nil {
		return "", err
	}
	s.sessions.SendToUser(ownerID, wsevent.Marshal("personal:nickname", Nickname{UserID: targetID, Nickname: nickname}))
	return nickname, nil
}

func (s *Service) checkNickname(ctx context.Context, ownerID, targetID, raw string) (string, error) {
	if strings.TrimSpace(raw) == "" {
		return "", nil
	}
	nickname, err := user.NormalizeName(raw, MaxNickname)
	if err != nil {
		return "", fmt.Errorf("%w: %w", ErrInvalidNickname, err)
	}
	friends, err := s.friends.AreFriends(ctx, ownerID, targetID)
	if err != nil {
		return "", fmt.Errorf("conferir amizade: %w", err)
	}
	if !friends {
		return "", ErrNotFriends
	}
	return nickname, nil
}

// SetNote grava a nota sobre qualquer pessoa e devolve como ficou; vazia tira.
func (s *Service) SetNote(ctx context.Context, ownerID, targetID, raw string) (string, error) {
	if ownerID == targetID {
		return "", ErrSelf
	}
	note, err := normalizeNote(raw)
	if err != nil {
		return "", err
	}
	if err := s.store.SetNote(ctx, ownerID, targetID, note); err != nil {
		return "", err
	}
	s.sessions.SendToUser(ownerID, wsevent.Marshal("personal:note", map[string]string{"user_id": targetID, "note": note}))
	return note, nil
}

// normalizeNote tira os espaços das pontas e confere tamanho e caracteres: só
// quebra de linha e tabulação passam entre os de controle (o Postgres recusa NUL).
func normalizeNote(raw string) (string, error) {
	note := strings.TrimSpace(strings.ReplaceAll(raw, "\r\n", "\n"))
	if utf8.RuneCountInString(note) > MaxNote {
		return "", ErrInvalidNote
	}
	if strings.ContainsFunc(note, func(r rune) bool { return unicode.IsControl(r) && r != '\n' && r != '\t' }) {
		return "", ErrInvalidNote
	}
	return note, nil
}
