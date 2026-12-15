package admin

import (
	"errors"
	"strings"
	"testing"
)

func TestCheckTarget(t *testing.T) {
	tests := []struct {
		name        string
		target      Target
		self        bool
		destructive bool
		want        error
	}{
		{"conta comum", Target{}, false, true, nil},
		{"bot", Target{IsBot: true}, false, false, ErrBot},
		{"apagada", Target{Removed: true}, false, false, ErrRemoved},
		{"si mesmo, destrutiva", Target{}, true, true, ErrSelf},
		{"si mesmo, não destrutiva", Target{}, true, false, nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := checkTarget(tt.target, tt.self, tt.destructive); !errors.Is(got, tt.want) {
				t.Fatalf("checkTarget = %v, quer %v", got, tt.want)
			}
		})
	}
}

func TestSuspendReason(t *testing.T) {
	if got, err := suspendReason("  spam  "); err != nil || got != "spam" {
		t.Fatalf("suspendReason = %q, %v", got, err)
	}
	if _, err := suspendReason(strings.Repeat("é", maxReasonLen+1)); !errors.Is(err, ErrInvalid) {
		t.Fatalf("motivo longo: %v, quer ErrInvalid", err)
	}
}

func TestActionDetail(t *testing.T) {
	if d := actionDetail(false, ""); len(d) != 0 {
		t.Fatalf("sem nada: %v", d)
	}
	d := actionDetail(true, "spam")
	if d["alvo_do_time"] != true || d["motivo"] != "spam" {
		t.Fatalf("detalhe = %v", d)
	}
}
