package permission

import (
	"context"
	"errors"
	"time"

	"gin-quickstart/backend/internal/agegate"

	"github.com/jackc/pgx/v5"
)

// Canal 18+ (ADR 0111). Quem não confirmou ter 18 anos não tem permissão
// nenhuma num canal 18+ (Snapshot.Channel dá 0), nem o dono: histórico, anexos,
// WebSocket, busca, push e voz já conferem as permissões do canal, então todos
// fecham juntos, e um caminho novo nasce fechado. O canal continua na lista:
// quem desenha a lista ou administra o canal usa CanList e Listed.

// ErrAgeRestricted: a pessoa vê o canal na lista, mas ele é 18+ e ela não
// confirmou. O texto é para o app antigo, que não conhece o aviso.
var ErrAgeRestricted = errors.New("Este canal é para maiores de 18 anos. Abra o canal para confirmar sua idade (se o aviso não aparecer, atualize o app).")

// AgeBlocked: o canal é 18+ e userID não pode entrar nele agora.
func (s *Snapshot) AgeBlocked(channelID, userID string) bool {
	if !s.IsAgeRestricted(channelID) {
		return false
	}
	from, confirmed := s.Adults[userID]
	return !confirmed || from.After(time.Now())
}

// AgeError: ErrAgeRestricted se a pessoa vê o canal na lista e só falta confirmar
// a idade. De canal que ela não vê, nil: a recusa comum não conta que ele existe.
func (s *Snapshot) AgeError(channelID, userID string) error {
	if s.AgeBlocked(channelID, userID) && s.CanList(channelID, userID) {
		return ErrAgeRestricted
	}
	return nil
}

// IsAgeRestricted: o canal é 18+. O tópico (e o post de fórum) é o que o pai é.
func (s *Snapshot) IsAgeRestricted(channelID string) bool {
	return s.Channels[s.Room(channelID)].AgeRestricted
}

// Room: o canal que manda nas regras: o pai, se for um tópico conhecido.
func (s *Snapshot) Room(channelID string) string {
	if ref, ok := s.Topic(channelID); ok {
		return ref.ParentID
	}
	return channelID
}

// CanList: o canal aparece na lista do membro. Não quer dizer que ele leia o
// que está dentro (isso é CanView).
func (s *Snapshot) CanList(channelID, userID string) bool {
	return s.Listed(s.Room(channelID), userID)&ViewChannel != 0
}

// WithAgeRestricted marca o canal como 18+ no snapshot montado à mão.
func (s *Snapshot) WithAgeRestricted(channelID string) *Snapshot {
	info := s.Channels[channelID]
	info.AgeRestricted = true
	s.Channels[channelID] = info
	return s
}

// WithAdult: userID confirmou, valendo a partir de from (testes e fakes).
func (s *Snapshot) WithAdult(userID string, from time.Time) *Snapshot {
	if s.Adults == nil {
		s.Adults = map[string]time.Time{}
	}
	s.Adults[userID] = from
	return s
}

// ChannelAgeRestricted: o canal é 18+ (do cache de permissões).
func (s *Service) ChannelAgeRestricted(ctx context.Context, channelID string) (bool, error) {
	snap, err := s.ChannelSnapshot(ctx, channelID)
	if err != nil {
		return false, err
	}
	return snap.IsAgeRestricted(channelID), nil
}

// loadAdults lê quem confirmou ter 18 anos. Só nos servidores com canal 18+: os
// outros não pagam a consulta.
func (r *Repository) loadAdults(ctx context.Context, snap *Snapshot) error {
	if !snap.hasAgeRestricted() {
		return nil
	}
	// O erro da consulta sai pelo ForEachRow.
	rows, _ := r.db.Query(ctx, `
		SELECT g.user_id, u.birthday_day, u.birthday_month, u.birthday_year, g.confirmed_at, g.hold_until
		FROM user_age_gate g
		JOIN server_members sm ON sm.user_id = g.user_id AND sm.server_id = $1
		JOIN users u ON u.id = g.user_id
		WHERE g.confirmed_at IS NOT NULL`, snap.ServerID)
	var userID string
	var rec agegate.Record
	_, err := pgx.ForEachRow(rows, []any{&userID, &rec.BirthDay, &rec.BirthMonth, &rec.BirthYear, &rec.ConfirmedAt, &rec.HoldUntil}, func() error {
		if from, ok := rec.AllowedFrom(); ok {
			snap.WithAdult(userID, from)
		}
		return nil
	})
	return err
}

func (s *Snapshot) hasAgeRestricted() bool {
	for _, ch := range s.Channels {
		if ch.AgeRestricted {
			return true
		}
	}
	return false
}
