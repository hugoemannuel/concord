package apoio

import (
	"context"
	"sync"
	"time"

	"github.com/google/uuid"
)

type store interface {
	Eligibility(ctx context.Context, userID string) (blocked string, err error)
	CountPending(ctx context.Context, campaign, userID string, now time.Time) (int, error)
	InsertDonation(ctx context.Context, d Donation) error
	Donation(ctx context.Context, id string) (Donation, error)
	DonationByPayment(ctx context.Context, paymentID string) (Donation, error)
	UpdateStatus(ctx context.Context, id, status string, paidAt *time.Time) (bool, error)
	Totals(ctx context.Context, campaign string, until *time.Time) ([]Total, error)
	Profiles(ctx context.Context, ids []string) (map[string]RankEntry, error)
	PendingSince(ctx context.Context, campaign string, since time.Time) ([]Donation, error)
	ClosedAt(ctx context.Context, campaign string) (*time.Time, error)
	MarkClosed(ctx context.Context, campaign string, at time.Time) (bool, error)
	Winners(ctx context.Context, campaign string) ([]RankEntry, error)
}

// PixProvider gera e consulta o Pix (AbacatePay, ligado em cmd/apoio_providers.go).
type PixProvider interface {
	CreateCharge(ctx context.Context, in ChargeRequest) (ChargeResult, error)
	GetPayment(ctx context.Context, id string) (ProviderPayment, error)
}

type ChargeRequest struct {
	AmountCents int
	ExternalRef string
	ExpiresAt   time.Time
}

type ChargeResult struct {
	PaymentID string
	QRCode    string
	QRBase64  string
}

// ProviderPayment é o pagamento como o provedor diz que está (a verdade).
// Status já vem no idioma do domínio (StatusApproved...): o adaptador traduz o
// do provedor. ExternalRef e AmountCents vêm vazios quando o provedor não diz.
type ProviderPayment struct {
	ID          string
	Status      string
	ExternalRef string
	AmountCents int
	ApprovedAt  *time.Time
}

type Publisher interface {
	BroadcastAll(event []byte)
	SendToUser(userID string, event []byte)
}

// Notifier: o Salinha Bot escrevendo na DM de alguém.
type Notifier interface {
	Notify(ctx context.Context, userID, text string) error
}

// BadgeSetter grava o top 10 (internal/badge, Coração da Salinha).
type BadgeSetter interface {
	SetCoracao(ctx context.Context, campaign string, ranked []string) (gained, lost []string, err error)
}

type Service struct {
	store    store
	pub      Publisher
	provider PixProvider // nil: não dá para doar (sem ABACATEPAY_API_KEY)
	notifier Notifier
	badge    BadgeSetter
	endsAt   *time.Time
	tech     []string
	now      func() time.Time
	newID    func() string

	// mu: confirmar um Pix e fechar a campanha não rodam ao mesmo tempo (o
	// ranking do fechamento não pode perder um Pix confirmado no meio).
	mu sync.Mutex
	// checked: quando cada doação foi conferida no provedor pela consulta da
	// pessoa (a janela confere a cada 5 s; o MP, no máximo a cada recheckEvery).
	checkedMu sync.Mutex
	checked   map[string]time.Time
}

// recheckEvery: intervalo mínimo entre consultas ao provedor da mesma doação.
const recheckEvery = 10 * time.Second

// NewService: endsAt nil = nenhuma campanha ligada (APOIO_ATE vazia);
// techIDs recebem o resumo no fechamento.
func NewService(st store, pub Publisher, provider PixProvider, endsAt *time.Time, techIDs []string) *Service {
	return &Service{store: st, pub: pub, provider: provider, endsAt: endsAt, tech: techIDs, now: time.Now, newID: uuid.NewString, checked: map[string]time.Time{}}
}

func (s *Service) WithNotifier(n Notifier) *Service {
	s.notifier = n
	return s
}

func (s *Service) WithBadge(b BadgeSetter) *Service {
	s.badge = b
	return s
}

// canDonate: campanha ligada (data + provedor), antes do fim e ainda não fechada.
func (s *Service) canDonate(ctx context.Context) error {
	if s.endsAt == nil || s.provider == nil {
		return ErrDisabled
	}
	if !s.now().Before(*s.endsAt) {
		return ErrClosed
	}
	if closed, err := s.store.ClosedAt(ctx, CampaignKey); err != nil || closed != nil {
		return ErrClosed
	}
	return nil
}

// Donate gera o Pix de uma doação de quem pediu.
func (s *Service) Donate(ctx context.Context, userID string, cents int) (ChargeView, error) {
	if err := s.canDonate(ctx); err != nil {
		return ChargeView{}, err
	}
	if err := ValidAmount(cents); err != nil {
		return ChargeView{}, err
	}
	if err := s.eligible(ctx, userID); err != nil {
		return ChargeView{}, err
	}
	d := Donation{ID: s.newID(), Campaign: CampaignKey, UserID: userID, AmountCents: cents, Status: StatusPending,
		ExpiresAt: s.now().Add(ChargeTTL), CreatedAt: s.now()}
	res, err := s.provider.CreateCharge(ctx, ChargeRequest{AmountCents: cents, ExternalRef: d.ID, ExpiresAt: d.ExpiresAt})
	if err != nil {
		return ChargeView{}, err
	}
	d.PaymentID, d.QRCode, d.QRBase64 = res.PaymentID, res.QRCode, res.QRBase64
	if err := s.store.InsertDonation(ctx, d); err != nil {
		return ChargeView{}, err
	}
	return chargeView(d, 0), nil
}

// eligible: só pessoa com conta, com menos de MaxPending Pix esperando.
func (s *Service) eligible(ctx context.Context, userID string) error {
	blocked, err := s.store.Eligibility(ctx, userID)
	if err != nil {
		return err
	}
	if blocked != "" {
		return ErrNotEligible
	}
	pending, err := s.store.CountPending(ctx, CampaignKey, userID, s.now())
	if err != nil {
		return err
	}
	if pending >= MaxPending {
		return ErrTooManyPending
	}
	return nil
}

// Charge devolve o Pix de uma doação da própria pessoa; pendente, confere no
// provedor antes (rede de segurança para webhook perdido).
func (s *Service) Charge(ctx context.Context, userID, id string) (ChargeView, error) {
	d, err := s.store.Donation(ctx, id)
	if err != nil || d.UserID != userID {
		return ChargeView{}, ErrNotFound
	}
	if d.Status == StatusPending && s.provider != nil && d.PaymentID != "" && s.dueCheck(id) {
		_ = s.Sync(ctx, d.PaymentID)
		if d, err = s.store.Donation(ctx, id); err != nil {
			return ChargeView{}, err
		}
	}
	pos := 0
	if d.Status == StatusApproved {
		pos = s.positionOf(ctx, userID)
	}
	return chargeView(d, pos), nil
}

// dueCheck: true (e marca agora) se a doação não foi conferida há pouco.
func (s *Service) dueCheck(id string) bool {
	s.checkedMu.Lock()
	defer s.checkedMu.Unlock()
	now := s.now()
	if last, ok := s.checked[id]; ok && now.Sub(last) < recheckEvery {
		return false
	}
	s.checked[id] = now
	return true
}

func chargeView(d Donation, pos int) ChargeView {
	return ChargeView{ID: d.ID, AmountCents: d.AmountCents, QRCode: d.QRCode, QRBase64: d.QRBase64, ExpiresAt: d.ExpiresAt, Status: d.Status, Position: pos}
}
