package badge

import "testing"

// Os badges da enquete do segundo turno (l, v22 e nulo) saíram: a Salinha não
// tem badge de partido nem de voto.
func TestCatalogoSemBadgesDeVoto(t *testing.T) {
	for _, c := range Catalog {
		switch c.Key {
		case "l", "v22", "nulo":
			t.Errorf("badge %q ainda está no catálogo", c.Key)
		}
	}
}
