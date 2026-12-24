package retrospectiva

import "testing"

func TestTituloDoAno(t *testing.T) {
	const h = int64(3600)
	for _, tc := range []struct {
		name string
		f    facts
		want string
	}{
		{"sem nada, serve para qualquer um", facts{Days: 60}, "casa"},
		{"entrou ontem", facts{Days: 2, Messages: 3}, "novato"},
		{"entrou ontem e já fala muito", facts{Days: 5, Messages: 600}, "tagarela"},
		{"madrugada", facts{Days: 60, Slots: 40, NightSlots: 24, Messages: 200}, "coruja"},
		{"poucas aparições não fazem coruja", facts{Days: 60, Slots: 3, NightSlots: 3}, "casa"},
		{"de manhã cedo", facts{Days: 60, Slots: 40, MorningSlots: 20}, "galo"},
		{"fala muito", facts{Days: 60, Slots: 100, Messages: 2000, VoiceSeconds: 10 * h}, "tagarela"},
		{"mora na call", facts{Days: 60, Slots: 100, Messages: 200, VoiceSeconds: 300 * h}, "caracol"},
		{"lives", facts{Days: 60, Messages: 100, VoiceSeconds: 30 * h, LiveSeconds: 60 * h}, "raposa"},
		{"reage a tudo", facts{Days: 60, Messages: 60, ReactionsGiven: 400}, "polvo"},
		{"recebe muita reação", facts{Days: 60, Messages: 60, ReactionsReceived: 400}, "caramelo"},
		{"conhece todo mundo", facts{Days: 60, People: 60, VoiceSeconds: 10 * h}, "capivara"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got := titleFor(tc.f)
			if got.Key != tc.want {
				t.Errorf("título = %q, quer %q", got.Key, tc.want)
			}
			if got.Name == "" || got.Reason == "" {
				t.Errorf("título sem texto: %+v", got)
			}
		})
	}
}
