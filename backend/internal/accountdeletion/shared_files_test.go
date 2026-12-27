package accountdeletion

import (
	"slices"
	"testing"
)

func TestDropSharedSoTiraImagemDePerfilEmUso(t *testing.T) {
	files := []File{{KindProfile, "a"}, {KindProfile, "b"}, {KindEntrance, "a"}}
	if got := profileIDs(files); !slices.Equal(got, []string{"a", "b"}) {
		t.Errorf("imagens de perfil = %v", got)
	}
	got := dropShared(files, []string{"a"})
	if want := []File{{KindProfile, "b"}, {KindEntrance, "a"}}; !slices.Equal(got, want) {
		t.Errorf("ficaram = %v, quer %v", got, want)
	}
}
