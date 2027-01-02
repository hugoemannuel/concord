package alert

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"
)

func TestCertificateRule(t *testing.T) {
	now := at(14, 0)
	day := 24 * time.Hour
	tests := []struct {
		name string
		left map[string]time.Duration // host sem entrada não responde
		want Level
		text string
	}{
		{"renovado", map[string]time.Duration{"app.x": 60 * day, "api.x": 40 * day}, LevelOK, ""},
		{"o que vence antes conta", map[string]time.Duration{"app.x": 60 * day, "api.x": 10 * day}, LevelWarning, "o certificado de api.x vence em 10 d:"},
		{"quase vencido", map[string]time.Duration{"app.x": 2 * day, "api.x": 40 * day}, LevelCritical, "o certificado de app.x vence em 2 d:"},
		{"vencido", map[string]time.Duration{"app.x": -time.Hour}, LevelCritical, "o certificado de app.x venceu e o app não abre:"},
		{"ninguém respondeu", nil, LevelUnknown, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			calls := 0
			rule, ok := CertificateRule([]string{"https://app.x", "https://api.x/caminho", "https://app.x/", "http://localhost:5173", ""},
				func(_ context.Context, host string) (time.Time, error) {
					calls++
					left, found := tt.left[host]
					if !found {
						return time.Time{}, errors.New("sem resposta")
					}
					return now.Add(left), nil
				})
			if !ok {
				t.Fatal("quer a regra com dois endereços https")
			}
			got := check(t, rule, now)
			if got.Level != tt.want || !strings.HasPrefix(got.Text, tt.text) {
				t.Errorf("leitura = %+v, quer %d com %q", got, tt.want, tt.text)
			}
			check(t, rule, now.Add(time.Minute))
			if calls != 2 {
				t.Errorf("conferiu %d vezes, quer uma por endereço por hora (mesmo sem resposta)", calls)
			}
		})
	}
	if _, ok := CertificateRule([]string{"http://localhost:5173"}, nil); ok {
		t.Error("sem https não há certificado para conferir")
	}
}
