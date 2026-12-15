package apoio

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

type fakeTeamStore struct {
	list     []Supporter
	closedAt *time.Time
	until    *time.Time
	err      error
}

func (f *fakeTeamStore) Supporters(_ context.Context, campaign string, until *time.Time) ([]Supporter, error) {
	if campaign != CampaignKey {
		return nil, errors.New("campanha errada")
	}
	f.until = until
	return f.list, f.err
}

func (f *fakeTeamStore) ClosedAt(context.Context, string) (*time.Time, error) { return f.closedAt, nil }

// A posição segue a regra do ranking (soma, depois quem chegou antes), o
// total soma todo mundo e quem pediu para ficar oculto vem marcado, com nome.
func TestTeamReport(t *testing.T) {
	ends := t0.Add(24 * time.Hour)
	st := &fakeTeamStore{list: []Supporter{
		{UserID: "ana", Username: "ana", TotalCents: 2500, LastAt: t0.Add(3 * time.Minute)},
		{UserID: "bia", Username: "bia", TotalCents: 2500, LastAt: t0.Add(2 * time.Minute), Hidden: true},
		{UserID: "caio", Username: "caio", TotalCents: 9000, LastAt: t0},
	}}
	team := NewTeam(st, &ends, []string{"dev"})
	r, err := team.Report(context.Background(), "dev")
	if err != nil {
		t.Fatal(err)
	}
	order := []string{}
	for _, s := range r.Supporters {
		order = append(order, s.UserID)
		if s.Position != len(order) {
			t.Fatalf("%s na posição %d, quer %d", s.UserID, s.Position, len(order))
		}
	}
	if strings.Join(order, ",") != "caio,bia,ana" {
		t.Fatalf("ordem = %v", order)
	}
	if r.TotalCents != 14000 || r.Campaign != CampaignKey || r.EndsAt == nil || r.Closed {
		t.Fatalf("relatório = %+v", r)
	}
	if !r.Supporters[1].Hidden || r.Supporters[1].Username != "bia" {
		t.Fatalf("oculto = %+v, quer marcado e com nome (só o time vê)", r.Supporters[1])
	}
	if st.until == nil || !st.until.Equal(ends) {
		t.Fatalf("até = %v, quer o fim da campanha", st.until)
	}
}

func TestTeamReportSoOTime(t *testing.T) {
	team := NewTeam(&fakeTeamStore{}, nil, []string{"dev"})
	if _, err := team.Report(context.Background(), "ana"); !errors.Is(err, ErrNotTeam) {
		t.Fatalf("err = %v, quer ErrNotTeam", err)
	}
}

// Sem apoio nenhum, a lista sai vazia ([] no JSON) e a campanha fechada vem marcada.
func TestTeamReportVazioEFechado(t *testing.T) {
	closed := t0
	team := NewTeam(&fakeTeamStore{closedAt: &closed}, nil, []string{"dev"})
	r, err := team.Report(context.Background(), "dev")
	if err != nil || r.Supporters == nil || len(r.Supporters) != 0 || !r.Closed || r.ClosedAt == nil {
		t.Fatalf("relatório = %+v, %v", r, err)
	}
}

func teamDo(team *Team, userID string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", userID) }
	TeamRoutes(r.Group("/api"), NewTeamHandler(team), auth)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api"+TeamPath, nil))
	return w
}

func TestTeamHandler(t *testing.T) {
	st := &fakeTeamStore{list: []Supporter{{UserID: "ana", Username: "ana", TotalCents: 500}}}
	team := NewTeam(st, nil, []string{"dev"})
	if w := teamDo(team, "ana"); w.Code != http.StatusForbidden {
		t.Fatalf("quem não é do time = %d", w.Code)
	}
	w := teamDo(team, "dev")
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"total_cents":500`) || !strings.Contains(w.Body.String(), `"position":1`) {
		t.Fatalf("time = %d %s", w.Code, w.Body)
	}
	st.err = errors.New("banco fora")
	if w := teamDo(team, "dev"); w.Code != http.StatusInternalServerError {
		t.Fatalf("erro = %d", w.Code)
	}
}
