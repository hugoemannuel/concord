package usageobs

import (
	"regexp"
	"testing"
	"time"
)

func TestCatalogoSemRepetidoComOrigemEDataValidas(t *testing.T) {
	name := regexp.MustCompile(`^[a-z_]{3,30}$`)
	seen := map[string]bool{}
	for _, f := range catalog {
		if seen[f.Key] || !name.MatchString(f.Key) {
			t.Errorf("%q: nome repetido ou fora do padrão", f.Key)
		}
		seen[f.Key] = true
		switch f.Source {
		case FromDB, FromServer, FromApp, Unmeasured:
		default:
			t.Errorf("%s: origem %q", f.Key, f.Source)
		}
		if f.Since == "" {
			continue
		}
		if _, err := time.Parse(time.DateOnly, f.Since); err != nil {
			t.Errorf("%s: %v", f.Key, err)
		}
	}
}

// Uma função contada por duas origens somaria dobrado; sem nenhuma, daria
// "ninguém usa" para sempre.
func TestCadaFuncaoContadaTemExatamenteUmaOrigem(t *testing.T) {
	counted := map[string]Source{}
	add := func(key string, from Source) {
		if old, ok := counted[key]; ok && old != from {
			t.Errorf("%s: contada em %s e em %s", key, old, from)
		}
		counted[key] = from
	}
	for _, key := range routeFeatures {
		add(key, FromServer)
	}
	for _, key := range callFeatures {
		add(key, FromServer)
	}
	for _, d := range derivations {
		for _, key := range d.features {
			add(key, FromDB)
		}
	}
	for _, f := range catalog {
		got, ok := counted[f.Key]
		if f.Source == FromApp || f.Source == Unmeasured {
			if ok {
				t.Errorf("%s: é %s no catálogo, mas %s conta", f.Key, f.Source, got)
			}
			continue
		}
		if got != f.Source {
			t.Errorf("%s: é %q no catálogo e %q em quem conta", f.Key, f.Source, got)
		}
		delete(counted, f.Key)
	}
	for key, from := range counted {
		if byKey[key].Key == "" {
			t.Errorf("%s (%s): fora do catálogo", key, from)
		}
	}
}
