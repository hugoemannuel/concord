package main

import (
	"testing"

	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/riotapi"
	"gin-quickstart/backend/internal/riot"
)

// O modo LoL liga com RIOT_API_KEY; o TFT, só com ela e RIOT_TFT_API_KEY
// (vincular a conta usa a chave do LoL).
func TestRiotResolversPorChave(t *testing.T) {
	cases := []struct {
		name     string
		lol, tft string
		want     []palpite.Mode
	}{
		{"sem chave nenhuma", "", "", nil},
		{"só a do TFT", "", "RGAPI-tft", nil},
		{"só a do LoL", "RGAPI-lol", "", []palpite.Mode{palpite.ModeLoL}},
		{"as duas iguais", "RGAPI-x", "RGAPI-x", []palpite.Mode{palpite.ModeLoL, palpite.ModeTFT}},
		{"as duas diferentes", "RGAPI-lol", "RGAPI-tft", []palpite.Mode{palpite.ModeLoL, palpite.ModeTFT}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			var client *riotapi.Client
			var api riot.API
			if c.lol != "" {
				client = riotapi.New(c.lol)
				api = client
			}
			lol := riot.NewService(nil, api, nil)
			got := riotResolvers(lol, client, c.lol, c.tft)
			if len(got) != len(c.want) {
				t.Fatalf("modos = %v, quer %v", got, c.want)
			}
			for _, m := range c.want {
				if got[m] == nil {
					t.Fatalf("sem o resolver de %s: %v", m, got)
				}
			}
		})
	}
}
