package moderacao

import (
	"context"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

// praca: quem age é o "time" (do time) ou a "mod" (moderadora global).
type praca struct {
	target      DirectTarget
	targetErr   error
	active      *Punishment
	suspendErr  error
	reactivated int
	mails       []string
	audit       []string
}

func (p *praca) DirectTarget(context.Context, string) (DirectTarget, error) {
	return p.target, p.targetErr
}
func (p *praca) IsModerator(_ context.Context, id string) (bool, error) { return id == "mod", nil }
func (p *praca) Active(context.Context, string) (*Punishment, error)    { return p.active, nil }
func (p *praca) Punish(_ context.Context, n Punishment) (string, error) {
	p.active = &n
	return "p1", nil
}
func (p *praca) Suspend(context.Context, string) (bool, error) {
	if p.suspendErr == nil {
		p.target.Suspended = true
	}
	return p.suspendErr == nil, p.suspendErr
}
func (p *praca) Reactivate(context.Context, string) (bool, error) {
	p.reactivated++
	p.active, p.target.Suspended = nil, false
	return true, nil
}
func (p *praca) SendBan(id, reason, _ string) { p.mails = append(p.mails, id+"|"+reason) }
func (p *praca) Record(_ context.Context, actor, action, target string, _ map[string]any) error {
	p.audit = append(p.audit, actor+" "+action+" "+target)
	return nil
}

func (p *praca) direct() *Direct {
	return NewDirect(DirectDeps{Store: p, Accounts: p, Mail: p, Audit: p,
		Team: func(id string) bool { return strings.HasPrefix(id, "time") }, Now: func() time.Time { return agora }})
}

func TestModeradorSuspendeComPrazo(t *testing.T) {
	p := &praca{}
	quer(t, p.direct().Suspend(ctx, "mod", "ana", DirectSuspendInput{Minutes: 10, Reason: " spam "}), nil)
	if a := p.active; a == nil || a.Kind != Suspension || a.Reason != "spam" || !a.ByModerator || !a.EndsAt.Equal(agora.Add(10*time.Minute)) {
		t.Fatalf("punição = %+v", p.active)
	}
	if len(p.audit) != 1 || p.audit[0] != "mod moderacao.suspensao ana" {
		t.Fatalf("auditoria = %v", p.audit)
	}
	quer(t, p.direct().Suspend(ctx, "mod", "ana", DirectSuspendInput{Minutes: 11, Reason: "x"}), ErrInvalid)
	quer(t, p.direct().Suspend(ctx, "mod", "ana", DirectSuspendInput{Minutes: 10, Reason: " "}), ErrInvalid)
}

func TestModeradorBaneEReativa(t *testing.T) {
	p := &praca{}
	d := p.direct()
	quer(t, d.Ban(ctx, "mod", "ana", ""), ErrInvalid)
	quer(t, d.Reactivate(ctx, "mod", "ana"), ErrNotPunished)
	quer(t, d.Ban(ctx, "mod", "ana", "golpe"), nil)
	if p.active.Kind != Ban || p.active.EndsAt != nil || len(p.mails) != 1 {
		t.Fatalf("punição = %+v, e-mails %v", p.active, p.mails)
	}
	quer(t, d.Reactivate(ctx, "mod", "ana"), nil)
	if p.target.Suspended || len(p.audit) != 2 {
		t.Fatalf("não voltou: %+v %v", p.target, p.audit)
	}
}

func TestTravasDaPunicaoDireta(t *testing.T) {
	for _, c := range []struct {
		nome, actor, alvo string
		target            DirectTarget
		active            *Punishment
		quer              error
	}{
		{"a si mesmo", "mod", "mod", DirectTarget{}, nil, ErrSelf},
		{"do time", "mod", "time", DirectTarget{}, nil, ErrProtected},
		{"time contra time", "time", "time2", DirectTarget{}, nil, ErrProtected},
		{"bot", "time", "bot", DirectTarget{Untouchable: true}, nil, ErrProtected},
		{"moderador contra moderador", "mod", "mod2", DirectTarget{Moderator: true}, nil, ErrModerator},
		{"time contra moderador", "time", "mod2", DirectTarget{Moderator: true}, nil, nil},
		// Sem isso, 10 minutos de suspensão soltariam quem o time baniu.
		{"punida pelo time", "mod", "ana", DirectTarget{Suspended: true}, &Punishment{Kind: Ban}, ErrTeamPunished},
		{"suspensa pelo painel", "mod", "ana", DirectTarget{Suspended: true}, nil, ErrTeamPunished},
		{"punida por moderador", "mod", "ana", DirectTarget{Suspended: true}, &Punishment{ByModerator: true}, nil},
		{"time troca a do time", "time", "ana", DirectTarget{Suspended: true}, &Punishment{Kind: Ban}, nil},
	} {
		t.Run(c.nome, func(t *testing.T) {
			acts := map[string]func(d *Direct) error{
				"suspender": func(d *Direct) error {
					return d.Suspend(ctx, c.actor, c.alvo, DirectSuspendInput{Minutes: 60, Reason: "x"})
				},
				"banir": func(d *Direct) error { return d.Ban(ctx, c.actor, c.alvo, "x") },
			}
			if c.target.Suspended {
				acts["reativar"] = func(d *Direct) error { return d.Reactivate(ctx, c.actor, c.alvo) }
			}
			for nome, act := range acts {
				p := &praca{target: c.target, active: c.active}
				if err := act(p.direct()); !errors.Is(err, c.quer) || (c.quer == nil) != (err == nil) {
					t.Errorf("%s: %v, quer %v", nome, err, c.quer)
				}
				if c.quer != nil && (len(p.audit) > 0 || p.active != c.active || p.reactivated > 0) {
					t.Errorf("%s: a trava deixou passar", nome)
				}
			}
			p := &praca{target: c.target, active: c.active}
			st, err := p.direct().Status(ctx, c.actor, c.alvo)
			if err != nil || st.Blocked != refusalCode(c.quer) {
				t.Errorf("status = %+v (%v)", st, err)
			}
		})
	}
}

func TestFalhaAoSuspenderDesfazAPunicao(t *testing.T) {
	p := &praca{suspendErr: errors.New("banco")}
	quer(t, p.direct().Ban(ctx, "mod", "ana", "x"), p.suspendErr)
	if p.active != nil || len(p.audit) != 0 || len(p.mails) != 0 {
		t.Fatalf("sobrou punição: %+v", p)
	}
	// Quem já estava suspenso continua: desfazer soltaria a conta.
	p = &praca{suspendErr: errors.New("banco"), target: DirectTarget{Suspended: true}, active: &Punishment{ByModerator: true}}
	quer(t, p.direct().Ban(ctx, "mod", "ana", "x"), p.suspendErr)
	if p.reactivated != 0 {
		t.Fatal("soltou a conta")
	}
}

func TestRotasDaPunicaoDireta(t *testing.T) {
	alvo := "/users/" + denID
	for _, c := range []struct {
		nome, actor, method, path, body string
		status                          int
		contem                          string
	}{
		{"acesso do time", "time", "GET", "/access", "", 200, `{"can_punish":true,"can_grant":true}`},
		{"acesso da moderadora", "mod", "GET", "/access", "", 200, `{"can_punish":true,"can_grant":false}`},
		{"acesso de ninguém", "bia", "GET", "/access", "", 200, `{"can_punish":false,"can_grant":false}`},
		{"ninguém não vê", "bia", "GET", alvo, "", 404, "not_found"},
		{"ninguém não bane", "bia", "POST", alvo + "/ban", `{"reason":"x"}`, 404, "not_found"},
		{"vê", "mod", "GET", alvo, "", 200, `"blocked":""`},
		{"id torto", "mod", "GET", "/users/abc", "", 404, "not_found"},
		{"json torto", "mod", "POST", alvo + "/ban", "{", 400, "invalid_input"},
		{"suspende", "mod", "POST", alvo + "/suspend", `{"minutes":60,"reason":"x"}`, 204, ""},
		{"bane", "mod", "POST", alvo + "/ban", `{"reason":"x"}`, 204, ""},
		{"nada a reativar", "mod", "POST", alvo + "/reactivate", "", 409, "not_punished"},
	} {
		p := &praca{}
		gin.SetMode(gin.TestMode)
		r := gin.New()
		DirectRoutes(r.Group("/api"), NewDirectHandler(p.direct()), func(g *gin.Context) { g.Set("userID", c.actor) })
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, httptest.NewRequest(c.method, "/api/salinha/moderation"+c.path, strings.NewReader(c.body)))
		if rec.Code != c.status || !strings.Contains(rec.Body.String(), c.contem) {
			t.Errorf("%s: %d %s", c.nome, rec.Code, rec.Body)
		}
		if rec.Code == 404 && p.active != nil {
			t.Errorf("%s: puniu", c.nome)
		}
	}
}

type papelFake struct {
	changed bool
	err     error
	events  []string
}

func (f *papelFake) AddModerator(context.Context, string) (bool, error) { return f.changed, f.err }
func (f *papelFake) RemoveModerator(context.Context, string) (bool, error) {
	return f.changed, f.err
}
func (f *papelFake) PublishToUser(id, typ string, _ any) { f.events = append(f.events, id+" "+typ) }

func TestDarETirarOPapelAvisaAPessoaSoQuandoMuda(t *testing.T) {
	f := &papelFake{changed: true}
	m := NewModerators(f, f)
	for _, change := range []func(context.Context, string) (bool, error){m.GrantModerator, m.RevokeModerator} {
		if ok, err := change(ctx, "ana"); !ok || err != nil {
			t.Fatal(ok, err)
		}
	}
	f.changed = false
	if ok, _ := m.GrantModerator(ctx, "ana"); ok || len(f.events) != 2 || f.events[0] != "ana moderation:access" {
		t.Fatalf("eventos = %v", f.events)
	}
}
