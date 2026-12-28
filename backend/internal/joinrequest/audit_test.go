package joinrequest

import (
	"context"
	"errors"
	"reflect"
	"testing"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/server"
)

type fakeAudit struct{ events []audit.Event }

func (f *fakeAudit) Record(_ context.Context, e audit.Event) { f.events = append(f.events, e) }

// setupAudit: um pedido pendente ("1", de "novo") e o registro de auditoria ligado.
func setupAudit() (fixture, *fakeAudit) {
	f, log := setup(), &fakeAudit{}
	f.svc.SetAudit(log)
	f.svc.Request(ctx, "srv", "novo")
	return f, log
}

func memberEvent(action audit.Action) audit.Event {
	return audit.Event{
		ServerID: "srv", ActorID: "admin", Action: action,
		TargetType: audit.TargetMember, TargetID: "novo",
	}
}

func TestAuditoriaDizQuemAceitouOuRecusou(t *testing.T) {
	cases := []struct {
		name    string
		resolve func(*Service) error
		want    audit.Action
	}{
		{"aceitar", func(s *Service) error { return s.Approve(ctx, "srv", "1", "admin") }, audit.JoinRequestApprove},
		{"recusar", func(s *Service) error { return s.Decline(ctx, "srv", "1", "admin") }, audit.JoinRequestDecline},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			f, log := setupAudit()
			if err := c.resolve(f.svc); err != nil {
				t.Fatal(err)
			}
			if want := []audit.Event{memberEvent(c.want)}; !reflect.DeepEqual(log.events, want) {
				t.Fatalf("registro = %+v, quer %+v", log.events, want)
			}
			// O segundo admin chegou tarde: não aparece como quem resolveu.
			if err := c.resolve(f.svc); !errors.Is(err, ErrNotPending) || len(log.events) != 1 {
				t.Fatalf("resolver de novo: err = %v, registros %d", err, len(log.events))
			}
		})
	}
}

func TestAuditoriaNaoRegistraEntradaQueNaoAconteceu(t *testing.T) {
	for name, admitErr := range map[string]error{"banido": server.ErrBanned, "falha": errors.New("banco caiu")} {
		t.Run(name, func(t *testing.T) {
			f, log := setupAudit()
			f.servers.admitErr = admitErr
			if err := f.svc.Approve(ctx, "srv", "1", "admin"); err == nil {
				t.Fatal("quer erro")
			}
			if len(log.events) != 0 {
				t.Fatalf("registro = %+v, quer vazio", log.events)
			}
		})
	}
}
