package palpite

import (
	"context"
	"time"

	"gin-quickstart/backend/internal/call"
)

// store: o que o serviço usa do Repository.
type store interface {
	Account(ctx context.Context, userID string) (Account, error)
	Create(ctx context.Context, p Palpite) error
	Get(ctx context.Context, id string) (Palpite, error)
	ListForCall(ctx context.Context, callID string, since time.Time) ([]Palpite, error)
	Active(ctx context.Context) ([]Palpite, error)
	MyBets(ctx context.Context, userID string, ids []string) (map[string]MyBet, error)
	Lock(ctx context.Context, id string, at time.Time) (bool, error)
	SetLiveEnded(ctx context.Context, id string, at *time.Time) error
	SetMatch(ctx context.Context, id, ref string, started, closesAt time.Time) error
	TouchRiot(ctx context.Context, id string, at time.Time) error
	GrantInitial(ctx context.Context, userID string) (bool, error)
	Points(ctx context.Context, userID string) (int64, error)
	Stake(ctx context.Context, palpiteID, userID, option string, points int, now time.Time) (int64, error)
	Settle(ctx context.Context, palpiteID string, from, to Status, winner string, now time.Time) (Settled, error)
}

// Calls: o que o palpite lê das chamadas (call.Service): quem está na call,
// quem transmite, quem modera e as fotos das calls ativas (o tick).
type Calls interface {
	IsParticipant(callID, userID string) bool
	IsSharing(callID, userID string) bool
	CanModerate(ctx context.Context, callID, userID string) bool
	CallSnapshots() []call.CallSnapshot
}

// Publisher entrega eventos à sala da call e às conexões de uma pessoa
// (websocket.Hub).
type Publisher interface {
	SendToUser(userID string, event []byte)
	BroadcastToCall(callID string, event []byte)
}

// Options: Now é opcional (relógio); Resolver nil desliga o modo lol.
// InitialGrantIDs: quem recebe os 1.000 pontos iniciais (o time da
// Salinha, TECH_TEAM_USER_IDS); o resto começa com 0 até o jeito de ganhar
// pontos ser definido.
type Options struct {
	Now             func() time.Time
	Resolver        Resolver
	InitialGrantIDs []string
}

type Service struct {
	store    store
	calls    Calls
	pub      Publisher
	now      func() time.Time
	resolver Resolver
	grantTo  map[string]bool
}

func NewService(st store, calls Calls, pub Publisher, opt Options) *Service {
	now := opt.Now
	if now == nil {
		now = time.Now
	}
	grantTo := make(map[string]bool, len(opt.InitialGrantIDs))
	for _, id := range opt.InitialGrantIDs {
		grantTo[id] = true
	}
	return &Service{store: st, calls: calls, pub: pub, now: now, resolver: opt.Resolver, grantTo: grantTo}
}

// PointsView é o que GET /palpites/pontos devolve.
type PointsView struct {
	Points   int64  `json:"points"`
	MinStake int    `json:"min_stake"`
	MaxStake int    `json:"max_stake"`
	Windows  []int  `json:"windows"`
	CanPlay  bool   `json:"can_play"`
	Blocked  string `json:"blocked"`
}

// Points: o saldo e os limites. A primeira consulta de uma conta real do
// time (InitialGrantIDs) dá os 1.000 pontos iniciais; quem não é conta real
// vê o motivo. can_play fala da conta, não do saldo.
func (s *Service) Points(ctx context.Context, userID string) (PointsView, error) {
	v := PointsView{MinStake: MinStake, MaxStake: MaxStake, Windows: Windows}
	acc, err := s.store.Account(ctx, userID)
	if err != nil {
		return PointsView{}, err
	}
	v.Blocked = blockedReason(acc)
	v.CanPlay = v.Blocked == ""
	if v.CanPlay && s.grantTo[userID] {
		if _, err := s.store.GrantInitial(ctx, userID); err != nil {
			return PointsView{}, err
		}
	}
	v.Points, err = s.store.Points(ctx, userID)
	return v, err
}

// List: os palpites ativos da call e os encerrados nos últimos 5 min, com a
// aposta de quem pediu. Só para quem está na call.
func (s *Service) List(ctx context.Context, callID, userID string) ([]Palpite, error) {
	if !s.calls.IsParticipant(callID, userID) {
		return nil, ErrNotParticipant
	}
	list, err := s.store.ListForCall(ctx, callID, s.now().Add(-RecentWindow))
	if err != nil {
		return nil, err
	}
	ids := make([]string, len(list))
	for i := range list {
		ids[i] = list[i].ID
	}
	mine, err := s.store.MyBets(ctx, userID, ids)
	if err != nil {
		return nil, err
	}
	out := make([]Palpite, len(list))
	for i, p := range list {
		out[i] = withAuto(p)
		if b, ok := mine[p.ID]; ok {
			out[i].My = &b
		}
	}
	return out, nil
}

// requireReal: a conta precisa ser real (nem bot, nem convidado, e-mail
// confirmado) para abrir e palpitar.
func (s *Service) requireReal(ctx context.Context, userID string) error {
	acc, err := s.store.Account(ctx, userID)
	if err != nil {
		return err
	}
	if reason := blockedReason(acc); reason != "" {
		return &NotEligibleError{Reason: reason}
	}
	return nil
}

// view: o palpite como a pessoa vê (Auto e a aposta dela).
func (s *Service) view(ctx context.Context, id, userID string) (Palpite, error) {
	p, err := s.store.Get(ctx, id)
	if err != nil {
		return Palpite{}, err
	}
	p = withAuto(p)
	mine, err := s.store.MyBets(ctx, userID, []string{id})
	if b, ok := mine[id]; ok {
		p.My = &b
	}
	return p, err
}

// withAuto preenche Auto no modo lol: esperando a partida, em jogo ou
// terminada.
func withAuto(p Palpite) Palpite {
	if p.Mode != ModeLoL {
		p.Auto = nil
		return p
	}
	state := AutoInGame
	switch {
	case p.RiotMatch == "" && p.Active():
		state = AutoWaiting
	case !p.Active():
		state = AutoFinished
	}
	p.Auto = &Auto{RiotID: p.RiotLabel, State: state}
	return p
}
