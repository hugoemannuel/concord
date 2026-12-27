package profilecopy

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

const (
	meID     = "11111111-1111-4111-8111-111111111111"
	anaID    = "22222222-2222-4222-8222-222222222222"
	botID    = "33333333-3333-4333-8333-333333333333"
	brokenID = "44444444-4444-4444-8444-444444444444"
	serverID = "55555555-5555-4555-8555-555555555555"
	closedID = "66666666-6666-4666-8666-666666666666"
)

type fakeProfiles struct{ applied []user.ProfileLook }

func (f *fakeProfiles) Profile(_ context.Context, _, userID string) (user.PublicProfile, error) {
	switch userID {
	case anaID:
		return ana(), nil
	case botID:
		return user.PublicProfile{ID: botID, IsBot: true}, nil
	case brokenID:
		return user.PublicProfile{}, errors.New("banco fora")
	}
	return user.PublicProfile{}, user.ErrUserNotFound
}

func (f *fakeProfiles) ApplyLook(_ context.Context, userID string, look user.ProfileLook) (*user.User, *string, error) {
	f.applied = append(f.applied, look)
	return &user.User{ID: userID, DisplayName: "Eu", Email: "eu@ex.com", BannerColor: look.BannerColor}, ptr("faixa-antiga"), nil
}

// fakeMembers: em serverID a Ana usa outra cor; closedID é um servidor em que eu não estou.
type fakeMembers struct{}

func (fakeMembers) Seen(_ context.Context, id, viewerID, _ string) (memberprofile.Overrides, error) {
	if id == closedID || viewerID != meID {
		return memberprofile.Overrides{}, memberprofile.ErrNotMember
	}
	return memberprofile.Overrides{BannerColor: ptr("#445566")}, nil
}

type fakeMedia struct{ removed []string }

func (m *fakeMedia) RemoveMediaURL(url *string) { m.removed = append(m.removed, text(url)) }

func copyFrom(body string) (*httptest.ResponseRecorder, *fakeProfiles, *fakeMedia) {
	gin.SetMode(gin.TestMode)
	profiles, media := &fakeProfiles{}, &fakeMedia{}
	router := gin.New()
	Routes(router.Group("/api"), NewHandler(NewService(profiles, fakeMembers{}), media), func(c *gin.Context) { c.Set("userID", meID) })
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodPost, "/api/users/me/profile/copy", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	router.ServeHTTP(rec, req)
	return rec, profiles, media
}

func TestCopyRespondeComAMinhaContaESoltaAFaixaAntiga(t *testing.T) {
	rec, profiles, media := copyFrom(`{"user_id":"` + anaID + `"}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body)
	}
	if body := rec.Body.String(); !strings.Contains(body, "eu@ex.com") || !strings.Contains(body, "#112233") {
		t.Errorf("resposta = %s", body)
	}
	if len(profiles.applied) != 1 || text(profiles.applied[0].NameplateURL) != "faixa-global" {
		t.Errorf("vestido = %+v", profiles.applied)
	}
	if len(media.removed) != 1 || media.removed[0] != "faixa-antiga" {
		t.Errorf("faixas soltas = %v", media.removed)
	}
}

func TestCopyDoPerfilNoServidor(t *testing.T) {
	rec, profiles, _ := copyFrom(`{"user_id":"` + anaID + `","server_id":"` + serverID + `"}`)
	if rec.Code != http.StatusOK || text(profiles.applied[0].BannerColor) != "#445566" {
		t.Fatalf("status = %d, vestido = %+v", rec.Code, profiles.applied)
	}
}

func TestCopyRecusado(t *testing.T) {
	cases := []struct {
		name, body string
		want       int
	}{
		{"sem corpo", ``, http.StatusBadRequest},
		{"sem a pessoa", `{}`, http.StatusBadRequest},
		{"pessoa inválida", `{"user_id":"x"}`, http.StatusBadRequest},
		{"servidor inválido", `{"user_id":"` + anaID + `","server_id":"x"}`, http.StatusBadRequest},
		{"o meu próprio", `{"user_id":"` + meID + `"}`, http.StatusBadRequest},
		{"de um bot", `{"user_id":"` + botID + `"}`, http.StatusBadRequest},
		{"de quem não existe", `{"user_id":"` + serverID + `"}`, http.StatusNotFound},
		{"de um servidor em que não estou", `{"user_id":"` + anaID + `","server_id":"` + closedID + `"}`, http.StatusForbidden},
		{"erro no banco", `{"user_id":"` + brokenID + `"}`, http.StatusInternalServerError},
	}
	for _, c := range cases {
		rec, profiles, media := copyFrom(c.body)
		if rec.Code != c.want {
			t.Errorf("%s: status = %d, quer %d", c.name, rec.Code, c.want)
		}
		if len(profiles.applied) != 0 || len(media.removed) != 0 {
			t.Errorf("%s: nada podia mudar", c.name)
		}
	}
}
