package relationship

import "testing"

func TestLinkedSoComVinculoConhecido(t *testing.T) {
	cases := map[Kind]bool{Self: true, Friend: true, SharedServer: true, OfficialServer: false, None: false, "": false}
	for k, want := range cases {
		if got := k.Linked(); got != want {
			t.Errorf("%q.Linked() = %v, quer %v", k, got, want)
		}
	}
}

// Quem só divide o oficial aparece com o @ (é por ele que se pede amizade), mas
// continua sem vínculo para o resto.
func TestShowsUsername(t *testing.T) {
	cases := map[Kind]bool{Self: true, Friend: true, SharedServer: true, OfficialServer: true, None: false, "": false}
	for k, want := range cases {
		if got := k.ShowsUsername(); got != want {
			t.Errorf("%q.ShowsUsername() = %v, quer %v", k, got, want)
		}
	}
}
