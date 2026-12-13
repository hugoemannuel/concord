package messagepurge

import (
	"errors"
	"testing"
	"time"
)

const alvo = "6f1c2b9e-3d4a-4f5b-8c7d-9e0f1a2b3c4d"

func TestScopeValidate(t *testing.T) {
	casos := []struct {
		nome  string
		scope Scope
		ok    bool
	}{
		{"tudo na última hora", Scope{Where: WhereAll, Since: Since1h}, true},
		{"todas as DMs desde sempre", Scope{Where: WhereDMs, Since: SinceAll}, true},
		{"uma DM em 7 dias", Scope{Where: WhereDM, TargetID: alvo, Since: Since7d}, true},
		{"um servidor em 30 dias", Scope{Where: WhereServer, TargetID: alvo, Since: Since30d}, true},
		{"onde vazio", Scope{Since: SinceAll}, false},
		{"quando desconhecido", Scope{Where: WhereAll, Since: "2d"}, false},
		{"DM sem alvo", Scope{Where: WhereDM, Since: SinceAll}, false},
		{"servidor com alvo que não é UUID", Scope{Where: WhereServer, TargetID: "abc", Since: SinceAll}, false},
		{"tudo com alvo", Scope{Where: WhereAll, TargetID: alvo, Since: SinceAll}, false},
	}
	for _, c := range casos {
		err := c.scope.Validate()
		if c.ok && err != nil {
			t.Errorf("%s: erro inesperado %v", c.nome, err)
		}
		if !c.ok && !errors.Is(err, ErrInvalidScope) {
			t.Errorf("%s: esperava ErrInvalidScope, veio %v", c.nome, err)
		}
	}
}

func TestScopeCutoff(t *testing.T) {
	now := time.Date(2026, 12, 13, 12, 0, 0, 0, time.UTC)
	casos := map[Since]time.Duration{
		Since1h: time.Hour, Since24h: 24 * time.Hour, Since7d: 168 * time.Hour, Since30d: 720 * time.Hour,
	}
	for since, d := range casos {
		got := Scope{Where: WhereAll, Since: since}.Cutoff(now)
		if got == nil || !got.Equal(now.Add(-d)) {
			t.Errorf("%s: corte = %v, want %v", since, got, now.Add(-d))
		}
	}
	if got := (Scope{Where: WhereAll, Since: SinceAll}).Cutoff(now); got != nil {
		t.Errorf("desde sempre: corte = %v, want nil", got)
	}
}
