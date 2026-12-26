package usageobs

import (
	"errors"
	"regexp"
	"slices"
	"time"
)

// Limites de um envio: acima deles é engano ou abuso, não uso.
const (
	maxMinutes = 24 * 60
	maxTimes   = 1000
	// maxAge: o app sem rede guarda a conta e manda depois; mais velho que isto
	// entra no dia mais antigo aceito.
	maxAge = 48 * time.Hour
)

var (
	platforms      = []string{"windows", "linux", "web", "android"}
	versionPattern = regexp.MustCompile(`^\d{1,4}\.\d{1,4}\.\d{1,4}$`)
)

// Report é o que o app manda de tempos em tempos: em que app a pessoa está,
// quantos minutos ela de fato usou e quantas vezes usou cada função da lista.
type Report struct {
	Platform   string `json:"platform"`
	AppVersion string `json:"app_version"`
	Minutes    int    `json:"minutes"`
	// AgeSeconds: há quanto tempo foi o último uso deste envio (o relógio do
	// aparelho pode estar errado, então o dia sai do relógio do servidor).
	AgeSeconds int            `json:"age_s"`
	Uses       map[string]int `json:"uses"`
}

// Validate confere o que não pode ser corrigido.
func (r Report) Validate() error {
	switch {
	case !slices.Contains(platforms, r.Platform):
		return errors.New("platform: windows, linux, web or android")
	case !versionPattern.MatchString(r.AppVersion):
		return errors.New("app_version: 1.2.3")
	case r.Minutes < 0 || r.Minutes > maxMinutes:
		return errors.New("minutes: 0 to 1440")
	case r.AgeSeconds < 0:
		return errors.New("age_s: 0 or more")
	}
	return nil
}

// known devolve só os usos da lista fechada que o app pode mandar. Nome de fora
// (app mais novo que o servidor, ou inventado) é ignorado, não recusa o envio.
func (r Report) known() map[string]int {
	uses := map[string]int{}
	for feature, times := range r.Uses {
		if fromApp(feature) && times > 0 {
			uses[feature] = min(times, maxTimes)
		}
	}
	return uses
}

// day: o dia de Brasília em que o uso aconteceu.
func (r Report) day(now time.Time) time.Time {
	return dayOf(now.Add(-min(time.Duration(r.AgeSeconds)*time.Second, maxAge)))
}
