package palpite

import (
	"errors"
	"strings"
	"testing"
)

func TestCanMove(t *testing.T) {
	cases := []struct {
		from, to Status
		want     bool
	}{
		{StatusOpen, StatusLocked, true},
		{StatusOpen, StatusCancelled, true},
		{StatusOpen, StatusResolved, false},
		{StatusLocked, StatusResolved, true},
		{StatusLocked, StatusCancelled, true},
		{StatusLocked, StatusOpen, false},
		{StatusResolved, StatusCancelled, false},
		{StatusCancelled, StatusResolved, false},
		{StatusOpen, StatusOpen, false},
	}
	for _, c := range cases {
		if got := CanMove(c.from, c.to); got != c.want {
			t.Errorf("CanMove(%s, %s) = %v", c.from, c.to, got)
		}
	}
}

func TestValidWindow(t *testing.T) {
	for _, s := range []int{60, 180, 300, 600} {
		if !ValidWindow(s) {
			t.Errorf("%d deveria valer", s)
		}
	}
	for _, s := range []int{0, -60, 59, 120, 601, 3600} {
		if ValidWindow(s) {
			t.Errorf("%d não deveria valer", s)
		}
	}
}

func TestValidText(t *testing.T) {
	ok := []struct{ q, a, b string }{
		{"Mugis ganha essa?", "Ganha", "Perde"},
		{strings.Repeat("é", 80), strings.Repeat("ã", 30), "b"},
	}
	for _, c := range ok {
		if err := ValidText(c.q, c.a, c.b); err != nil {
			t.Errorf("ValidText(%q, %q, %q) = %v", c.q, c.a, c.b, err)
		}
	}
	bad := []struct{ name, q, a, b string }{
		{"pergunta vazia", "", "Ganha", "Perde"},
		{"pergunta só espaço", "   ", "Ganha", "Perde"},
		{"opção vazia", "Ganha?", "", "Perde"},
		{"81 caracteres", strings.Repeat("a", 81), "Ganha", "Perde"},
		{"opção com 31", "Ganha?", strings.Repeat("a", 31), "Perde"},
		{"opções iguais", "Ganha?", "Ganha", "ganha "},
		{"invisível na pergunta", "Ganha​?", "Ganha", "Perde"},
		{"só invisível", "​​", "Ganha", "Perde"},
		{"controle na opção", "Ganha?", "Ga\nnha", "Perde"},
		{"direção na opção", "Ganha?", "‮Ganha", "Perde"},
	}
	for _, c := range bad {
		if err := ValidText(c.q, c.a, c.b); !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: ValidText = %v", c.name, err)
		}
	}
}

func TestBlockedReason(t *testing.T) {
	cases := []struct {
		acc  Account
		want string
	}{
		{Account{EmailVerified: true}, ""},
		{Account{IsBot: true, IsGuest: true}, BlockedBot},
		{Account{IsGuest: true, EmailVerified: true}, BlockedGuest},
		{Account{}, BlockedEmail},
	}
	for _, c := range cases {
		if got := blockedReason(c.acc); got != c.want {
			t.Errorf("blockedReason(%+v) = %q", c.acc, got)
		}
	}
	err := error(&NotEligibleError{Reason: BlockedGuest})
	if !errors.Is(err, ErrNotEligible) || BlockedReason(err) != BlockedGuest || BlockedReason(ErrClosed) != "" || err.Error() == "" {
		t.Fatal("NotEligibleError")
	}
}

func TestValidOption(t *testing.T) {
	if !ValidOption(OptionA) || !ValidOption(OptionB) || ValidOption("") || ValidOption("c") {
		t.Fatal("ValidOption")
	}
}
