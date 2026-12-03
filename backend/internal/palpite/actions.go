package palpite

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"
)

// OpenInput: POST /calls/:id/palpites.
type OpenInput struct {
	SharerID      string `json:"sharer_id"`
	Question      string `json:"question"`
	OptionA       string `json:"option_a"`
	OptionB       string `json:"option_b"`
	Mode          Mode   `json:"mode"`
	WindowSeconds int    `json:"window_seconds"`
}

// StakeInput: POST /palpites/:id/apostas.
type StakeInput struct {
	Option string `json:"option"`
	Points int    `json:"points"`
}

// ResolveInput: POST /palpites/:id/resolver.
type ResolveInput struct {
	Winner string `json:"winner"`
}

// normalize apara os textos e aplica os padrões (janela de 3 min, manual).
func (in OpenInput) normalize() (OpenInput, error) {
	in.Question, in.OptionA, in.OptionB = strings.TrimSpace(in.Question), strings.TrimSpace(in.OptionA), strings.TrimSpace(in.OptionB)
	if in.WindowSeconds == 0 {
		in.WindowSeconds = DefaultWindow
	}
	if in.Mode == "" {
		in.Mode = ModeManual
	}
	if !ValidWindow(in.WindowSeconds) || (in.Mode != ModeManual && in.Mode != ModeLoL) {
		return in, ErrInvalid
	}
	return in, ValidText(in.Question, in.OptionA, in.OptionB)
}

// Open abre um palpite sobre a live de in.SharerID: quem abre está na call
// e é conta real; quem transmite está no ar; um ativo por live.
func (s *Service) Open(ctx context.Context, callID, userID string, in OpenInput) (Palpite, error) {
	if !s.calls.IsParticipant(callID, userID) {
		return Palpite{}, ErrNotParticipant
	}
	if err := s.requireReal(ctx, userID); err != nil {
		return Palpite{}, err
	}
	in, err := in.normalize()
	if err != nil {
		return Palpite{}, err
	}
	if !s.calls.IsSharing(callID, in.SharerID) {
		return Palpite{}, ErrNoLive
	}
	now := s.now()
	p := Palpite{
		ID: uuid.NewString(), CallID: callID, SharerID: in.SharerID, OpenerID: userID,
		Question: in.Question, OptionA: in.OptionA, OptionB: in.OptionB, Mode: in.Mode,
		Status: StatusOpen, ClosesAt: now.Add(time.Duration(in.WindowSeconds) * time.Second), CreatedAt: now,
	}
	if p.Mode == ModeLoL {
		if p, err = s.prepareAuto(ctx, p, now); err != nil {
			return Palpite{}, err
		}
	}
	if err := s.store.Create(ctx, p); err != nil {
		return Palpite{}, err
	}
	if p.RiotMatch != "" {
		if err := s.store.SetMatch(ctx, p.ID, p.RiotMatch, *p.RiotStarted, p.ClosesAt); err != nil {
			return Palpite{}, err
		}
	}
	return s.publishAndView(ctx, p.ID, userID)
}

// Stake: quem está na call e é conta real põe pontos numa opção.
func (s *Service) Stake(ctx context.Context, id, userID string, in StakeInput) (Palpite, error) {
	p, err := s.store.Get(ctx, id)
	if err != nil {
		return Palpite{}, err
	}
	if !s.calls.IsParticipant(p.CallID, userID) {
		return Palpite{}, ErrNotParticipant
	}
	if err := s.requireReal(ctx, userID); err != nil {
		return Palpite{}, err
	}
	if !ValidOption(in.Option) {
		return Palpite{}, ErrInvalid
	}
	bal, err := s.store.Stake(ctx, id, userID, in.Option, in.Points, s.now())
	if err != nil {
		return Palpite{}, err
	}
	s.publishPoints(userID, bal)
	return s.publishAndView(ctx, id, userID)
}

