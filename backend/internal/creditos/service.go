package creditos

import (
	"context"
	"strings"
	"sync"
	"time"
)

// store: o que o serviço usa do Repository.
type store interface {
	Account(ctx context.Context, userID string) (Account, error)
	CreateTopUp(ctx context.Context, t TopUp) error
	SetCharge(ctx context.Context, id string, ch Charge) error
	SetProviderRef(ctx context.Context, id, ref string) error
	TopUp(ctx context.Context, id string) (TopUp, error)
	TopUpByProviderRef(ctx context.Context, provider, ref string) (TopUp, error)
	TopUpByPaymentRef(ctx context.Context, ref string) (TopUp, error)
	CountPending(ctx context.Context, userID string, now time.Time) (int, error)
	PendingOf(ctx context.Context, userID string) ([]TopUp, error)
	PartialOf(ctx context.Context, userID string, since time.Time) ([]TopUp, error)
	DuePending(ctx context.Context, now time.Time, limit int) ([]TopUp, error)
	DueSettled(ctx context.Context, now time.Time, limit int) ([]TopUp, error)
	DuePartial(ctx context.Context, now time.Time, limit int) ([]TopUp, error)
	Touch(ctx context.Context, id string, at time.Time) error
	EntryKeys(ctx context.Context, topUpID string) (map[string]bool, error)
	Commit(ctx context.Context, topUpID string, from Status, c Change) (Committed, error)
	Balance(ctx context.Context, userID string) (int64, error)
	Entries(ctx context.Context, userID string, before int64, limit int) ([]Entry, error)
	Debit(ctx context.Context, userID string, cents int, key, description string) (int64, error)
	Transfer(ctx context.Context, req TransferRequest) (Transferred, error)
	UnseenGifts(ctx context.Context, userID string, limit int) ([]Entry, error)
	MarkGiftsSeen(ctx context.Context, userID string, ids []int64) error
	EntryByID(ctx context.Context, userID string, id int64) (Entry, error)
}

// Publisher entrega um evento a todos os aparelhos de uma pessoa
// (websocket.Hub.SendToUser).
type Publisher interface {
	SendToUser(userID string, event []byte)
}

// Options: AppURL é a base das páginas de volta do pagamento; Now e Mins
// são opcionais (relógio e mínimos da cripto). Friends nil = ninguém é
// amigo de ninguém (envio do saldo e presente recusados). Visible: a prévia
// do time (nil = todo mundo vê; previa.go).
type Options struct {
	AppURL  string
	Now     func() time.Time
	Mins    MinSource
	Friends Friends
	Visible func(userID string) bool
}

// pageSize: lançamentos por página do extrato.
const pageSize = 20

type Service struct {
	store     store
	pub       Publisher
	providers map[string]Provider
	appURL    string
	now       func() time.Time
	coins     *minCache
	locks     keyedMutex
	friends   Friends
	visible   func(userID string) bool
}

// NewService: providers vazio = recarga desligada (o saldo e o extrato
// continuam aparecendo).
func NewService(st store, pub Publisher, providers map[string]Provider, opt Options) *Service {
	now := opt.Now
	if now == nil {
		now = time.Now
	}
	if providers == nil {
		providers = map[string]Provider{}
	}
	return &Service{
		store: st, pub: withPrevia(pub, opt.Visible), providers: providers, now: now,
		appURL:  strings.TrimRight(opt.AppURL, "/"),
		coins:   newMinCache(opt.Mins, now),
		friends: opt.Friends,
		visible: opt.Visible,
	}
}

// View é o que GET /creditos devolve.
type View struct {
	Enabled   bool `json:"enabled"`
	Providers struct {
		Stripe bool `json:"stripe"`
		Crypto bool `json:"crypto"`
	} `json:"providers"`
	CanTopUp     bool   `json:"can_top_up"`
	Blocked      string `json:"blocked"`
	BalanceCents int64  `json:"balance_cents"`
	MinCents     int    `json:"min_cents"`
	MaxCents     int    `json:"max_cents"`
	Presets      []int  `json:"presets"`
	// TransferMinCents: o mínimo de um envio do saldo (1 ponto); o teto
	// é o saldo.
	TransferMinCents int     `json:"transfer_min_cents"`
	Entries          []Entry `json:"entries"`
	Pending          []TopUp `json:"pending"`
	// Partial: as recargas em cripto que chegaram a menos nos últimos 7
	// dias: as que falharam (nada entrou) e as que entraram pela metade
	// (credited_cents < amount_cents). O app mostra o aviso de cada uma.
	Partial []TopUp `json:"partial"`
}

// partialWindow: por quanto tempo a recarga parcial aparece na tela
// (depois disso o aviso só atrapalharia).
const partialWindow = 7 * 24 * time.Hour

func (s *Service) View(ctx context.Context, userID string) (View, error) {
	if !s.Visible(userID) {
		return hiddenView(), nil
	}
	v := View{Enabled: len(s.providers) > 0, MinCents: MinCents, MaxCents: MaxCents, Presets: Presets, TransferMinCents: TransferMinCents}
	v.Providers.Stripe = s.providers[ProviderStripe] != nil
	v.Providers.Crypto = s.providers[ProviderNowPayments] != nil
	acc, err := s.store.Account(ctx, userID)
	if err != nil {
		return View{}, err
	}
	v.Blocked = blockedReason(acc)
	v.CanTopUp = v.Enabled && v.Blocked == ""
	if v.BalanceCents, err = s.store.Balance(ctx, userID); err != nil {
		return View{}, err
	}
	if v.Entries, err = s.Entries(ctx, userID, 0); err != nil {
		return View{}, err
	}
	pending, err := s.store.PendingOf(ctx, userID)
	if err != nil {
		return View{}, err
	}
	v.Pending = nonNil(pending)
	partial, err := s.store.PartialOf(ctx, userID, s.now().Add(-partialWindow))
	v.Partial = nonNil(partial)
	return v, err
}

// Entries: uma página do extrato, antes do lançamento before (0 = do começo).
func (s *Service) Entries(ctx context.Context, userID string, before int64) ([]Entry, error) {
	list, err := s.store.Entries(ctx, userID, before, pageSize)
	return nonNil(list), err
}

// Debit gasta créditos (para as próximas features; nenhuma rota chama).
func (s *Service) Debit(ctx context.Context, userID string, cents int, key, description string) (int64, error) {
	return s.store.Debit(ctx, userID, cents, key, description)
}

// nonNil: lista vazia sai como [] no JSON.
func nonNil[T any](list []T) []T {
	if list == nil {
		return []T{}
	}
	return list
}

// keyedMutex: uma trava por chave (por recarga), liberada quando ninguém
// mais espera por ela.
type keyedMutex struct {
	mu    sync.Mutex
	locks map[string]*keyedLock
}

type keyedLock struct {
	mu      sync.Mutex
	waiting int
}

func (k *keyedMutex) lock(key string) func() {
	k.mu.Lock()
	if k.locks == nil {
		k.locks = map[string]*keyedLock{}
	}
	l := k.locks[key]
	if l == nil {
		l = &keyedLock{}
		k.locks[key] = l
	}
	l.waiting++
	k.mu.Unlock()
	l.mu.Lock()
	return func() {
		l.mu.Unlock()
		k.mu.Lock()
		if l.waiting--; l.waiting == 0 {
			delete(k.locks, key)
		}
		k.mu.Unlock()
	}
}
