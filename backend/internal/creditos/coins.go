package creditos

import (
	"context"
	"log"
	"sync"
	"time"
)

// Coin: uma moeda aceita na cripto. Code é o código da NOWPayments; Label e
// Network vão para a tela; MinCents é o mínimo em centavos de real.
type Coin struct {
	Code     string `json:"code"`
	Label    string `json:"label"`
	Network  string `json:"network"`
	MinCents int    `json:"min_cents"`
}

// coinList: lista fixa (rede errada perde dinheiro: poucas e claras).
var coinList = []Coin{
	{Code: "btc", Label: "Bitcoin", Network: "Bitcoin"},
	{Code: "eth", Label: "Ethereum", Network: "Ethereum"},
	{Code: "usdtbsc", Label: "USDT", Network: "BSC"},
	{Code: "usdttrc20", Label: "USDT", Network: "Tron"},
	{Code: "usdcmatic", Label: "USDC", Network: "Polygon"},
	{Code: "usdcsol", Label: "USDC", Network: "Solana"},
	{Code: "xmr", Label: "Monero", Network: "Monero"},
}

// Cache dos mínimos: o mínimo muda com a taxa de rede, mas não a cada
// clique. Erro fica em cache por menos tempo.
const (
	minTTL      = 10 * time.Minute
	minErrorTTL = time.Minute
)

// Coins: as moedas com o mínimo de cada uma. A moeda cujo mínimo não veio
// fica de fora. Sem cripto ligada: ErrProviderOff.
func (s *Service) Coins(ctx context.Context) ([]Coin, error) {
	if s.providers[ProviderNowPayments] == nil {
		return nil, ErrProviderOff
	}
	mins := s.coins.all(ctx)
	out := []Coin{}
	for i, c := range coinList {
		if mins[i].err != nil {
			continue
		}
		c.MinCents = mins[i].cents
		out = append(out, c)
	}
	return out, nil
}

// checkCoin: moeda da lista e valor acima do mínimo dela. Mínimo que não
// veio não barra: o provedor recusa se for o caso (ErrBelowMinimum).
func (s *Service) checkCoin(ctx context.Context, code string, cents int) error {
	for i, c := range coinList {
		if c.Code != code {
			continue
		}
		m := s.coins.get(ctx, i)
		if m.err == nil && cents < m.cents {
			return ErrBelowMinimum
		}
		return nil
	}
	return ErrInvalidCoin
}

type cachedMin struct {
	cents int
	err   error
	until time.Time
}

// minCache guarda o mínimo de cada moeda de coinList (pelo índice).
type minCache struct {
	src  MinSource
	now  func() time.Time
	mu   sync.Mutex
	mins map[int]cachedMin
}

func newMinCache(src MinSource, now func() time.Time) *minCache {
	return &minCache{src: src, now: now, mins: map[int]cachedMin{}}
}

// all busca os mínimos de todas as moedas ao mesmo tempo.
func (m *minCache) all(ctx context.Context) []cachedMin {
	out := make([]cachedMin, len(coinList))
	var wg sync.WaitGroup
	for i := range coinList {
		wg.Go(func() { out[i] = m.get(ctx, i) })
	}
	wg.Wait()
	return out
}

func (m *minCache) get(ctx context.Context, i int) cachedMin {
	if m.src == nil {
		return cachedMin{}
	}
	now := m.now()
	m.mu.Lock()
	c, ok := m.mins[i]
	m.mu.Unlock()
	if ok && now.Before(c.until) {
		return c
	}
	cents, err := m.src.MinAmountBRL(ctx, coinList[i].Code)
	c = cachedMin{cents: cents, err: err, until: now.Add(minTTL)}
	if err != nil {
		log.Printf("[creditos] mínimo de %s: %v", coinList[i].Code, err)
		c.until = now.Add(minErrorTTL)
	}
	m.mu.Lock()
	m.mins[i] = c
	m.mu.Unlock()
	return c
}
