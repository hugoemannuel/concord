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
	Pool(ctx context.Context, ids []string) (map[string][]Bet, error)
	Lock(ctx context.Context, id string, at time.Time) (Locked, error)
	SetExcess(ctx context.Context, palpiteID, userID string, keep bool, now time.Time) error
	SetLiveEnded(ctx context.Context, id string, at *time.Time) error
	SetMatch(ctx context.Context, id, ref string, started, closesAt time.Time) error
	TouchRiot(ctx context.Context, id string, at time.Time) error
	WaitRiot(ctx context.Context, id string, until time.Time, d time.Duration) error
	GrantInitial(ctx context.Context, userID string) (bool, error)
	Balance(ctx context.Context, userID string) (int64, error)
	Stake(ctx context.Context, palpiteID, userID string, in StakeInput, now time.Time) (int64, error)
	Settle(ctx context.Context, palpiteID string, from, to Status, winner string, now time.Time) (Settled, error)
	RequestCancel(ctx context.Context, id, userID string, now time.Time) (CancelResult, error)
	AnswerCancel(ctx context.Context, id, userID string, accept bool, now time.Time) (CancelResult, error)
	SettleAgreedCancel(ctx context.Context, id string, now time.Time) (CancelResult, error)
	CancelRequests(ctx context.Context, ids []string) (map[string]CancelRecord, error)
}

// Calls: o que o palpite lê das chamadas (call.Service): quem está na call,
// quem ainda pertence ao lugar dela (canal do servidor ou DM), quem
// transmite, quem modera e as fotos das calls ativas (o tick).
type Calls interface {
	IsParticipant(callID, userID string) bool
	ParticipantIDs(callID string) []string
	BelongsToPlace(ctx context.Context, callID, userID string) bool
	IsSharing(callID, userID string) bool
	Sharers(callID string) []string
	CanModerate(ctx context.Context, callID, userID string) bool
	CallSnapshots() []call.CallSnapshot
}

// Publisher entrega eventos à sala da call e às conexões de uma pessoa
// (websocket.Hub).
type Publisher interface {
	SendToUser(userID string, event []byte)
	BroadcastToCall(callID string, event []byte)
}

// Options: Now é opcional (relógio); Resolvers: o Resolver de cada modo
// automático (sem o do modo, ele fica desligado).
// InitialGrantIDs: quem recebe os 1.000 pontos iniciais (o time da
// Salinha, TECH_TEAM_USER_IDS), uma vez; o resto compra os pontos. Visible: a prévia do time (nil = todo mundo vê;
// previa.go).
type Options struct {
	Now             func() time.Time
	Resolvers       map[Mode]Resolver
	InitialGrantIDs []string
	Visible         func(userID string) bool
}

type Service struct {
	store     store
	calls     Calls
	pub       Publisher
	now       func() time.Time
	resolvers map[Mode]Resolver
	grantTo   map[string]bool
	visible   func(userID string) bool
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
	return &Service{store: st, calls: calls, pub: pub, now: now, resolvers: opt.Resolvers, grantTo: grantTo, visible: opt.Visible}
}

// PointsView é o que GET /palpites/pontos devolve. Enabled: a pessoa vê os
// palpites (false fora da prévia do time). BalanceCents: o saldo exato
// (pode ter fração, da cripto que chegou a menos, e ficar negativo depois
// de um estorno); Points, o mesmo em pontos inteiros para baixo (o campo dos
// apps antigos). Sem teto por palpite: NoMaxStake true e MaxStake só para os
// apps antigos (CompatMaxStake).
type PointsView struct {
	Enabled      bool   `json:"enabled"`
	Points       int64  `json:"points"`
	BalanceCents int64  `json:"balance_cents"`
	MinStake     int    `json:"min_stake"`
	MaxStake     int    `json:"max_stake"`
	NoMaxStake   bool   `json:"no_max_stake"`
	Windows      []int  `json:"windows"`
	CanPlay      bool   `json:"can_play"`
	Blocked      string `json:"blocked"`
}

// Points: o saldo e os limites. A primeira consulta de uma conta real do
// time (InitialGrantIDs) dá os 1.000 pontos iniciais; quem não é conta real
// vê o motivo. can_play fala da conta, não do saldo. Fora da prévia do
// time, enabled:false e nada de pontos.
func (s *Service) Points(ctx context.Context, userID string) (PointsView, error) {
	if !s.Visible(userID) {
		return hiddenPoints(), nil
	}
	v := hiddenPoints()
	v.Enabled = true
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
	if v.BalanceCents, err = s.store.Balance(ctx, userID); err != nil {
		return PointsView{}, err
	}
	v.Points = wholePoints(v.BalanceCents)
	return v, nil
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

// view: o palpite como a pessoa vê (Auto, as apostas sem dono, os totais
// projetados e a aposta dela).
func (s *Service) view(ctx context.Context, id, userID string) (Palpite, error) {
	p, err := s.store.Get(ctx, id)
	if err != nil {
		return Palpite{}, err
	}
	list, err := s.decorate(ctx, []Palpite{p}, userID)
	if err != nil {
		return Palpite{}, err
	}
	return list[0], nil
}

// resolverFor: o Resolver do modo (nil se o modo não é automático ou está
// desligado).
func (s *Service) resolverFor(m Mode) Resolver { return s.resolvers[m] }

// withAuto preenche Auto nos modos automáticos: esperando a partida, em
// jogo ou terminada. Por histórico não há "em jogo": aguarda até encerrar
// (o app antigo mostra como esperando).
func withAuto(p Palpite) Palpite {
	if !p.Mode.Automatic() {
		p.Auto = nil
		return p
	}
	state := AutoInGame
	switch {
	case !p.Active():
		state = AutoFinished
	case p.RiotMatch == "" || p.Mode.History():
		state = AutoWaiting
	}
	p.Auto = &Auto{RiotID: p.RiotLabel, State: state}
	return p
}
