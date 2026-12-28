package user

import (
	"context"
	"errors"
	"testing"
	"time"
)

func TestForceChangeUsername(t *testing.T) {
	recent := accountNow.Add(-24 * time.Hour)
	tests := []struct {
		name        string
		userID      string
		input       string
		changedAt   *time.Time
		unique      bool
		want        string
		wantBefore  string
		wantChanged bool
		wantErr     error
	}{
		{"ignora cooldown e preserva username_changed_at", meID, "  ana_mod  ", &recent, false, "ana_mod", "ana", true, nil},
		{"sem alteração quando igual", meID, "ana", &recent, false, "ana", "ana", false, nil},
		{"muda apenas a caixa", meID, "ANA", nil, false, "ANA", "ana", true, nil},
		{"aceita 1 caractere pelo painel", meID, "  a  ", nil, false, "a", "ana", true, nil},
		{"aceita 2 caracteres pelo painel", meID, "ab", nil, false, "ab", "ana", true, nil},
		{"vazio é inválido", meID, "   ", nil, false, "", "", false, ErrInvalidAdminUsername},
		{"caractere inválido", meID, "a-b", nil, false, "", "", false, ErrInvalidAdminUsername},
		{"acima de 32 caracteres", meID, "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", nil, false, "", "", false, ErrInvalidAdminUsername},
		{"reservado", meID, "everyone", nil, false, "", "", false, ErrUsernameReserved},
		{"em uso por outra conta", meID, "BRUNO", nil, false, "", "", false, ErrUsernameTaken},
		{"corrida no UNIQUE", meID, "livre", nil, true, "", "", false, ErrUsernameTaken},
		{"conta inexistente", "sumiu", "livre", nil, false, "", "", false, errNoUser},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			svc, repo, events := newAccountEnv()
			repo.users[meID].UsernameChangedAt = tt.changedAt
			repo.uniqueErr = tt.unique
			u, before, changed, err := svc.ForceChangeUsername(context.Background(), tt.userID, tt.input)
			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("erro = %v, quer %v", err, tt.wantErr)
			}
			if tt.wantErr != nil {
				if len(events.published) != 0 {
					t.Error("não pode publicar quando falha")
				}
				return
			}
			if u.Username != tt.want || before != tt.wantBefore || changed != tt.wantChanged {
				t.Fatalf("got (%q, before=%q, changed=%v), quer (%q, %q, %v)", u.Username, before, changed, tt.want, tt.wantBefore, tt.wantChanged)
			}
			if tt.changedAt != nil && (repo.users[meID].UsernameChangedAt == nil || !repo.users[meID].UsernameChangedAt.Equal(*tt.changedAt)) {
				t.Fatalf("username_changed_at foi alterado: %v", repo.users[meID].UsernameChangedAt)
			}
			if tt.changedAt == nil && repo.users[meID].UsernameChangedAt != nil {
				t.Fatalf("username_changed_at não devia ser preenchido: %v", repo.users[meID].UsernameChangedAt)
			}
			if tt.wantChanged {
				if len(events.published) != 1 || events.published[0].Username != tt.want {
					t.Fatalf("eventos = %+v, quer [%q]", events.published, tt.want)
				}
			} else if len(events.published) != 0 {
				t.Fatalf("sem mudança não deve publicar: %+v", events.published)
			}
		})
	}
}

func TestForceChangeEmail(t *testing.T) {
	tests := []struct {
		name           string
		userID         string
		startVerified  bool
		input          string
		verified       bool
		unique         bool
		wantEmail      string
		wantBefore     string
		wantChanged    bool
		wantVerified   bool
		wantSendVerify bool
		wantErr        error
	}{
		{"novo e-mail já verificado", meID, true, " nova@x.com ", true, false, "nova@x.com", "ana@x.com", true, true, false, nil},
		{"novo e-mail pendente dispara verificação", meID, true, "nova@x.com", false, false, "nova@x.com", "ana@x.com", true, false, true, nil},
		{"só caixa com verified=false mantém confirmação e não reenvia", meID, true, "ANA@x.com", false, false, "ANA@x.com", "ana@x.com", true, true, false, nil},
		{"mesmo e-mail já verificado com verified=true não muda", meID, true, "ana@x.com", true, false, "ana@x.com", "ana@x.com", false, true, false, nil},
		{"mesmo e-mail já verificado com verified=false não muda", meID, true, "ana@x.com", false, false, "ana@x.com", "ana@x.com", false, true, false, nil},
		{"mesmo e-mail pendente com verified=false não muda", meID, false, "ana@x.com", false, false, "ana@x.com", "ana@x.com", false, false, false, nil},
		{"mesmo e-mail pendente com verified=true confirma", meID, false, "ana@x.com", true, false, "ana@x.com", "ana@x.com", true, true, false, nil},
		{"formato inválido", meID, true, "ana@", true, false, "", "", false, false, false, ErrInvalidEmail},
		{"de outra conta", meID, true, "BRUNO@x.com", true, false, "", "", false, false, false, ErrEmailTaken},
		{"corrida no UNIQUE", meID, true, "livre@x.com", true, true, "", "", false, false, false, ErrEmailTaken},
		{"conta inexistente", "sumiu", true, "livre@x.com", true, false, "", "", false, false, false, errNoUser},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			svc, repo, events := newAccountEnv()
			if !tt.startVerified {
				repo.users[meID].EmailVerifiedAt = nil
			}
			repo.uniqueErr = tt.unique
			u, before, changed, sendVerify, err := svc.ForceChangeEmail(context.Background(), tt.userID, tt.input, tt.verified)
			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("erro = %v, quer %v", err, tt.wantErr)
			}
			if tt.wantErr != nil {
				return
			}
			if u.Email != tt.wantEmail || before != tt.wantBefore || changed != tt.wantChanged || (u.EmailVerifiedAt != nil) != tt.wantVerified || sendVerify != tt.wantSendVerify {
				t.Fatalf("got (email=%q, before=%q, changed=%v, verified=%v, sendVerify=%v), quer (%q, %q, %v, %v, %v)",
					u.Email, before, changed, u.EmailVerifiedAt != nil, sendVerify,
					tt.wantEmail, tt.wantBefore, tt.wantChanged, tt.wantVerified, tt.wantSendVerify)
			}
			if len(events.published) != 0 {
				t.Error("trocar o e-mail não avisa os outros")
			}
		})
	}
}
