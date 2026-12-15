package apoio

import (
	"context"
	"errors"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

// A aba Apoio do painel do time (ADR 0098): os apoiadores com nome e valor,
// só leitura e só para o time tech. É a única saída de valores de outras
// pessoas; a tela pública (View) continua sem eles.

// TeamPath: dentro de /api.
const TeamPath = "/admin/apoio"

// supportersLimit: teto da consulta (a campanha tem dezenas de apoiadores).
const supportersLimit = 2000

var ErrNotTeam = errors.New("só o time tech")

// Supporter: a soma aprovada de uma conta na campanha, como o time vê.
// Hidden: a pessoa desligou "aparecer nos ranks"; o time vê o nome mesmo
// assim, marcado.
type Supporter struct {
	UserID      string    `json:"user_id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name"`
	AvatarURL   string    `json:"avatar_url"`
	Position    int       `json:"position"`
	TotalCents  int       `json:"total_cents"`
	Donations   int       `json:"donations"`
	FirstAt     time.Time `json:"first_at"`
	LastAt      time.Time `json:"last_at"`
	Hidden      bool      `json:"hidden"`
}

// TeamReport: a campanha para o time. A campanha não tem meta de valor; o
// fim é EndsAt (APOIO_ATE).
type TeamReport struct {
	Campaign   string      `json:"campaign"`
	EndsAt     *time.Time  `json:"ends_at"`
	Closed     bool        `json:"closed"`
	ClosedAt   *time.Time  `json:"closed_at"`
	TotalCents int         `json:"total_cents"`
	Supporters []Supporter `json:"supporters"`
}

type teamStore interface {
	Supporters(ctx context.Context, campaign string, until *time.Time) ([]Supporter, error)
	ClosedAt(ctx context.Context, campaign string) (*time.Time, error)
}

type Team struct {
	store  teamStore
	endsAt *time.Time
	tech   map[string]bool
}

// NewTeam: endsAt é o APOIO_ATE (nil: sem data); techIDs, TECH_TEAM_USER_IDS.
func NewTeam(store teamStore, endsAt *time.Time, techIDs []string) *Team {
	tech := make(map[string]bool, len(techIDs))
	for _, id := range techIDs {
		tech[id] = true
	}
	return &Team{store: store, endsAt: endsAt, tech: tech}
}

// Report: os apoiadores na ordem do ranking (Rank), com a posição de cada um.
func (t *Team) Report(ctx context.Context, userID string) (TeamReport, error) {
	if !t.tech[userID] {
		return TeamReport{}, ErrNotTeam
	}
	closedAt, err := t.store.ClosedAt(ctx, CampaignKey)
	if err != nil {
		return TeamReport{}, err
	}
	list, err := t.store.Supporters(ctx, CampaignKey, t.endsAt)
	if err != nil {
		return TeamReport{}, err
	}
	r := TeamReport{Campaign: CampaignKey, EndsAt: t.endsAt, Closed: closedAt != nil, ClosedAt: closedAt, Supporters: numbered(list)}
	for _, s := range r.Supporters {
		r.TotalCents += s.TotalCents
	}
	return r, nil
}

// numbered ordena pela mesma regra do ranking público e numera.
func numbered(list []Supporter) []Supporter {
	totals := make([]Total, len(list))
	by := make(map[string]Supporter, len(list))
	for i, s := range list {
		totals[i] = Total{UserID: s.UserID, TotalCents: s.TotalCents, ReachedAt: s.LastAt}
		by[s.UserID] = s
	}
	out := make([]Supporter, 0, len(list))
	for i, tot := range Rank(totals) {
		s := by[tot.UserID]
		s.Position = i + 1
		out = append(out, s)
	}
	return out
}

type TeamHandler struct{ team *Team }

func NewTeamHandler(team *Team) *TeamHandler { return &TeamHandler{team: team} }

func (h *TeamHandler) Report(c *gin.Context) {
	r, err := h.team.Report(c.Request.Context(), c.GetString("userID"))
	switch {
	case errors.Is(err, ErrNotTeam):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error(), "code": "forbidden"})
	case err != nil:
		log.Printf("[apoio] relatório do time: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
	default:
		c.JSON(http.StatusOK, r)
	}
}

// TeamRoutes: GET /api/admin/apoio, depois do login.
func TeamRoutes(api *gin.RouterGroup, h *TeamHandler, authMiddleware gin.HandlerFunc) {
	api.GET(TeamPath, authMiddleware, h.Report)
}
