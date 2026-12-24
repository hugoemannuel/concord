package user

import (
	"context"
	"errors"
	"net/http"
	"testing"
)

func TestCleanProfileTiraSoOQueFoiPedido(t *testing.T) {
	env := newProfileEnv(t)
	url := func(s string) *string { return &s }
	u := env.repo.users[otherID]
	u.AvatarURL, u.BannerURL, u.Bio, u.StatusText = url("/a.png"), url("/b.png"), "bio", "nota"

	if err := env.h.CleanProfile(context.Background(), otherID, Cleanup{Avatar: true, StatusText: true}); err != nil {
		t.Fatal(err)
	}
	if u.AvatarURL != nil || u.StatusText != "" || u.BannerURL == nil || u.Bio != "bio" {
		t.Fatalf("perfil = %+v", u)
	}
	if len(env.events.published) == 0 {
		t.Fatal("os outros aparelhos não souberam")
	}
	if err := env.h.CleanProfile(context.Background(), otherID, Cleanup{Banner: true, Bio: true}); err != nil {
		t.Fatal(err)
	}
	if u.BannerURL != nil || u.Bio != "" {
		t.Fatalf("perfil = %+v", u)
	}
	for _, c := range []Cleanup{{Avatar: true}, {Banner: true}, {Bio: true}} {
		if err := env.h.CleanProfile(context.Background(), "sumiu", c); !errors.Is(err, ErrUserNotFound) {
			t.Fatalf("%+v: erro = %v", c, err)
		}
	}
}

func TestPerfilBanidoSomeParaOsOutros(t *testing.T) {
	env := newProfileEnv(t)
	path := "/api/users/" + otherID + "/profile"
	env.h.SetBanned(func(_ context.Context, id string) (bool, error) { return id == otherID, nil })
	if rec := env.do(t, http.MethodGet, path, nil, ""); rec.Code != http.StatusNotFound {
		t.Fatalf("banido = %d", rec.Code)
	}
	env.h.SetBanned(func(context.Context, string) (bool, error) { return false, nil })
	if rec := env.do(t, http.MethodGet, path, nil, ""); rec.Code != http.StatusOK {
		t.Fatalf("normal = %d", rec.Code)
	}
}
