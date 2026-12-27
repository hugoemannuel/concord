package user

import (
	"context"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/cosmetics"
	"gin-quickstart/backend/internal/namestyle"
	"gin-quickstart/backend/internal/profiletheme"
)

// ApplyLook do repositório falso: só a personalização muda.
func (r *fakeProfileRepo) ApplyLook(_ context.Context, id string, look ProfileLook) (*User, *string, error) {
	u, err := r.find(id)
	if err != nil {
		return nil, nil, err
	}
	u.BannerColor, u.NameStyle, u.ProfileTheme = look.BannerColor, look.NameStyle, look.ProfileTheme
	u.AvatarDecorationID, u.NameplateMode = look.AvatarDecorationID, nameplateModeOf(look)
	next := u.NameplateCustomURL
	if look.NameplateURL != nil {
		next = look.NameplateURL
	}
	return r.swap(id, &u.NameplateCustomURL, next)
}

const lookPlate = "/api/profile-media/55555555-5555-4555-8555-555555555555"

func sampleLook() ProfileLook {
	theme := profiletheme.Default()
	theme.Effect = "snow"
	return ProfileLook{
		BannerColor:        strPtr("#112233"),
		NameStyle:          namestyle.Style{Font: "default", Effect: "gradient", Colors: []string{"#ff0000", "#00ff00"}},
		ProfileTheme:       theme,
		NameplateURL:       strPtr(lookPlate),
		AvatarDecorationID: strPtr(snapDecoID),
	}
}

func TestNameplateModeOf(t *testing.T) {
	if got := nameplateModeOf(ProfileLook{}); got != cosmetics.ModeOff {
		t.Errorf("sem faixa = %q", got)
	}
	if got := nameplateModeOf(sampleLook()); got != cosmetics.ModeCustom {
		t.Errorf("com faixa = %q", got)
	}
}

func TestApplyLookAvisaTodoMundoEDevolveAFaixaQueSaiu(t *testing.T) {
	e := newProfileEnv(t)
	before := "/api/profile-media/66666666-6666-4666-8666-666666666666"
	e.repo.users[meID].NameplateCustomURL = &before

	u, old, err := e.h.service.ApplyLook(context.Background(), meID, sampleLook())
	if err != nil {
		t.Fatal(err)
	}
	if old == nil || *old != before {
		t.Errorf("faixa que saiu = %v, quer %s", old, before)
	}
	if u.NameplateURL == nil || *u.NameplateURL != lookPlate || *u.BannerColor != "#112233" {
		t.Errorf("perfil = %+v", u)
	}
	if len(e.events.published) != 1 {
		t.Errorf("avisos = %d, quer 1", len(e.events.published))
	}

	// De novo o mesmo visual: a faixa continua em uso, não há nada para apagar.
	if _, old, err = e.h.service.ApplyLook(context.Background(), meID, sampleLook()); err != nil || old != nil {
		t.Errorf("repetir: %v, %v", old, err)
	}
}

func TestApplyLookContaQueNaoExiste(t *testing.T) {
	e := newProfileEnv(t)
	if _, _, err := e.h.service.ApplyLook(context.Background(), "ninguem", sampleLook()); !errors.Is(err, ErrUserNotFound) {
		t.Fatalf("erro = %v", err)
	}
}
