package salinhasemjogo

import (
	"context"
	"errors"
	"time"

	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/guest"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/wsevent"

	"github.com/google/uuid"
)

type store interface {
	Create(ctx context.Context, m *Match, filled int) error
	Get(ctx context.Context, id string) (*Match, []Seat, error)
	ListOpen(ctx context.Context, viewerID string, kind Kind, now time.Time) ([]Match, error)
	ListServer(ctx context.Context, serverID string, now time.Time) ([]Match, error)
	ListMine(ctx context.Context, userID string, now time.Time) ([]Match, error)
	Claim(ctx context.Context, matchID string, side Side, userID string) (int, error)
	SetPass(ctx context.Context, matchID, userID, passID string) error
	Release(ctx context.Context, matchID, userID string) (*Seat, error)
	SetChallenger(ctx context.Context, matchID, serverID string) (bool, error)
	ClearChallenger(ctx context.Context, matchID string) ([]Seat, error)
	Cancel(ctx context.Context, matchID string) ([]Seat, error)
	CountOpenBy(ctx context.Context, userID string, now time.Time) (int, error)
	EndDue(ctx context.Context, now time.Time) (int64, error)
	OptIn(ctx context.Context, serverID string) (bool, error)
	SetOptIn(ctx context.Context, serverID string, on bool) error
	OpenOfServer(ctx context.Context, serverID string) ([]string, error)
	Views(ctx context.Context, matches []Match) ([]MatchView, error)
	ServerName(ctx context.Context, serverID string) (string, error)
	UserName(ctx context.Context, userID string) (string, error)
	PostTargets(ctx context.Context, exceptServerID string) ([]PostTarget, error)
	PostChannel(ctx context.Context, serverID string) (*string, error)
	SetPostChannel(ctx context.Context, serverID string, channelID *string) error
	DueReminders(ctx context.Context, now time.Time, lead time.Duration) ([]string, error)
}

// Membership: quem é membro ou está banido (server.Repository).
type Membership interface {
	IsMember(ctx context.Context, serverID, userID string) (bool, error)
	IsBanned(ctx context.Context, serverID, userID string) (bool, error)
}

// Perms confere os bits no servidor e no canal (permission.Service).
type Perms interface {
	Require(ctx context.Context, serverID, userID string, want int64) error
	RequireChannel(ctx context.Context, channelID, userID string, want int64) error
}

// Channels acha o canal da partida e os canais do servidor (channel.Service).
type Channels interface {
	FindByID(ctx context.Context, id string) (*channel.Channel, error)
	ListByServerID(ctx context.Context, serverID string) ([]channel.Channel, error)
}

// Access dá e tira o acesso de visitante à call (guest.Service, ADR 0106).
type Access interface {
	IssuePass(ctx context.Context, in guest.IssueInput) (string, error)
	EndPassByID(ctx context.Context, passID, reason string)
}

// Notifier: o Salinha Bot escrevendo na DM de alguém.
type Notifier interface {
	Notify(ctx context.Context, userID, text string) error
}

// Publisher avisa os apps em tempo real (websocket.Hub): todos, ou uma sala
// ("user:<id>" para o aviso na tela de uma pessoa).
type Publisher interface {
	BroadcastAll(event []byte)
	BroadcastToRoom(room string, event []byte)
}

// Deps: o que o Service usa de outros domínios.
type Deps struct {
	Members  Membership
	Perms    Perms
	Channels Channels
	Access   Access
	Notify   Notifier
	Pub      Publisher
	// Post: o Salinha Bot nos canais dos servidores (nil = sem posts).
	Post Poster
}

type Service struct {
	store store
	deps  Deps
	now   func() time.Time
}

func NewService(st store, deps Deps) *Service {
	return &Service{store: st, deps: deps, now: time.Now}
}

// Publish cria a partida. Quem publica precisa ser membro com acesso ao canal de
// voz e ter menos de 3 partidas abertas; a rede exige participação do servidor.
func (s *Service) Publish(ctx context.Context, userID string, in PublishInput) (*MatchView, error) {
	in = normalize(in)
	if err := validate(in, s.now()); err != nil {
		return nil, err
	}
	if err := s.canPublish(ctx, userID, in); err != nil {
		return nil, err
	}
	m := &Match{ID: uuid.NewString(), Kind: in.Kind, Audience: in.Audience, ServerID: in.ServerID, ChannelID: in.ChannelID, CreatedBy: userID,
		Game: in.Game, Note: in.Note, StartsAt: in.StartsAt, TeamSize: in.TeamSize, Status: statusOpen, Origin: in.Origin}
	if err := s.store.Create(ctx, m, in.Filled); err != nil {
		return nil, err
	}
	s.announce(ctx, *m, in.PostChannelID)
	s.changed(m.ID)
	return s.view(ctx, *m)
}

