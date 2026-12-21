package boasvindas

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/permission"
)

var ctx = context.Background()

func TestSaveGravaAvisaERegistra(t *testing.T) {
	b := newBench(emptyConfig(), turma())
	in := Input{
		Enabled: true, Message: "Oi!", ChannelIDs: []string{"geral", "sumiu"}, Rules: []string{"Respeito"},
		Questions: []Question{{Text: "Joga?", Options: []Option{{Text: "Sim", RoleIDs: []string{"jogador", "apagado"}}}}},
	}
	view, err := b.svc.Save(ctx, "s1", "gil", in)
	if err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(view.ChannelIDs, []string{"geral"}) || !slices.Equal(view.Questions[0].Options[0].RoleIDs, []string{"jogador"}) {
		t.Errorf("canal ou cargo que não existe devia sair: %+v", view.Config)
	}
	if b.store.cfg.RoleSetters["jogador"] != "gil" || len(view.RoleProblems) != 0 {
		t.Errorf("quem pôs = %v, problemas = %v", b.store.cfg.RoleSetters, view.RoleProblems)
	}
	if want := []string{"config:s1", "perms:s1"}; !slices.Equal(b.pub.events, want) {
		t.Errorf("avisos = %v, quer %v", b.pub.events, want)
	}
	if len(b.audit.events) != 1 || b.audit.events[0].Action != audit.BoasVindasUpdate || b.audit.events[0].ActorID != "gil" {
		t.Fatalf("auditoria = %+v", b.audit.events)
	}

	// Trocar só a mensagem não mexe em quem pode o quê; salvar igual não registra.
	b.pub.events = nil
	in.Questions, in.Message = b.store.cfg.Questions, "Olá!"
	for range 2 {
		if _, err := b.svc.Save(ctx, "s1", "edu", in); err != nil {
			t.Fatal(err)
		}
	}
	if want := []string{"config:s1", "config:s1"}; !slices.Equal(b.pub.events, want) {
		t.Errorf("avisos = %v, quer %v", b.pub.events, want)
	}
	if len(b.audit.events) != 2 || b.audit.events[1].Changes[0].Field != "welcome_message" {
		t.Errorf("auditoria = %+v", b.audit.events[1:])
	}
}

func TestSavePedeNovoAceiteSoComRegrasLigadas(t *testing.T) {
	cases := []struct {
		name string
		in   Input
		want bool
	}{
		{"com regras", Input{Enabled: true, Rules: []string{"nova"}, AskAgain: true}, true},
		{"sem pedir", Input{Enabled: true, Rules: []string{"nova"}}, false},
		{"sem regras", Input{Enabled: true, Message: "oi", AskAgain: true}, false},
		{"desligada", Input{Rules: []string{"nova"}, AskAgain: true}, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			cfg := emptyConfig()
			cfg.Enabled, cfg.Rules = true, []string{"velha"}
			b := newBench(cfg, turma())
			if _, err := b.svc.Save(ctx, "s1", "dono", tc.in); err != nil {
				t.Fatal(err)
			}
			if b.store.askAgain != tc.want {
				t.Errorf("askAgain = %v, quer %v", b.store.askAgain, tc.want)
			}
			changes := b.audit.events[0].Changes
			if got := slices.ContainsFunc(changes, func(c audit.Change) bool { return c.Field == "rules_again" }); got != tc.want {
				t.Errorf("registro do novo aceite = %v, quer %v", got, tc.want)
			}
		})
	}
}

func TestSaveRecusa(t *testing.T) {
	b := newBench(emptyConfig(), turma())
	mod := Input{Questions: []Question{{Text: "q", Options: []Option{{Text: "a", RoleIDs: []string{"mod"}}}}}}
	if _, err := b.svc.Save(ctx, "s1", "dono", mod); !errors.Is(err, ErrRolePower) {
		t.Errorf("cargo de moderação: %v", err)
	}
	if _, err := b.svc.Save(ctx, "s1", "dono", Input{Enabled: true}); !errors.Is(err, ErrEmpty) {
		t.Errorf("vazia: %v", err)
	}
	if _, err := b.svc.Save(ctx, "s1", "fora", Input{}); !errors.Is(err, ErrNotMember) {
		t.Errorf("de fora: %v", err)
	}
	if len(b.pub.events)+len(b.audit.events) != 0 {
		t.Error("pedido recusado não avisa nem registra")
	}
}

func TestAdminConfigDizQueCargoParouDeSerDado(t *testing.T) {
	b := newBench(guia(), turma().WithRole("jogador", 1, permission.BanMembers))
	view, err := b.svc.AdminConfig(ctx, "s1")
	if err != nil || view.RoleProblems["jogador"] != ProblemPower || len(view.RoleProblems) != 1 {
		t.Errorf("AdminConfig = %+v, %v", view.RoleProblems, err)
	}
}

