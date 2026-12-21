package serverprofile

import (
	"context"
	"errors"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/media"

	"github.com/google/uuid"
)

const (
	gifID    = "11111111-2222-4333-8444-555555555555"
	paradaID = "66666666-7777-4888-8999-000000000000"
)

func animatedService() (*Service, *fakeStore) {
	store := newFakeStore()
	s := newTestService(store, &fakePublisher{})
	s.SetStills(func(id string) bool { return id == gifID })
	return s, store
}

// Quem diz se anima é o servidor: o que o app manda não conta (o antigo nem manda).
func TestBannerAnimadoVemDoServidor(t *testing.T) {
	casos := map[string]struct {
		banner Art
		quer   bool
	}{
		"gif, app antigo":      {Art{Image: ImagePath + gifID}, true},
		"gif, app diz que não": {Art{Image: ImagePath + gifID, Animated: false}, true},
		"parada, app diz sim":  {Art{Image: ImagePath + paradaID, Animated: true}, false},
		"sem imagem":           {Art{Preset: "azul", Animated: true}, false},
		"cor livre":            {Art{Colors: []string{"#112233"}, Animated: true}, false},
	}
	for nome, c := range casos {
		t.Run(nome, func(t *testing.T) {
			s, store := animatedService()
			card, err := s.Update(context.Background(), "s1", "ana", Patch{Banner: &c.banner})
			if err != nil {
				t.Fatal(err)
			}
			if store.profiles["s1"].Banner.Animated != c.quer || card.Profile.Banner.Animated != c.quer {
				t.Errorf("animated = %v, quer %v", store.profiles["s1"].Banner.Animated, c.quer)
			}
		})
	}
}

func TestFaixaEFundoNaoAnimam(t *testing.T) {
	s, store := animatedService()
	gif := ImagePath + gifID
	for nome, patch := range map[string]Patch{"faixa": {Strip: &Art{Image: gif}}, "fundo": {Theme: &Theme{Image: gif}}} {
		if _, err := s.Update(context.Background(), "s1", "ana", patch); !errors.Is(err, ErrInvalidProfile) {
			t.Errorf("%s com imagem animada: %v", nome, err)
		}
	}
	if len(store.profiles) != 0 {
		t.Errorf("gravou: %+v", store.profiles)
	}
	parada := ImagePath + paradaID
	if _, err := s.Update(context.Background(), "s1", "ana", Patch{Strip: &Art{Image: parada, Animated: true}, Theme: &Theme{Image: parada}}); err != nil {
		t.Errorf("imagem parada: %v", err)
	}
	if store.profiles["s1"].Strip.Animated {
		t.Error("a faixa guardou animated")
	}
}

func TestStillFiles(t *testing.T) {
	files, err := media.NewStore(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	has := StillFiles(files)
	id := uuid.NewString()
	if has(id) || has("../segredo") {
		t.Error("achou o que não existe")
	}
	if _, _, err := files.Save(id, strings.NewReader("RIFF"), 1024); err != nil {
		t.Fatal(err)
	}
	if !has(id) {
		t.Error("não achou o quadro parado")
	}
}
