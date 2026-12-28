package ticket

import (
	"context"
	"errors"
	"log"
	"slices"
	"sync"
	"time"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/ratelimit"
)

type store interface {
	// Name: o canal do ticket que a pessoa tem aberto ("" = nenhum).
	Name(ctx context.Context, botID, serverID, openerID string) (string, error)
	Count(ctx context.Context, botID, serverID string) (int, error)
	// Add devolve errTaken se a pessoa já tem um.
	Add(ctx context.Context, channelID string, r Request) error
	// ServerOf: o servidor do ticket deste bot ("" = o canal não é um).
	ServerOf(ctx context.Context, botID, channelID string) (string, error)
}

type permissions interface {
	Snapshot(ctx context.Context, serverID string) (*permission.Snapshot, error)
	ParentChannel(ctx context.Context, channelID string) string
}

// channels cria e apaga canais, e avisa os apps (channel.Service).
type channels interface {
	Create(ctx context.Context, ch *channel.Channel, overwrites ...permission.Overwrite) error
	Delete(ctx context.Context, id string) error
	FindByID(ctx context.Context, id string) (*channel.Channel, error)
}

type recorder interface {
	Record(ctx context.Context, e audit.Event)
}

type Service struct {
	store    store
	perms    permissions
	channels channels
	audit    recorder
	// opening: pedidos em andamento, para o clique dobrado não criar dois canais.
	opening sync.Map
	opened  *ratelimit.Limiter
}

func NewService(st store, perms permissions, chs channels, rec recorder) *Service {
	return &Service{store: st, perms: perms, channels: chs, audit: rec, opened: ratelimit.New(perHour, time.Hour, 20_000)}
}

// Open cria o canal do ticket: só a pessoa, a equipe e o bot entram.
func (s *Service) Open(ctx context.Context, r Request) (Opened, error) {
	key := r.BotID + "|" + r.ServerID + "|" + r.OpenerID
	if _, busy := s.opening.LoadOrStore(key, true); busy {
		return Opened{}, ErrBusy
	}
	defer s.opening.Delete(key)

	snap, err := s.perms.Snapshot(ctx, r.ServerID)
	if err != nil {
		return Opened{}, err
	}
	if !permission.Has(snap.Server(r.BotID), needed) {
		return Opened{}, ErrMissingPermissions
	}
	if err := s.room(ctx, r); err != nil {
		return Opened{}, err
	}
	if _, ok := s.opened.Allow(key); !ok {
		return Opened{}, ErrTooFast
	}
	team := teamOf(snap, r.RoleIDs)
	ch := &channel.Channel{
		ServerID: r.ServerID, Name: namePrefix + r.Username, Type: channel.TypeText, CreatedBy: r.BotID,
		CategoryID: s.category(ctx, snap, r.FromChannelID, team),
	}
	if err := s.channels.Create(ctx, ch, overwrites(snap, r, team)...); err != nil {
		return Opened{}, err
	}
	if err := s.keep(ctx, ch, r); err != nil {
		return Opened{}, err
	}
	s.record(ctx, audit.ChannelCreate, r.BotID, ch, []audit.Change{{Field: "name", After: ch.Name}, {Field: "type", After: ch.Type}, {Field: "private", After: true}})
	return Opened{ChannelID: ch.ID, Name: ch.Name, Team: team}, nil
}

// room: a pessoa ainda não tem um ticket e o servidor não está cheio deles.
func (s *Service) room(ctx context.Context, r Request) error {
	name, err := s.store.Name(ctx, r.BotID, r.ServerID, r.OpenerID)
	if err != nil {
		return err
	}
	if name != "" {
		return &AlreadyOpenError{Channel: name}
	}
	open, err := s.store.Count(ctx, r.BotID, r.ServerID)
	if err == nil && open >= MaxOpen {
		return ErrTooMany
	}
	return err
}

// keep anota o ticket. Sem a anotação ele não teria como ser fechado: o canal sai.
func (s *Service) keep(ctx context.Context, ch *channel.Channel, r Request) error {
	err := s.store.Add(ctx, ch.ID, r)
	if err == nil {
		return nil
	}
	if undo := s.channels.Delete(context.WithoutCancel(ctx), ch.ID); undo != nil {
		log.Printf("[ticket] desfazer o canal %s: %v", ch.ID, undo)
	}
	if errors.Is(err, errTaken) {
		return ErrBusy
	}
	return err
}

// category: a do canal de onde veio o pedido (nil = solto no topo da lista). Categoria que
// alguém da equipe não vê fica de fora: ela barraria até quem tem acesso ao canal.
func (s *Service) category(ctx context.Context, snap *permission.Snapshot, from string, team []permission.Role) *string {
	id := snap.Channels[s.perms.ParentChannel(ctx, from)].CategoryID
	if id == "" || slices.ContainsFunc(team, func(r permission.Role) bool { return !snap.RoleViewsCategory(id, r) }) {
		return nil
	}
	return &id
}

// serverOf: o servidor do ticket. ErrNotTicket se o canal não é um deste bot.
func (s *Service) serverOf(ctx context.Context, botID, channelID string) (string, error) {
	if channelID == "" { // no privado
		return "", ErrNotTicket
	}
	serverID, err := s.store.ServerOf(ctx, botID, channelID)
	if err == nil && serverID == "" {
		err = ErrNotTicket
	}
	return serverID, err
}

// Check: o canal é um ticket deste bot, e ele pode apagá-lo.
func (s *Service) Check(ctx context.Context, botID, channelID string) error {
	serverID, err := s.serverOf(ctx, botID, channelID)
	if err != nil {
		return err
	}
	snap, err := s.perms.Snapshot(ctx, serverID)
	if err != nil {
		return err
	}
	if !permission.Has(snap.Listed(channelID, botID), permission.ManageChannels) {
		return ErrMissingPermissions
	}
	return nil
}

// Close apaga o canal do ticket com as mensagens dele.
func (s *Service) Close(ctx context.Context, botID, channelID string) error {
	if err := s.Check(ctx, botID, channelID); err != nil {
		return err
	}
	return s.remove(ctx, botID, channelID)
}

// Undo desfaz o ticket que ficou sem a primeira mensagem. Não pede o que Close pede: o bot
// pode ter perdido o acesso no meio, e com o canal de pé a pessoa não abriria outro.
func (s *Service) Undo(ctx context.Context, botID, channelID string) error {
	if _, err := s.serverOf(ctx, botID, channelID); err != nil {
		return err
	}
	return s.remove(ctx, botID, channelID)
}

func (s *Service) remove(ctx context.Context, botID, channelID string) error {
	ch, err := s.channels.FindByID(ctx, channelID)
	if err != nil {
		return err
	}
	if err := s.channels.Delete(ctx, channelID); err != nil {
		return err
	}
	s.record(ctx, audit.ChannelDelete, botID, ch, nil)
	return nil
}

func (s *Service) record(ctx context.Context, action audit.Action, botID string, ch *channel.Channel, changes []audit.Change) {
	s.audit.Record(ctx, audit.Event{
		ServerID: ch.ServerID, ActorID: botID, Action: action,
		TargetType: audit.TargetChannel, TargetID: ch.ID, TargetName: ch.Name, Changes: changes,
	})
}