// controls: quem abriu ou quem transmite.
func controls(p Palpite, userID string) bool {
	return userID != "" && (userID == p.OpenerID || userID == p.SharerID)
}

// Lock: quem abriu ou quem transmite fecha os palpites antes da janela.
func (s *Service) Lock(ctx context.Context, id, userID string) (Palpite, error) {
	p, err := s.store.Get(ctx, id)
	if err != nil {
		return Palpite{}, err
	}
	if !controls(p, userID) {
		return Palpite{}, ErrForbidden
	}
	ok, err := s.store.Lock(ctx, id, s.now())
	if err != nil {
		return Palpite{}, err
	}
	if !ok {
		return Palpite{}, ErrClosed
	}
	return s.publishAndView(ctx, id, userID)
}

// Resolve: quem abriu ou quem transmite marca a opção que deu (só no modo
// manual; o lol vem da Riot). Aberto trava antes.
func (s *Service) Resolve(ctx context.Context, id, userID string, in ResolveInput) (Palpite, error) {
	p, err := s.store.Get(ctx, id)
	if err != nil {
		return Palpite{}, err
	}
	switch {
	case !controls(p, userID) || p.Mode != ModeManual:
		return Palpite{}, ErrForbidden
	case !ValidOption(in.Winner):
		return Palpite{}, ErrInvalid
	case !p.Active():
		return Palpite{}, ErrClosed
	}
	if p.Status == StatusOpen {
		if _, err := s.store.Lock(ctx, id, s.now()); err != nil {
			return Palpite{}, err
		}
	}
	if err := s.settle(ctx, p, StatusLocked, StatusResolved, in.Winner); err != nil {
		return Palpite{}, closedIfStale(err)
	}
	return s.view(ctx, id, userID)
}

// Cancel: quem abriu, quem transmite ou quem modera a call cancela e todo
// mundo recebe de volta. Se o tick travar no meio, tenta de novo.
func (s *Service) Cancel(ctx context.Context, id, userID string) (Palpite, error) {
	p, err := s.store.Get(ctx, id)
	if err != nil {
		return Palpite{}, err
	}
	if !s.mayCancel(ctx, p, userID) {
		return Palpite{}, ErrForbidden
	}
	if err := s.cancel(ctx, p); err != nil {
		return Palpite{}, closedIfStale(err)
	}
	return s.view(ctx, id, userID)
}

// mayCancel: quem modera a call sempre; quem abriu ou transmite no manual
// e, no LoL, só enquanto a partida não foi achada (depois, quem joga veria
// a derrota e cancelaria).
func (s *Service) mayCancel(ctx context.Context, p Palpite, userID string) bool {
	matchFound := p.Mode == ModeLoL && p.RiotMatch != ""
	if !matchFound && controls(p, userID) {
		return true
	}
	return s.calls.CanModerate(ctx, p.CallID, userID)
}

// cancel tenta até duas vezes (aberto que travou no meio do caminho).
func (s *Service) cancel(ctx context.Context, p Palpite) error {
	for attempt := 0; ; attempt++ {
		if !p.Active() {
			return ErrClosed
		}
		err := s.settle(ctx, p, p.Status, StatusCancelled, "")
		if !errors.Is(err, ErrStale) || attempt == 1 {
			return err
		}
		if p, err = s.store.Get(ctx, p.ID); err != nil {
			return err
		}
	}
}

// settle encerra o palpite e avisa quem recebeu pontos e a call.
func (s *Service) settle(ctx context.Context, p Palpite, from, to Status, winner string) error {
	res, err := s.store.Settle(ctx, p.ID, from, to, winner, s.now())
	if err != nil {
		return err
	}
	for userID, bal := range res.Balances {
		s.publishPoints(userID, bal)
	}
	s.publishUpdate(ctx, p.ID)
	return nil
}

// closedIfStale: outra ação encerrou antes; para quem pediu, já fechou.
func closedIfStale(err error) error {
	if errors.Is(err, ErrStale) {
		return ErrClosed
	}
	return err
}