func TestAccept(t *testing.T) {
	cfg := guia()
	cfg.Rules, cfg.RulesVersion = []string{"Respeito"}, 3
	b := newBench(cfg, turma())
	if _, err := b.svc.Accept(ctx, "s1", "ana", 2); !errors.Is(err, ErrRulesChanged) {
		t.Errorf("versão antiga: %v", err)
	}
	if _, err := b.svc.Accept(ctx, "s1", "ana", 3); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(b.pub.events, []string{"member:ana"}) {
		t.Errorf("avisos = %v", b.pub.events)
	}
	if _, err := b.svc.Accept(ctx, "s1", "fora", 3); !errors.Is(err, ErrNotMember) {
		t.Errorf("de fora: %v", err)
	}
	b.store.cfg.Enabled = false
	if _, err := b.svc.Accept(ctx, "s1", "ana", 3); !errors.Is(err, ErrDisabled) {
		t.Errorf("desligada: %v", err)
	}
}

func TestAnswer(t *testing.T) {
	b := newBench(guia(), turma())
	b.store.result = RoleResult{RoleIDs: []string{"jogador"}, Added: []string{"jogador"}, Removed: []string{"alto"}}
	view, err := b.svc.Answer(ctx, "s1", "ana", Answers{"jogo": {"lol"}}, true)
	if err != nil || !view.Completed || !slices.Equal(b.store.change.grant, []string{"jogador"}) {
		t.Fatalf("Answer = %+v, %v; dar %v", view, err, b.store.change.grant)
	}
	if want := []string{"roles:ana", "access:ana", "member:ana"}; !slices.Equal(b.pub.events, want) {
		t.Errorf("avisos = %v, quer %v", b.pub.events, want)
	}
	if len(b.audit.events) != 2 || b.audit.events[0].Action != audit.MemberRoleAdd || b.audit.events[1].Action != audit.MemberRoleRemove || b.audit.events[0].ActorID != "" {
		t.Errorf("auditoria = %+v", b.audit.events)
	}

	// Sem mudança de cargo, o servidor não precisa saber.
	b.pub.events, b.store.result = nil, RoleResult{}
	if _, err := b.svc.Answer(ctx, "s1", "ana", Answers{"jogo": {"lol"}}, false); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(b.pub.events, []string{"member:ana"}) {
		t.Errorf("avisos = %v", b.pub.events)
	}
}

func TestAnswerSoDepoisDasRegras(t *testing.T) {
	cfg := guia()
	cfg.Rules = []string{"Respeito"}
	b := newBench(cfg, turma().WithUnaccepted("ana"))
	if _, err := b.svc.Answer(ctx, "s1", "ana", Answers{"jogo": {"lol"}}, true); !errors.Is(err, permission.ErrRulesPending) {
		t.Errorf("Answer = %v, quer ErrRulesPending: responder não pode dar cargo antes do aceite", err)
	}
	if _, err := b.svc.Answer(ctx, "s1", "gil", Answers{}, true); !errors.Is(err, ErrAnswerRequired) {
		t.Errorf("sem a obrigatória: %v", err)
	}
}

func TestViewDesligadaNaoMostraNada(t *testing.T) {
	cfg := guia()
	cfg.Enabled, cfg.Rules = false, []string{"segredo"}
	view, err := newBench(cfg, turma()).svc.View(ctx, "s1", "ana")
	if err != nil || view.Enabled || view.Show || len(view.Rules)+len(view.Questions) != 0 {
		t.Errorf("View = %+v, %v", view, err)
	}
}

type fakeBot struct{ sent []string }

func (f *fakeBot) Notify(_ context.Context, userID, text string) error {
	f.sent = append(f.sent, userID+"|"+text)
	return nil
}

type fixedName string

func (n fixedName) ServerName(context.Context, string) (string, error) { return string(n), nil }

func TestWarnOnce(t *testing.T) {
	b := newBench(guia(), turma())
	b.svc.RulesRefused("s1", "ana") // sem aviso ligado, nada acontece
	bot := &fakeBot{}
	b.svc.SetWarner(bot, fixedName("Turma"), "https://salinha.test/")
	for range 2 {
		if err := b.svc.warnOnce(ctx, "s1", "ana"); err != nil {
			t.Fatal(err)
		}
	}
	if len(bot.sent) != 1 || !strings.Contains(bot.sent[0], "Turma") || !strings.HasSuffix(bot.sent[0], "https://salinha.test/servers/s1") {
		t.Errorf("DMs = %q, quer uma só com o nome e o link", bot.sent)
	}
	b.store.warned, b.store.err = false, errors.New("banco fora")
	if err := b.svc.warnOnce(ctx, "s1", "ana"); err == nil || len(bot.sent) != 1 {
		t.Errorf("erro do banco: %v, DMs %d", err, len(bot.sent))
	}
}

func TestFalhaDoBancoSobe(t *testing.T) {
	b := newBench(guia(), turma())
	b.store.err = errors.New("banco fora")
	calls := map[string]func() error{
		"View":        func() error { _, err := b.svc.View(ctx, "s1", "ana"); return err },
		"Accept":      func() error { _, err := b.svc.Accept(ctx, "s1", "ana", 1); return err },
		"Answer":      func() error { _, err := b.svc.Answer(ctx, "s1", "ana", nil, false); return err },
		"AdminConfig": func() error { _, err := b.svc.AdminConfig(ctx, "s1"); return err },
		"Save":        func() error { _, err := b.svc.Save(ctx, "s1", "dono", Input{}); return err },
	}
	for name, call := range calls {
		if err := call(); !errors.Is(err, b.store.err) {
			t.Errorf("%s = %v, quer o erro do banco", name, err)
		}
	}
}
