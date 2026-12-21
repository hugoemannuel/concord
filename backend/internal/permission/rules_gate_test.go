package permission

import (
	"context"
	"errors"
	"net/http"
	"testing"
)

func gatedSnapshot() *Snapshot {
	return NewSnapshot("s1", "dono", DefaultEveryone).
		WithRole("adm", 2, Administrator).
		WithMember("dono").WithMember("ana").WithMember("bia").WithMember("adm", "adm").
		WithUnaccepted("ana").WithUnaccepted("adm").WithUnaccepted("dono").
		WithChannel("c1", ChannelText)
}

func TestRulesPending(t *testing.T) {
	snap := gatedSnapshot()
	for user, want := range map[string]bool{"ana": true, "bia": false, "adm": false, "dono": false, "fora": false} {
		if got := snap.RulesPending(user); got != want {
			t.Errorf("RulesPending(%s) = %v, quer %v", user, got, want)
		}
	}
	if !snap.CanView("c1", "ana") {
		t.Error("quem não aceitou as regras continua vendo o canal")
	}
}

func TestRequireDizQueFaltamAsRegras(t *testing.T) {
	s := NewService(&StaticStore{Snapshots: map[string]*Snapshot{"s1": gatedSnapshot()}})
	ctx := context.Background()
	err := s.Require(ctx, "s1", "ana", CreateInvite)
	if !errors.Is(err, ErrRulesPending) || !errors.Is(err, ErrMissingPermission) {
		t.Fatalf("Require = %v, quer ErrRulesPending (que é um ErrMissingPermission)", err)
	}
	if status, code, ok := HTTPError(err); status != http.StatusForbidden || code != "rules_pending" || !ok {
		t.Errorf("HTTPError = %d %q %v", status, code, ok)
	}
	if err := s.RequireChannel(ctx, "c1", "ana", SendMessages); !errors.Is(err, ErrRulesPending) {
		t.Errorf("RequireChannel = %v, quer ErrRulesPending", err)
	}
	if err := s.Require(ctx, "s1", "bia", BanMembers); errors.Is(err, ErrRulesPending) || !errors.Is(err, ErrMissingPermission) {
		t.Errorf("sem pendência: %v, quer só ErrMissingPermission", err)
	}
}

func TestChannelRefusalAvisaQuemFoiBarradoPelasRegras(t *testing.T) {
	s := NewService(&StaticStore{Snapshots: map[string]*Snapshot{"s1": gatedSnapshot()}})
	ctx := context.Background()
	if err := s.ChannelRefusal(ctx, "c1", "ana"); !errors.Is(err, ErrRulesPending) {
		t.Fatalf("sem ouvinte: %v", err)
	}
	var refused []string
	s.OnRulesRefused(func(serverID, userID string) { refused = append(refused, serverID+"/"+userID) })
	for user, want := range map[string]error{"ana": ErrRulesPending, "bia": ErrMissingPermission} {
		if err := s.ChannelRefusal(ctx, "c1", user); !errors.Is(err, want) {
			t.Errorf("ChannelRefusal(%s) = %v, quer %v", user, err, want)
		}
	}
	if err := s.ChannelRefusal(ctx, "sumiu", "ana"); err != ErrMissingPermission {
		t.Errorf("canal que não existe = %v", err)
	}
	if len(refused) != 1 || refused[0] != "s1/ana" {
		t.Errorf("avisados = %v, quer só a ana", refused)
	}
}
