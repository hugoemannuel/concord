package boasvindas

import (
	"context"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/role"
)

// fakeStore guarda uma configuração e uma pessoa em memória.
type fakeStore struct {
	cfg      Config
	member   *Member
	events   map[string]bool
	askAgain bool
	change   roleChange
	done     bool
	result   RoleResult
	warned   bool
	err      error
}

func (f *fakeStore) Config(context.Context, string) (Config, error) { return f.cfg, f.err }
func (f *fakeStore) SaveConfig(_ context.Context, _ string, cfg Config, askAgain bool) (Config, error) {
	old := f.cfg
	cfg.RulesVersion = old.RulesVersion
	if askAgain {
		cfg.RulesVersion++
	}
	f.cfg, f.askAgain = cfg, askAgain
	return old, f.err
}
func (f *fakeStore) Member(context.Context, string, string) (*Member, error) { return f.member, f.err }
func (f *fakeStore) Accept(_ context.Context, _, _ string, version int) (bool, error) {
	return version == f.cfg.RulesVersion, f.err
}
func (f *fakeStore) SaveAnswers(_ context.Context, _, _ string, answers Answers, done bool, change roleChange) (RoleResult, error) {
	f.member, f.change, f.done = &Member{Answers: answers, Completed: done}, change, done
	return f.result, f.err
}
func (f *fakeStore) EventRoles(context.Context, []string) (map[string]bool, error) {
	return f.events, f.err
}
func (f *fakeStore) Warn(context.Context, string, string) (bool, error) {
	first := !f.warned
	f.warned = true
	return first, f.err
}

// fakePub anota os avisos, na ordem.
type fakePub struct{ events []string }

func (p *fakePub) PublishBoasVindasConfig(serverID string) {
	p.events = append(p.events, "config:"+serverID)
}
func (p *fakePub) PublishBoasVindasMember(_, userID string) {
	p.events = append(p.events, "member:"+userID)
}
func (p *fakePub) PublishMemberRoles(e role.MemberRolesEvent) {
	p.events = append(p.events, "roles:"+e.UserID)
}
func (p *fakePub) PublishMemberAccessChanged(_, userID string) {
	p.events = append(p.events, "access:"+userID)
}
func (p *fakePub) PublishPermissionsChanged(serverID string) {
	p.events = append(p.events, "perms:"+serverID)
}

type fakeAudit struct{ events []audit.Event }

func (a *fakeAudit) Record(_ context.Context, e audit.Event) { a.events = append(a.events, e) }

type bench struct {
	svc   *Service
	store *fakeStore
	pub   *fakePub
	audit *fakeAudit
}

func newBench(cfg Config, snap *permission.Snapshot) *bench {
	b := &bench{store: &fakeStore{cfg: cfg, member: &Member{}}, pub: &fakePub{}, audit: &fakeAudit{}}
	perms := permission.NewService(&permission.StaticStore{Snapshots: map[string]*permission.Snapshot{"s1": snap}})
	b.svc = NewService(b.store, perms, b.pub)
	b.svc.SetAudit(b.audit)
	return b
}
