package joinrequest

import (
	"context"
	"errors"
	"time"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/server"
)

// DeclineCooldown: depois de uma recusa, a pessoa espera isso para pedir de novo.
const DeclineCooldown = 24 * time.Hour

type store interface {
	FindPending(ctx context.Context, serverID, userID string) (*Request, error)
	LastDeclinedAt(ctx context.Context, serverID, userID string) (*time.Time, error)
	Create(ctx context.Context, serverID, userID string) (*Request, error)
	Cancel(ctx context.Context, serverID, userID string) (bool, error)
	ListPending(ctx context.Context, serverID string) ([]Pending, error)
	CountPending(ctx context.Context, userID string) (map[string]int, error)
	FindByID(ctx context.Context, id string) (*Request, error)
	Resolve(ctx context.Context, id, status, actorID string) (bool, error)
	Decline(ctx context.Context, id, actorID string) error
	Reopen(ctx context.Context, id string) error
}

// Membership: quem já é membro ou está banido (server.Repository).
type Membership interface {
	IsMember(ctx context.Context, serverID, userID string) (bool, error)
	IsBanned(ctx context.Context, serverID, userID string) (bool, error)
}

// Admitter põe a pessoa no servidor (server.Service.Admit).
type Admitter interface {
	Admit(ctx context.Context, serverID, userID string) error
}

// Listing diz se o servidor aparece com nome no rank (serverranking.Service.Listed).
type Listing interface {
	Listed(ctx context.Context, serverID string) (bool, error)
}

// Publisher avisa em tempo real (websocket.Hub).
type Publisher interface {
	// PublishJoinRequestsChanged: a lista de pendentes do servidor mudou (só a administração recebe).
	PublishJoinRequestsChanged(serverID string)
	// PublishJoinRequestResolved: o pedido de userID foi aceito ou recusado.
	PublishJoinRequestResolved(userID, serverID string, approved bool)
}

type Service struct {
	store   store
	members Membership
	admit   Admitter
	listing Listing
	pub     Publisher
	now     func() time.Time
	// conduct: a contagem de registros de má conduta (nil = sem a contagem).
	conduct ConductCounter
	// audit: o registro de auditoria do servidor (nil = sem registro).
	audit AuditRecorder
}

func NewService(store store, members Membership, admit Admitter, listing Listing, pub Publisher) *Service {
	return &Service{store: store, members: members, admit: admit, listing: listing, pub: pub, now: time.Now}
}

// Status diz o que userID pode fazer com o pedido de entrada no servidor.
func (s *Service) Status(ctx context.Context, serverID, userID string) (Status, error) {
	if st, done, err := s.memberState(ctx, serverID, userID); done || err != nil {
		return st, err
	}
	if pending, err := s.store.FindPending(ctx, serverID, userID); err != nil || pending != nil {
		return Status{State: StatePending}, err
	}
	if retry, err := s.retryAt(ctx, serverID, userID); err != nil || retry != nil {
		return Status{State: StateDeclined, RetryAt: retry}, err
	}
	listed, err := s.listing.Listed(ctx, serverID)
	if err != nil || !listed {
		return Status{State: StateUnavailable}, err
	}
	return Status{State: StateNone}, nil
}

// memberState: membro ou banido encerram a conversa (done).
func (s *Service) memberState(ctx context.Context, serverID, userID string) (Status, bool, error) {
	if member, err := s.members.IsMember(ctx, serverID, userID); err != nil || member {
		return Status{State: StateMember}, member, err
	}
	banned, err := s.members.IsBanned(ctx, serverID, userID)
	return Status{State: StateBanned}, banned, err
}

// retryAt: quando a pessoa pode pedir de novo, se foi recusada há menos de DeclineCooldown.
func (s *Service) retryAt(ctx context.Context, serverID, userID string) (*time.Time, error) {
	at, err := s.store.LastDeclinedAt(ctx, serverID, userID)
	if err != nil || at == nil {
		return nil, err
	}
	retry := at.Add(DeclineCooldown)
	if !s.now().Before(retry) {
		return nil, nil
	}
	return &retry, nil
}

