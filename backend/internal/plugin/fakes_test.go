package plugin

import "context"

// store reúne o que as partes do pacote pedem, para os testes usarem um fake só.
type store interface {
	catalogStore
	authoringStore
	reviewStore
	reportStore
	installStore
	storageStore
	pageStore
}

func services(st store, perms PermissionChecker, pub Publisher) Services {
	team := NewTeam([]string{"tech"})
	return Services{
		Catalog: NewCatalog(st, team), Authoring: NewAuthoring(st, pub, team), Reviews: NewReviews(st, pub, team),
		Reports: NewReports(st, team), Installs: NewInstalls(st, perms, pub), Storage: NewStorage(st, perms, pub),
		Pages: NewPages(st, NewPreviews()),
	}
}

// fakeStore guarda uma ficha só e anota o que foi pedido.
type fakeStore struct {
	plugin      Plugin
	servers     []string
	targets     []Target
	serversErr  error
	calls       int
	filter      ListFilter
	created     bool
	draft       Draft
	getErr      error
	uninstalled bool
	// did: as mudanças do autor e do time, na ordem.
	did       []string
	page      Page
	pageErr   error
	allowed   bool
	sees      bool
	entry     Entry
	writeErr  error
	lastSlot  Slot
	lastWrite Write
}

func (f *fakeStore) Create(_ context.Context, _ string, d Draft, _ int) (Plugin, error) {
	f.draft = d
	f.calls++
	f.created = true
	return f.plugin, nil
}
func (f *fakeStore) Get(context.Context, string) (Plugin, error) {
	f.calls++
	return f.plugin, f.getErr
}
func (f *fakeStore) List(_ context.Context, filter ListFilter) ([]Plugin, error) {
	f.calls++
	f.filter = filter
	return nil, nil
}
func (f *fakeStore) ListByAuthor(context.Context, string) ([]Plugin, error) { return nil, nil }
func (f *fakeStore) SetReview(_ context.Context, _ Plugin, d Decision, _ string) (Plugin, error) {
	f.calls++
	f.plugin.Status = d.Status
	return f.plugin, nil
}
func (f *fakeStore) ReviewQueue(context.Context) ([]Plugin, error)         { return nil, nil }
func (f *fakeStore) Search(context.Context, string) ([]Plugin, error)      { return nil, nil }
func (f *fakeStore) Install(context.Context, string, string, string) error { f.calls++; return nil }
func (f *fakeStore) Uninstall(context.Context, string, string) error {
	f.calls++
	f.uninstalled = true
	return nil
}
func (f *fakeStore) ListServer(context.Context, string, string, bool) ([]ServerPlugin, error) {
	f.calls++
	return nil, nil
}
func (f *fakeStore) SetEnabled(context.Context, string, string, string, Choice) error {
	f.calls++
	return nil
}
func (f *fakeStore) MemberServers(context.Context, string, string) ([]Target, error) {
	return f.targets, nil
}
func (f *fakeStore) ServersWith(context.Context, string) ([]string, error) {
	return f.servers, f.serversErr
}
func (f *fakeStore) Publish(_ context.Context, _ string, d Draft) (Plugin, error) {
	f.draft = d
	f.did = append(f.did, "publicar")
	return f.plugin, nil
}
func (f *fakeStore) Versions(context.Context, string) ([]Version, error) { return nil, nil }
func (f *fakeStore) VersionHTML(_ context.Context, _ string, v int) (Version, error) {
	return Version{Version: v, HTML: "<p>oi</p>"}, nil
}
func (f *fakeStore) SetLink(context.Context, string, bool) error  { return f.do("link") }
func (f *fakeStore) RequestListing(context.Context, string) error { return f.do("pedir") }
func (f *fakeStore) CancelListing(context.Context, string) error  { return f.do("cancelar") }
func (f *fakeStore) Delete(context.Context, string) error         { return f.do("apagar") }
func (f *fakeStore) do(what string) error {
	f.did = append(f.did, what)
	return nil
}
func (f *fakeStore) LivePage(context.Context, string) (Page, error) { return f.page, f.pageErr }
func (f *fakeStore) SeesPlugin(context.Context, string, string) (bool, error) {
	return f.sees, nil
}
func (f *fakeStore) CreateReport(context.Context, Plugin, string, ReportInput) error {
	return f.do("denunciar")
}
func (f *fakeStore) OpenReports(context.Context) ([]Report, error)        { return nil, nil }
func (f *fakeStore) ResolveReports(context.Context, string, string) error { return f.do("resolver") }
func (f *fakeStore) StorageAllowed(context.Context, string, string, string) (bool, error) {
	return f.allowed, nil
}
func (f *fakeStore) ReadEntry(_ context.Context, s Slot) (Entry, error) {
	f.lastSlot = s
	return f.entry, nil
}
func (f *fakeStore) WriteEntry(_ context.Context, s Slot, w Write) (int64, error) {
	f.lastSlot, f.lastWrite = s, w
	return 1, f.writeErr
}
func (f *fakeStore) DeleteEntry(_ context.Context, s Slot) error {
	f.lastSlot = s
	return nil
}
