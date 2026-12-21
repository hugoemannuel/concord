package admin

import (
	"context"
	"errors"
	"time"
)

var errBanco = errors.New("banco caiu")

type fakeCounts struct {
	calls int
	err   error
}

func (f *fakeCounts) Counts(context.Context, time.Time) (Overview, error) {
	f.calls++
	return Overview{Accounts: AccountCounts{Total: int64(f.calls)}}, f.err
}

type fakeLive struct{ online map[string]bool }

func (f fakeLive) OnlineCount() int        { return len(f.online) }
func (f fakeLive) IsOnline(id string) bool { return f.online[id] }
func (f fakeLive) CallCounts() CallCounts  { return CallCounts{Calls: 1, People: 3} }

type fakeAccounts struct {
	detail UserDetail
	target Target
	err    error
}

func (f *fakeAccounts) Search(_ context.Context, s search, page int) ([]UserRow, bool, error) {
	return []UserRow{{Person: Person{ID: "eu"}}, {Person: Person{ID: s.arg}}}, page == 1, f.err
}
func (f *fakeAccounts) Account(context.Context, string) (UserDetail, error) { return f.detail, f.err }
func (f *fakeAccounts) Target(context.Context, string) (Target, error)      { return f.target, f.err }
func (f *fakeAccounts) Servers(context.Context, string) ([]UserServer, int, error) {
	return []UserServer{{ID: "s1"}}, 7, nil
}
func (f *fakeAccounts) Badges(context.Context, string) ([]UserBadge, error) {
	return []UserBadge{{Category: "criador", Tier: 1}}, nil
}
func (f *fakeAccounts) LastDevice(context.Context, string) (*DeviceAccess, error) { return nil, nil }

// fakeOwners: os domínios donos das ações; changed diz o que cada um devolve.
type fakeOwners struct {
	calls   []string
	changed bool
	err     error
}

func (f *fakeOwners) did(name string) (bool, error) {
	f.calls = append(f.calls, name)
	return f.changed, f.err
}
func (f *fakeOwners) MarkEmailVerified(context.Context, string) error {
	_, err := f.did("email")
	return err
}
func (f *fakeOwners) RevokeAllSessions(context.Context, string) error {
	_, err := f.did("sessoes")
	return err
}
func (f *fakeOwners) Suspend(context.Context, string) (bool, error)       { return f.did("suspender") }
func (f *fakeOwners) Reactivate(context.Context, string) (bool, error)    { return f.did("reativar") }
func (f *fakeOwners) GrantFounder(context.Context, string) (bool, error)  { return f.did("dar") }
func (f *fakeOwners) RevokeFounder(context.Context, string) (bool, error) { return f.did("tirar") }
func (f *fakeOwners) ClearPhrase(context.Context, string) (bool, error)   { return f.did("digitando") }
func (f *fakeOwners) ResetPassword(context.Context, string) error {
	_, err := f.did("senha")
	return err
}

type fakeRecorder struct {
	entries []Entry
	err     error
}

func (f *fakeRecorder) Record(_ context.Context, e Entry) error {
	f.entries = append(f.entries, e)
	return f.err
}
