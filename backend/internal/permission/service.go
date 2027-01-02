package permission

import (
	"context"
	"errors"
	"time"
)

// store é o que o Service usa do Repository (nos testes, um fake em memória).
type store interface {
	LoadSnapshot(ctx context.Context, serverID string) (*Snapshot, error)
	ChannelRef(ctx context.Context, channelID string) (ChannelRef, error)
}

type Service struct {
	store  store
	cache  *snapshotCache
	topics *topicIndex
	// onRulesRefused: alguém foi barrado por não ter aceitado as regras (rules_gate.go).
	onRulesRefused func(serverID, userID string)
	// onInvalidate: quem mais guarda dados do servidor (invalidate_hook.go).
	onInvalidate []func(serverID string)
}

// loadTimeout limita a leitura compartilhada: ela não segue o contexto de
// quem a começou (cancelar um pedido não derruba os outros que esperam).
const loadTimeout = 10 * time.Second

func PermissionService(repository *Repository) *Service {
	return NewService(repository)
}

// NewService aceita qualquer store (o fake dos testes de outros pacotes usa
// StaticStore).
func NewService(s store) *Service {
	return &Service{store: s, cache: newSnapshotCache(), topics: &topicIndex{}}
}

// Snapshot: as permissões do servidor, do cache (só leitura: é compartilhado).
func (s *Service) Snapshot(ctx context.Context, serverID string) (*Snapshot, error) {
	snap, load, leader := s.cache.begin(serverID)
	if snap != nil {
		return snap, nil
	}
	if leader {
		return s.lead(ctx, serverID, load)
	}
	select {
	case <-load.done:
		return load.snap, load.err
	case <-ctx.Done():
		return nil, ctx.Err()
	}
}

// errLoadAborted: a leitura compartilhada entrou em pânico (quem esperava
// recebe este erro em vez de ficar preso).
var errLoadAborted = errors.New("permission: leitura do snapshot interrompida")

// lead faz a leitura compartilhada; o defer libera quem espera mesmo se o
// store entrar em pânico (o pânico segue para quem chamou).
func (s *Service) lead(ctx context.Context, serverID string, load *snapshotLoad) (snap *Snapshot, err error) {
	finished := false
	defer func() {
		if !finished {
			s.cache.finish(serverID, load, nil, errLoadAborted)
		}
	}()
	loadCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), loadTimeout)
	defer cancel()
	snap, err = s.store.LoadSnapshot(loadCtx, serverID)
	if snap != nil {
		snap.adoptTopics(s.topics)
	}
	finished = true
	s.cache.finish(serverID, load, snap, err)
	return snap, err
}

// ChannelSnapshot: o snapshot do servidor do canal.
func (s *Service) ChannelSnapshot(ctx context.Context, channelID string) (*Snapshot, error) {
	ref, err := s.channelRef(ctx, channelID)
	if err != nil {
		return nil, err
	}
	return s.Snapshot(ctx, ref.ServerID)
}

// InvalidateServer: cargos, membros, canais ou sobrescritas do servidor
// mudaram (chamar depois do commit). A próxima checagem lê do banco.
func (s *Service) InvalidateServer(serverID string) {
	s.cache.invalidate(serverID)
	for _, forget := range s.onInvalidate {
		forget(serverID)
	}
}

// InvalidateChannel: as sobrescritas do canal mudaram ou ele foi apagado.
func (s *Service) InvalidateChannel(channelID string) {
	s.cache.invalidateChannel(channelID)
}

func (s *Service) ServerPerms(ctx context.Context, serverID, userID string) (int64, error) {
	snap, err := s.Snapshot(ctx, serverID)
	if err != nil {
		return 0, err
	}
	if snap.Suspended {
		return 0, ErrServerSuspended
	}
	if !snap.IsMember(userID) {
		return 0, ErrNotMember
	}
	return snap.Server(userID), nil
}

// ChannelPerms: as permissões do membro no canal. ErrAgeRestricted: o canal é
// 18+ e falta confirmar a idade.
func (s *Service) ChannelPerms(ctx context.Context, channelID, userID string) (int64, error) {
	snap, err := s.ChannelSnapshot(ctx, channelID)
	if err != nil {
		return 0, err
	}
	if snap.Suspended {
		return 0, ErrServerSuspended
	}
	if !snap.IsMember(userID) {
		return 0, ErrNotMember
	}
	if err := snap.AgeError(channelID, userID); err != nil {
		return 0, err
	}
	return snap.Channel(channelID, userID), nil
}

// Require: o membro tem todos os bits de want no servidor.
func (s *Service) Require(ctx context.Context, serverID, userID string, want int64) error {
	snap, err := s.Snapshot(ctx, serverID)
	if err != nil {
		return err
	}
	return snap.require(userID, snap.Server(userID), want)
}

// RequireChannel: o membro tem todos os bits de want no canal.
func (s *Service) RequireChannel(ctx context.Context, channelID, userID string, want int64) error {
	snap, err := s.ChannelSnapshot(ctx, channelID)
	if err != nil {
		return err
	}
	if snap.Suspended {
		return ErrServerSuspended
	}
	if err := snap.AgeError(channelID, userID); err != nil {
		return err
	}
	return snap.require(userID, snap.Channel(channelID, userID), want)
}

// StaticStore é um store em memória com snapshots prontos, para testes de
// outros pacotes montarem permissões sem banco.
type StaticStore struct {
	Snapshots map[string]*Snapshot
}

func (f *StaticStore) LoadSnapshot(_ context.Context, serverID string) (*Snapshot, error) {
	snap, ok := f.Snapshots[serverID]
	if !ok {
		return nil, ErrNotMember
	}
	return snap, nil
}

func (f *StaticStore) ChannelRef(_ context.Context, channelID string) (ChannelRef, error) {
	for id, snap := range f.Snapshots {
		if _, ok := snap.Channels[channelID]; ok {
			return ChannelRef{ServerID: id}, nil
		}
		if ref, ok := snap.Topic(channelID); ok {
			return ref, nil
		}
	}
	return ChannelRef{}, ErrChannelNotFound
}
