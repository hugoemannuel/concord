package plugin

import (
	"context"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

func TestCheckDecisionHosted(t *testing.T) {
	v3, v4, motivo := 3, 4, "engana as pessoas"
	com := func(st Status, review *int) Plugin {
		p := hosted("autor", st)
		p.ReviewVersion = review
		return p
	}
	casos := []struct {
		nome string
		p    Plugin
		d    Decision
		erro error
	}{
		{"aprova a versão vista", com(StatusPending, &v3), Decision{Status: StatusApproved, Version: &v3}, nil},
		{"aprova sem dizer a versão", com(StatusPending, &v3), Decision{Status: StatusApproved}, ErrVersionChanged},
		{"o autor pediu outra no meio", com(StatusPending, &v4), Decision{Status: StatusApproved, Version: &v3}, ErrVersionChanged},
		{"aprova sem pedido", com(StatusRejected, nil), Decision{Status: StatusApproved, Version: &v3}, ErrInvalidTransition},
		{"aprova rascunho", com(StatusDraft, nil), Decision{Status: StatusApproved, Version: &v3}, ErrInvalidTransition},
		{"aprova atualização", com(StatusApproved, &v4), Decision{Status: StatusApproved, Version: &v4}, nil},
		{"recusa atualização sem motivo", com(StatusApproved, &v4), Decision{Status: StatusRejected, Version: &v4}, nil},
		{"atualização trocada", com(StatusApproved, &v4), Decision{Status: StatusRejected, Version: &v3}, ErrVersionChanged},
		{"atualização vira rascunho", com(StatusApproved, &v4), Decision{Status: StatusDraft, Version: &v4}, ErrInvalidTransition},
		{"tira do ar rascunho", com(StatusDraft, nil), Decision{Status: StatusRemoved, Note: &motivo}, nil},
		{"tira do ar com atualização", com(StatusApproved, &v4), Decision{Status: StatusRemoved, Note: &motivo}, nil},
		{"tira do ar sem motivo", com(StatusDraft, nil), Decision{Status: StatusRemoved}, ErrNoteRequired},
		{"volta ao ar", com(StatusRemoved, nil), Decision{Status: StatusDraft}, nil},
		{"hospedado volta direto aprovado", com(StatusRemoved, nil), Decision{Status: StatusApproved, Version: &v3}, ErrInvalidTransition},
		{"de URL volta aprovado", Plugin{Source: SourceURL, Status: StatusRemoved}, Decision{Status: StatusApproved}, nil},
		{"de URL não vira rascunho", Plugin{Source: SourceURL, Status: StatusRemoved}, Decision{Status: StatusDraft}, ErrInvalidTransition},
		{"estado inventado", com(StatusPending, &v3), Decision{Status: "dono"}, ErrInvalidTransition},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			if err := checkDecision(c.p, c.d); !errors.Is(err, c.erro) {
				t.Fatalf("erro = %v, quer %v", err, c.erro)
			}
		})
	}
}

func TestTeamListsRefuseOthers(t *testing.T) {
	ctx := context.Background()
	st := &fakeStore{plugin: hosted("autor", StatusPending)}
	svc, _ := newSvc(st, nil)
	acoes := map[string]func(string) error{
		"fila":      func(u string) error { _, err := svc.Reviews.Queue(ctx, u); return err },
		"busca":     func(u string) error { _, err := svc.Reviews.Search(ctx, u, "@ana"); return err },
		"denúncias": func(u string) error { _, err := svc.Reports.Open(ctx, u); return err },
		"resolver":  func(u string) error { return svc.Reports.Resolve(ctx, u, plgID) },
	}
	for nome, acao := range acoes {
		if err := acao("autor"); !errors.Is(err, ErrForbidden) {
			t.Errorf("%s por quem não é do time: %v", nome, err)
		}
		if err := acao("tech"); err != nil {
			t.Errorf("%s pelo time: %v", nome, err)
		}
	}
}

func TestReportCreate(t *testing.T) {
	ok := ReportInput{Reason: "golpe"}
	casos := []struct {
		nome, quem string
		p          Plugin
		sees       bool
		in         ReportInput
		erro       error
	}{
		{"instalado no servidor da pessoa", "u1", hosted("autor", StatusDraft), true, ok, nil},
		{"na vitrine", "u1", hosted("autor", StatusApproved), false, ok, nil},
		{"que a pessoa não vê", "u1", hosted("autor", StatusDraft), false, ok, ErrNotFound},
		{"o próprio", "autor", hosted("autor", StatusApproved), true, ok, ErrOwnPlugin},
		{"motivo inventado", "u1", hosted("autor", StatusApproved), true, ReportInput{Reason: "feio"}, ErrInvalidReport},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			st := &fakeStore{plugin: c.p, sees: c.sees}
			svc, _ := newSvc(st, nil)
			if err := svc.Reports.Create(context.Background(), c.quem, plgID, c.in); !errors.Is(err, c.erro) {
				t.Fatalf("erro = %v, quer %v", err, c.erro)
			}
			if (len(st.did) == 1) != (c.erro == nil) {
				t.Fatalf("gravou: %v", st.did)
			}
		})
	}
}

func TestInstallHosted(t *testing.T) {
	com := func(st Status, link bool) Plugin {
		p := hosted("autor", st)
		p.LinkEnabled = link
		return p
	}
	casos := []struct {
		nome, quem string
		p          Plugin
		erro       error
	}{
		{"o autor, sem aprovação", "autor", com(StatusDraft, false), nil},
		{"outro, com o link", "outro", com(StatusDraft, true), nil},
		{"outro, sem o link", "outro", com(StatusDraft, false), ErrNotFound},
		{"outro, da vitrine", "outro", com(StatusApproved, false), nil},
		{"tirado do ar, nem o autor", "autor", com(StatusRemoved, true), ErrRemoved},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			svc, pub := newSvc(&fakeStore{plugin: c.p}, nil)
			if err := svc.Installs.Install(context.Background(), srvID, c.quem, plgID); !errors.Is(err, c.erro) {
				t.Fatalf("erro = %v, quer %v", err, c.erro)
			}
			if (len(pub.names()) == 1) != (c.erro == nil) {
				t.Fatalf("avisou: %v", pub.names())
			}
		})
	}
}

// Só entram os servidores em que a pessoa pode instalar.
func TestTargetsNeedManageServer(t *testing.T) {
	st := &fakeStore{targets: []Target{{ID: srvID, Name: "Turma"}}}
	for perr, quer := range map[error]int{nil: 1, permission.ErrMissingPermission: 0} {
		svc, _ := newSvc(st, perr)
		if got, err := svc.Installs.Targets(context.Background(), "u1", plgID); err != nil || got == nil || len(got) != quer {
			t.Errorf("%v: %v %v", perr, got, err)
		}
	}
}
