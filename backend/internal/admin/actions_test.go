package admin

import (
	"context"
	"errors"
	"testing"
)

func newTestActions(target Target, owners *fakeOwners, rec *fakeRecorder) *Actions {
	return NewActions(&fakeAccounts{target: target}, ActionOwners{
		Emails: owners, Sessions: owners, Suspensions: owners, Founders: owners, Moderators: owners, Passwords: owners, TypingPhrases: owners, Castigos: owners,
	}, rec, NewTeam([]string{"eu", "colega"}))
}

func TestAcoesChamamODonoEGravamAuditoria(t *testing.T) {
	ctx := context.Background()
	tests := []struct {
		name   string
		run    func(a *Actions) (ActionResult, error)
		call   string
		action string
	}{
		{"confirmar e-mail", func(a *Actions) (ActionResult, error) { return a.ConfirmEmail(ctx, "eu", "ana") }, "email", ActionConfirmEmail},
		{"encerrar sessões", func(a *Actions) (ActionResult, error) { return a.EndSessions(ctx, "eu", "ana") }, "sessoes", ActionEndSessions},
		{"suspender", func(a *Actions) (ActionResult, error) { return a.Suspend(ctx, "eu", "ana", "spam") }, "suspender", ActionSuspend},
		{"reativar", func(a *Actions) (ActionResult, error) { return a.Reactivate(ctx, "eu", "ana") }, "reativar", ActionReactivate},
		{"dar fundador", func(a *Actions) (ActionResult, error) { return a.GrantFounder(ctx, "eu", "ana") }, "dar", ActionFounderGrant},
		{"tirar fundador", func(a *Actions) (ActionResult, error) { return a.RevokeFounder(ctx, "eu", "ana") }, "tirar", ActionFounderRevoke},
		{"dar moderador", func(a *Actions) (ActionResult, error) { return a.GrantModerator(ctx, "eu", "ana") }, "dar moderador", ActionModeratorGrant},
		{"tirar moderador", func(a *Actions) (ActionResult, error) { return a.RevokeModerator(ctx, "eu", "ana") }, "tirar moderador", ActionModeratorRevoke},
		{"resetar senha", func(a *Actions) (ActionResult, error) { return a.ResetPassword(ctx, "eu", "ana") }, "senha", ActionResetPassword},
		{"limpar a frase do digitando", func(a *Actions) (ActionResult, error) { return a.ClearTypingPhrase(ctx, "eu", "ana") }, "digitando", ActionClearTyping},
		{"remover castigo", func(a *Actions) (ActionResult, error) { return a.RemoveCastigo(ctx, "eu", "ana") }, "castigo", ActionRemoveCastigo},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			owners, rec := &fakeOwners{changed: true}, &fakeRecorder{}
			res, err := tt.run(newTestActions(Target{}, owners, rec))
			if err != nil || !res.Changed {
				t.Fatalf("resultado = %+v, %v", res, err)
			}
			if len(owners.calls) != 1 || owners.calls[0] != tt.call {
				t.Fatalf("donos chamados: %v, quer [%s]", owners.calls, tt.call)
			}
			if len(rec.entries) != 1 {
				t.Fatalf("auditoria: %d entradas", len(rec.entries))
			}
			e := rec.entries[0]
			if e.ActorID != "eu" || e.Action != tt.action || e.TargetType != TargetUser || e.TargetID != "ana" {
				t.Fatalf("entrada = %+v", e)
			}
		})
	}
}

func TestAcaoSemMudancaNaoGravaAuditoria(t *testing.T) {
	owners, rec := &fakeOwners{changed: false}, &fakeRecorder{}
	res, err := newTestActions(Target{}, owners, rec).Suspend(context.Background(), "eu", "ana", "")
	if err != nil || res.Changed || len(rec.entries) != 0 {
		t.Fatalf("res = %+v, %v, auditoria %v", res, err, rec.entries)
	}
}

func TestConfirmarEmailJaConfirmadoNaoChamaODono(t *testing.T) {
	owners, rec := &fakeOwners{}, &fakeRecorder{}
	res, err := newTestActions(Target{Verified: true}, owners, rec).ConfirmEmail(context.Background(), "eu", "ana")
	if err != nil || res.Changed || len(owners.calls) != 0 || len(rec.entries) != 0 {
		t.Fatalf("res = %+v, %v, donos %v", res, err, owners.calls)
	}
}

func TestTravasDasAcoes(t *testing.T) {
	ctx := context.Background()
	owners, rec := &fakeOwners{changed: true}, &fakeRecorder{}
	if _, err := newTestActions(Target{IsBot: true}, owners, rec).GrantFounder(ctx, "eu", "bot"); !errors.Is(err, ErrBot) {
		t.Fatalf("bot: %v", err)
	}
	for name, run := range map[string]func(a *Actions) (ActionResult, error){
		"sessões":   func(a *Actions) (ActionResult, error) { return a.EndSessions(ctx, "eu", "eu") },
		"suspender": func(a *Actions) (ActionResult, error) { return a.Suspend(ctx, "eu", "eu", "") },
		"tirar":     func(a *Actions) (ActionResult, error) { return a.RevokeFounder(ctx, "eu", "eu") },
		"senha":     func(a *Actions) (ActionResult, error) { return a.ResetPassword(ctx, "eu", "eu") },
	} {
		if _, err := run(newTestActions(Target{}, owners, rec)); !errors.Is(err, ErrSelf) {
			t.Errorf("%s na própria conta: %v", name, err)
		}
	}
	if len(owners.calls) != 0 || len(rec.entries) != 0 {
		t.Fatalf("trava deixou passar: donos %v, auditoria %v", owners.calls, rec.entries)
	}
	if _, err := newTestActions(Target{}, owners, rec).ConfirmEmail(ctx, "eu", "eu"); err != nil {
		t.Fatalf("confirmar o próprio e-mail (não destrutiva): %v", err)
	}
}