// Request abre o pedido (ou devolve o pendente que já existe).
func (s *Service) Request(ctx context.Context, serverID, userID string) (Status, error) {
	st, err := s.Status(ctx, serverID, userID)
	if err != nil {
		return st, err
	}
	switch st.State {
	case StatePending:
		return st, nil
	case StateNone:
	default:
		return st, requestRefusal(st.State)
	}
	if _, err := s.store.Create(ctx, serverID, userID); err != nil {
		return Status{}, err
	}
	s.pub.PublishJoinRequestsChanged(serverID)
	return Status{State: StatePending}, nil
}

func requestRefusal(state State) error {
	switch state {
	case StateMember:
		return ErrAlreadyMember
	case StateBanned:
		return ErrBanned
	case StateDeclined:
		return ErrCooldown
	default:
		return ErrNotListed
	}
}

// Cancel desiste do pedido pendente (ErrNotFound se não há).
func (s *Service) Cancel(ctx context.Context, serverID, userID string) error {
	ok, err := s.store.Cancel(ctx, serverID, userID)
	if err != nil {
		return err
	}
	if !ok {
		return ErrNotFound
	}
	s.pub.PublishJoinRequestsChanged(serverID)
	return nil
}

func (s *Service) ListPending(ctx context.Context, serverID string) ([]Pending, error) {
	list, err := s.store.ListPending(ctx, serverID)
	if err != nil {
		return nil, err
	}
	return list, s.countConduct(ctx, list)
}

// Approve aceita o pedido e põe a pessoa no servidor. Resolver antes de
// admitir garante uma entrada só quando dois admins aprovam juntos.
func (s *Service) Approve(ctx context.Context, serverID, requestID, actorID string) error {
	req, err := s.resolve(ctx, serverID, requestID, statusApproved, actorID)
	if err != nil {
		return err
	}
	err = s.admit.Admit(ctx, serverID, req.UserID)
	if errors.Is(err, server.ErrBanned) {
		if derr := s.store.Decline(ctx, requestID, actorID); derr != nil {
			return derr
		}
		s.pub.PublishJoinRequestsChanged(serverID)
		return ErrBanned
	}
	// Já membro (entrou por convite antes): o pedido só fica resolvido.
	if err != nil && !errors.Is(err, server.ErrAlreadyMember) {
		return s.reopen(ctx, serverID, requestID, err)
	}
	s.record(ctx, audit.JoinRequestApprove, req, actorID)
	s.announce(serverID, req.UserID, true)
	return nil
}

// reopen: a entrada falhou, então o pedido volta para a lista (o erro original sobe).
func (s *Service) reopen(ctx context.Context, serverID, requestID string, cause error) error {
	if err := s.store.Reopen(ctx, requestID); err != nil {
		return errors.Join(cause, err)
	}
	s.pub.PublishJoinRequestsChanged(serverID)
	return cause
}

// Decline recusa o pedido.
func (s *Service) Decline(ctx context.Context, serverID, requestID, actorID string) error {
	req, err := s.resolve(ctx, serverID, requestID, statusDeclined, actorID)
	if err != nil {
		return err
	}
	s.record(ctx, audit.JoinRequestDecline, req, actorID)
	s.announce(serverID, req.UserID, false)
	return nil
}

// resolve tira o pedido de pendente; pedido de outro servidor é ErrNotFound.
func (s *Service) resolve(ctx context.Context, serverID, requestID, status, actorID string) (*Request, error) {
	req, err := s.store.FindByID(ctx, requestID)
	if err != nil {
		return nil, err
	}
	if req.ServerID != serverID {
		return nil, ErrNotFound
	}
	ok, err := s.store.Resolve(ctx, requestID, status, actorID)
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, ErrNotPending
	}
	return req, nil
}

func (s *Service) announce(serverID, userID string, approved bool) {
	s.pub.PublishJoinRequestsChanged(serverID)
	s.pub.PublishJoinRequestResolved(userID, serverID, approved)
}
