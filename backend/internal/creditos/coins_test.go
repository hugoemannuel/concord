package creditos

import (
	"errors"
	"testing"
	"time"
)

func TestCoinsComCacheEMoedaComErroFora(t *testing.T) {
	e := newEnv(false, true)
	e.mins.mins = map[string]int{"btc": 6102, "eth": 5898, "usdtbsc": 450, "usdttrc20": 5523, "usdcmatic": 5931, "usdcsol": 6022}
	e.mins.errs["xmr"] = errors.New("fora do ar")
	coins, err := e.svc.Coins(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if len(coins) != 6 {
		t.Fatalf("moedas = %+v", coins)
	}
	want := []Coin{
		{"btc", "Bitcoin", "Bitcoin", 6102}, {"eth", "Ethereum", "Ethereum", 5898}, {"usdtbsc", "USDT", "BSC", 450},
		{"usdttrc20", "USDT", "Tron", 5523}, {"usdcmatic", "USDC", "Polygon", 5931}, {"usdcsol", "USDC", "Solana", 6022},
	}
	for i, w := range want {
		if coins[i] != w {
			t.Errorf("moeda %d = %+v, quer %+v", i, coins[i], w)
		}
	}
	e.clock.advance(9 * time.Minute)
	if _, err := e.svc.Coins(ctx); err != nil {
		t.Fatal(err)
	}
	if e.mins.calls["btc"] != 1 {
		t.Fatalf("btc consultado %d vezes em 9 min", e.mins.calls["btc"])
	}
	e.clock.advance(2 * time.Minute)
	if _, err := e.svc.Coins(ctx); err != nil {
		t.Fatal(err)
	}
	if e.mins.calls["btc"] != 2 {
		t.Fatalf("btc consultado %d vezes depois de 11 min", e.mins.calls["btc"])
	}
}

func TestCoinsSemCripto(t *testing.T) {
	e := newEnv(true, false)
	if _, err := e.svc.Coins(ctx); !errors.Is(err, ErrProviderOff) {
		t.Fatalf("erro = %v", err)
	}
}

func TestCoinsSemFonteDeMinimo(t *testing.T) {
	e := newEnv(false, true)
	e.svc.coins = newMinCache(nil, e.clock.now)
	coins, err := e.svc.Coins(ctx)
	if err != nil || len(coins) != len(coinList) || coins[0].MinCents != 0 {
		t.Fatalf("moedas = %+v, %v", coins, err)
	}
}