func TestAcaoSobreOTimeFicaMarcadaComMotivo(t *testing.T) {
	owners, rec := &fakeOwners{changed: true}, &fakeRecorder{}
	newTestActions(Target{}, owners, rec).Suspend(context.Background(), "eu", "colega", " conta invadida ")
	d := rec.entries[0].Detail
	if d["alvo_do_time"] != true || d["motivo"] != "conta invadida" {
		t.Fatalf("detalhe = %v", d)
	}
}

func TestErroDoDonoNaoGravaAuditoria(t *testing.T) {
	owners, rec := &fakeOwners{err: errBanco}, &fakeRecorder{}
	if _, err := newTestActions(Target{}, owners, rec).EndSessions(context.Background(), "eu", "ana"); !errors.Is(err, errBanco) {
		t.Fatalf("err = %v", err)
	}
	if len(rec.entries) != 0 {
		t.Fatal("gravou auditoria de ação que falhou")
	}
}

func TestFalhaDaAuditoriaNaoDesfazAAcao(t *testing.T) {
	owners, rec := &fakeOwners{changed: true}, &fakeRecorder{err: errBanco}
	res, err := newTestActions(Target{}, owners, rec).GrantFounder(context.Background(), "eu", "ana")
	if err != nil || !res.Changed {
		t.Fatalf("res = %+v, %v", res, err)
	}
}

func TestMotivoLongoRecusadoAntesDeAgir(t *testing.T) {
	owners, rec := &fakeOwners{changed: true}, &fakeRecorder{}
	long := make([]rune, maxReasonLen+1)
	for i := range long {
		long[i] = 'a'
	}
	if _, err := newTestActions(Target{}, owners, rec).Suspend(context.Background(), "eu", "ana", string(long)); !errors.Is(err, ErrInvalid) {
		t.Fatalf("err = %v", err)
	}
	if len(owners.calls) != 0 {
		t.Fatal("suspendeu com motivo inválido")
	}
}

// A senha provisória é conhecida de todo o time: numa conta do time ela
// abriria o próprio painel, então o reset não vale para elas (nem bot).
func TestResetarSenhaNaoValeParaContaDoTimeNemBot(t *testing.T) {
	ctx := context.Background()
	owners, rec := &fakeOwners{changed: true}, &fakeRecorder{}
	if _, err := newTestActions(Target{}, owners, rec).ResetPassword(ctx, "eu", "colega"); !errors.Is(err, ErrTeamTarget) {
		t.Fatalf("conta do time: %v", err)
	}
	if _, err := newTestActions(Target{IsBot: true}, owners, rec).ResetPassword(ctx, "eu", "bot"); !errors.Is(err, ErrBot) {
		t.Fatalf("bot: %v", err)
	}
	if len(owners.calls) != 0 || len(rec.entries) != 0 {
		t.Fatalf("trava deixou passar: donos %v, auditoria %v", owners.calls, rec.entries)
	}
	// As outras ações continuam valendo para conta do time.
	if _, err := newTestActions(Target{}, owners, rec).EndSessions(ctx, "eu", "colega"); err != nil {
		t.Fatalf("encerrar sessões de conta do time: %v", err)
	}
}

func TestResetarSenhaQueFalhaNaoGravaAuditoria(t *testing.T) {
	owners, rec := &fakeOwners{err: errBanco}, &fakeRecorder{}
	if _, err := newTestActions(Target{}, owners, rec).ResetPassword(context.Background(), "eu", "ana"); !errors.Is(err, errBanco) {
		t.Fatalf("err = %v", err)
	}
	if len(rec.entries) != 0 {
		t.Fatal("gravou auditoria de reset que falhou")
	}
}

// O time suspende e reativa o bot da comunidade; o resto (e os bots do sistema), não.
func TestBotDaComunidadeSoSuspendeEReativa(t *testing.T) {
	ctx := context.Background()
	community := Target{IsBot: true, CommunityBot: true}
	for name, tt := range map[string]struct {
		target Target
		run    func(a *Actions) (ActionResult, error)
		want   error
	}{
		"suspender":            {community, func(a *Actions) (ActionResult, error) { return a.Suspend(ctx, "eu", "bot", "spam") }, nil},
		"reativar":             {community, func(a *Actions) (ActionResult, error) { return a.Reactivate(ctx, "eu", "bot") }, nil},
		"resetar a senha":      {community, func(a *Actions) (ActionResult, error) { return a.ResetPassword(ctx, "eu", "bot") }, ErrBot},
		"dar fundador":         {community, func(a *Actions) (ActionResult, error) { return a.GrantFounder(ctx, "eu", "bot") }, ErrBot},
		"suspender o Maestro":  {Target{IsBot: true}, func(a *Actions) (ActionResult, error) { return a.Suspend(ctx, "eu", "bot", "") }, ErrBot},
		"suspender já apagado": {Target{IsBot: true, CommunityBot: true, Removed: true}, func(a *Actions) (ActionResult, error) { return a.Suspend(ctx, "eu", "bot", "") }, ErrRemoved},
	} {
		if _, err := tt.run(newTestActions(tt.target, &fakeOwners{changed: true}, &fakeRecorder{})); !errors.Is(err, tt.want) {
			t.Errorf("%s: %v; quer %v", name, err, tt.want)
		}
	}
}