func (s *Service) canPublish(ctx context.Context, userID string, in PublishInput) error {
	if in.Audience == AudienceNetwork {
		if err := s.participating(ctx, in.ServerID); err != nil {
			return err
		}
	}
	ch, err := s.deps.Channels.FindByID(ctx, in.ChannelID)
	if err != nil || ch.ServerID != in.ServerID || ch.Type != channel.TypeVoice {
		return ErrInvalidChannel
	}
	if ch.AgeRestricted {
		return ErrAgeRestricted
	}
	if err := s.deps.Perms.RequireChannel(ctx, in.ChannelID, userID, permission.ViewChannel|permission.Connect); err != nil {
		return mapPermErr(err)
	}
	if err := s.checkPostChannel(ctx, userID, in); err != nil {
		return err
	}
	n, err := s.store.CountOpenBy(ctx, userID, s.now())
	if err != nil {
		return err
	}
	if n >= MaxOpenByUser {
		return ErrTooManyOpen
	}
	return nil
}

// participating: o servidor existe e está com a opção ligada.
func (s *Service) participating(ctx context.Context, serverID string) error {
	on, err := s.store.OptIn(ctx, serverID)
	if errors.Is(err, ErrNotFound) || err == nil && !on {
		return ErrNotParticipating
	}
	return err
}

func mapPermErr(err error) error {
	switch {
	case errors.Is(err, permission.ErrNotMember):
		return ErrNotMember
	case errors.Is(err, permission.ErrMissingPermission):
		return ErrForbidden
	case errors.Is(err, permission.ErrAgeRestricted):
		return ErrAgeRestricted
	}
	return err
}

// List: "mine" são as partidas em que a pessoa tem lugar; "vagas" e "duelo",
// as abertas e futuras de servidores participantes.
func (s *Service) List(ctx context.Context, userID, kind string) ([]MatchView, error) {
	var matches []Match
	var err error
	switch kind {
	case "mine":
		matches, err = s.store.ListMine(ctx, userID, s.now())
	case string(KindVagas), string(KindDuelo):
		matches, err = s.store.ListOpen(ctx, userID, Kind(kind), s.now())
	default:
		return nil, ErrInvalidKind
	}
	if err != nil {
		return nil, err
	}
	return s.store.Views(ctx, matches)
}

// ListServer: as vagas internas do servidor, só para membros não banidos.
func (s *Service) ListServer(ctx context.Context, userID, serverID string) ([]MatchView, error) {
	member, err := s.deps.Members.IsMember(ctx, serverID, userID)
	if err != nil {
		return nil, err
	}
	if !member {
		return nil, ErrNotMember
	}
	banned, err := s.deps.Members.IsBanned(ctx, serverID, userID)
	if err != nil {
		return nil, err
	}
	if banned {
		return nil, ErrNotMember
	}
	matches, err := s.store.ListServer(ctx, serverID, s.now())
	if err != nil {
		return nil, err
	}
	return s.store.Views(ctx, matches)
}

// Get: a partida, se quem pede tem acesso ao servidor que a publicou.
func (s *Service) Get(ctx context.Context, userID, id string) (*MatchView, error) {
	m, _, err := s.store.Get(ctx, id)
	if err != nil {
		return nil, err
	}
	if m.Audience == AudienceServer {
		member, err := s.deps.Members.IsMember(ctx, m.ServerID, userID)
		if err != nil {
			return nil, err
		}
		if !member {
			return nil, ErrNotFound
		}
	}
	if banned, err := s.deps.Members.IsBanned(ctx, m.ServerID, userID); err != nil || banned {
		return nil, ErrNotFound
	}
	return s.view(ctx, *m)
}

// Cancel: quem publicou ou quem tem Gerenciar servidor no servidor da partida.
// Quem tinha lugar perde o acesso e recebe a DM.
func (s *Service) Cancel(ctx context.Context, userID, id string) error {
	m, _, err := s.store.Get(ctx, id)
	if err != nil {
		return err
	}
	if m.CreatedBy != userID {
		if err := s.deps.Perms.Require(ctx, m.ServerID, userID, permission.ManageServer); err != nil {
			return ErrForbidden
		}
	}
	return s.cancel(ctx, m, userID)
}

func (s *Service) cancel(ctx context.Context, m *Match, actorID string) error {
	taken, err := s.store.Cancel(ctx, m.ID)
	if err != nil {
		return err
	}
	text := cancelledText(*m, s.serverName(ctx, m.ServerID))
	for _, seat := range taken {
		s.endAccess(ctx, seat)
		if seat.UserID != nil && *seat.UserID != actorID {
			s.dm(ctx, *seat.UserID, text)
		}
	}
	s.changed(m.ID)
	return nil
}

func (s *Service) view(ctx context.Context, m Match) (*MatchView, error) {
	views, err := s.store.Views(ctx, []Match{m})
	if err != nil || len(views) == 0 {
		return nil, err
	}
	return &views[0], nil
}

// serverName: o nome do servidor para as DMs (vazio se não achar).
func (s *Service) serverName(ctx context.Context, serverID string) string {
	name, err := s.store.ServerName(ctx, serverID)
	if err != nil {
		return ""
	}
	return name
}

// changed avisa os apps que a partida mudou (eles refazem o GET se a tela está aberta).
func (s *Service) changed(id string) {
	s.deps.Pub.BroadcastAll(wsevent.Marshal("salinhas:changed", map[string]string{"id": id}))
}
