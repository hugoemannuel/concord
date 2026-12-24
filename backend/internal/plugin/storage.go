package plugin

import (
	"context"
	"encoding/json"
	"errors"
	"regexp"

	"gin-quickstart/backend/internal/platform/wsevent"
)

// Limites do armazenamento. O de servidor vale para o que é do servidor inteiro;
// cada pessoa tem a parte dela, para uma só não ocupar a dos outros.
const (
	MaxValueBytes  = 64 << 10
	MaxServerBytes = 1 << 20
	MaxMemberBytes = 128 << 10
	// MaxOwnerBytes soma todos os plugins em todos os servidores de um dono. Um
	// teto por plugin deixaria uma pessoa só travar o plugin para todo mundo.
	MaxOwnerBytes = 50 << 20
	MaxKeys       = 500
)

var (
	ErrInvalidKey      = errors.New("a chave deve ter de 1 a 64 letras sem acento, números, ponto, hífen, dois-pontos ou sublinhado")
	ErrInvalidValue    = errors.New("o valor deve ser um JSON válido")
	ErrValueTooLarge   = errors.New("o valor passa de 64 KB")
	ErrStorageFull     = errors.New("o plugin chegou ao limite do que pode guardar")
	ErrStorageConflict = errors.New("o valor mudou desde a última leitura")
	ErrStorageDenied   = errors.New("o plugin não pode guardar dados aqui")
)

var keyPattern = regexp.MustCompile(`^[A-Za-z0-9._:-]{1,64}$`)

// Slot é onde um valor fica: do servidor inteiro ou só de uma pessoa.
type Slot struct {
	PluginID string
	ServerID string
	// UserID é quem pede; Personal diz se o valor é só dela.
	UserID   string
	Personal bool
	Key      string
}

// Entry é um valor guardado. Sem valor, Value é null e Version é 0.
type Entry struct {
	Value   json.RawMessage `json:"value"`
	Version int64           `json:"version"`
}

// Write é uma gravação. IfVersion recusa se o valor mudou desde aquela leitura
// (0 = só se ainda não existe); nulo grava por cima.
type Write struct {
	Value     json.RawMessage `json:"value"`
	IfVersion *int64          `json:"if_version"`
}

type storageStore interface {
	StorageAllowed(ctx context.Context, serverID, userID, pluginID string) (bool, error)
	ReadEntry(ctx context.Context, s Slot) (Entry, error)
	WriteEntry(ctx context.Context, s Slot, w Write) (int64, error)
	DeleteEntry(ctx context.Context, s Slot) error
}

// Storage guarda dados pequenos dos plugins, por servidor e por pessoa.
type Storage struct {
	store storageStore
	perms PermissionChecker
	pub   Publisher
}

func NewStorage(store storageStore, perms PermissionChecker, pub Publisher) *Storage {
	return &Storage{store: store, perms: perms, pub: pub}
}

func (s *Storage) Read(ctx context.Context, slot Slot) (Entry, error) {
	if err := s.check(ctx, slot); err != nil {
		return Entry{}, err
	}
	return s.store.ReadEntry(ctx, slot)
}

// Write grava e devolve a versão nova do valor.
func (s *Storage) Write(ctx context.Context, slot Slot, w Write) (int64, error) {
	if err := checkValue(w.Value); err != nil {
		return 0, err
	}
	if err := s.check(ctx, slot); err != nil {
		return 0, err
	}
	version, err := s.store.WriteEntry(ctx, slot, w)
	if err != nil {
		return 0, err
	}
	s.announce(slot, version)
	return version, nil
}

func (s *Storage) Delete(ctx context.Context, slot Slot) error {
	if err := s.check(ctx, slot); err != nil {
		return err
	}
	if err := s.store.DeleteEntry(ctx, slot); err != nil {
		return err
	}
	s.announce(slot, 0)
	return nil
}

func checkValue(v json.RawMessage) error {
	if len(v) > MaxValueBytes {
		return ErrValueTooLarge
	}
	if !json.Valid(v) {
		return ErrInvalidValue
	}
	return nil
}

// check: chave válida, a pessoa no servidor e o plugin com a permissão aceita.
func (s *Storage) check(ctx context.Context, slot Slot) error {
	if err := checkIDs(slot.ServerID, slot.PluginID); err != nil {
		return err
	}
	if !keyPattern.MatchString(slot.Key) {
		return ErrInvalidKey
	}
	if _, err := s.perms.ServerPerms(ctx, slot.ServerID, slot.UserID); err != nil {
		return err
	}
	ok, err := s.store.StorageAllowed(ctx, slot.ServerID, slot.UserID, slot.PluginID)
	if err != nil {
		return err
	}
	if !ok {
		return ErrStorageDenied
	}
	return nil
}

// announce conta a chave que mudou: ao servidor, se for dele; senão, só aos apps
// da própria pessoa. O valor não vai junto: quem pode, lê.
func (s *Storage) announce(slot Slot, version int64) {
	room, scope := "server:"+slot.ServerID, "server"
	if slot.Personal {
		room, scope = "user:"+slot.UserID, "me"
	}
	s.pub.BroadcastToRoom(room, wsevent.Marshal(EventStorage, map[string]any{
		"server_id": slot.ServerID, "plugin_id": slot.PluginID, "key": slot.Key, "scope": scope, "version": version,
	}))
}
