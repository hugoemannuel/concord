package salinhasemjogo

import (
	"context"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/admin"
)

type fakeAdminStore struct {
	*memStore
	lastFilter AdminFilter
	deletedIDs []string
	detailErr  error
}

func (f *fakeAdminStore) AdminList(_ context.Context, filter AdminFilter) (AdminMatchPage, error) {
	f.lastFilter = filter
	items := []AdminMatchRow{}
	for _, m := range f.matches {
		if filter.Status != "" && m.Status != filter.Status {
			continue
		}
		if filter.Kind != "" && string(m.Kind) != filter.Kind {
			continue
		}
		items = append(items, AdminMatchRow{ID: m.ID, Kind: m.Kind, Status: m.Status, Game: m.Game})
	}
	return AdminMatchPage{Items: items}, nil
}

func (f *fakeAdminStore) AdminDetail(_ context.Context, id string) (AdminMatchDetail, error) {
	if f.detailErr != nil {
		return AdminMatchDetail{}, f.detailErr
	}
	m, seats, err := f.Get(context.Background(), id)
	if err != nil {
		return AdminMatchDetail{}, err
	}
	sv := []SeatView{}
	for _, s := range seats {
		sv = append(sv, SeatView{Side: s.Side, Position: s.Position, UserID: s.UserID, Placeholder: s.Placeholder})
	}
	return AdminMatchDetail{
		AdminMatchRow: AdminMatchRow{ID: m.ID, Kind: m.Kind, Status: m.Status, Game: m.Game, Server: ServerRef{ID: m.ServerID}},
		Seats:         sv,
	}, nil
}

func (f *fakeAdminStore) DeleteMatch(_ context.Context, id string) error {
	f.deletedIDs = append(f.deletedIDs, id)
	delete(f.matches, id)
	delete(f.seats, id)
	return nil
}

type fakePostRemover struct {
	counts  map[string]int
	deleted []string
}

func (f *fakePostRemover) CountPosts(_ context.Context, id string) (int, error) {
	return f.counts[id], nil
}

func (f *fakePostRemover) DeletePosts(_ context.Context, id string) (int, error) {
	f.deleted = append(f.deleted, id)
	n := f.counts[id]
	delete(f.counts, id)
	return n, nil
}

type fakeAudit struct {
	entries []admin.Entry
}

func (f *fakeAudit) Record(_ context.Context, e admin.Entry) error {
	f.entries = append(f.entries, e)
	return nil
}

func TestAdminServiceListNormalizesFilter(t *testing.T) {
	w := newWorld()
	w.publish(KindVagas, 5, 0)
	store := &fakeAdminStore{memStore: w.store}
	adm := NewAdminService(store, w.svc, nil, nil)

	_, err := adm.List(context.Background(), AdminFilter{Query: "  abc  ", Status: "invalido", Kind: "outro", Page: 0})
	if err != nil {
		t.Fatalf("List: %v", err)
	}
	if store.lastFilter.Query != "abc" || store.lastFilter.Status != "" || store.lastFilter.Kind != "" || store.lastFilter.Page != 1 {
		t.Fatalf("filtro inesperado: %+v", store.lastFilter)
	}

	_, err = adm.List(context.Background(), AdminFilter{Status: "open", Kind: "vagas", Page: 999})
	if err != nil {
		t.Fatalf("List: %v", err)
	}
	if store.lastFilter.Status != "open" || store.lastFilter.Kind != "vagas" || store.lastFilter.Page != maxAdminPage {
		t.Fatalf("filtro inesperado: %+v", store.lastFilter)
	}
}

func TestAdminServiceDetailIncludesPostCount(t *testing.T) {
	w := newWorld()
	m := w.publish(KindVagas, 5, 0)
	store := &fakeAdminStore{memStore: w.store}
	posts := &fakePostRemover{counts: map[string]int{m.ID: 4}}
	adm := NewAdminService(store, w.svc, posts, nil)

	d, err := adm.Detail(context.Background(), m.ID)
	if err != nil {
		t.Fatalf("Detail: %v", err)
	}
	if d.PostCount != 4 {
		t.Fatalf("esperava 4 posts, veio %d", d.PostCount)
	}
}

func TestAdminServiceCancelRequiresReasonAndAudits(t *testing.T) {
	w := newWorld()
	m := w.publish(KindVagas, 5, 0)
	store := &fakeAdminStore{memStore: w.store}
	posts := &fakePostRemover{counts: map[string]int{m.ID: 3}}
	audit := &fakeAudit{}
	adm := NewAdminService(store, w.svc, posts, audit)

	if _, err := adm.Cancel(context.Background(), "staff", m.ID, "   ", true); !errors.Is(err, ErrInvalidReason) {
		t.Fatalf("esperava ErrInvalidReason, veio %v", err)
	}

	res, err := adm.Cancel(context.Background(), "staff", m.ID, "conteúdo impróprio", true)
	if err != nil {
		t.Fatalf("Cancel: %v", err)
	}
	if !res.Changed || res.PostsDeleted != 3 {
		t.Fatalf("resultado inesperado: %+v", res)
	}
	got, _, _ := w.store.Get(context.Background(), m.ID)
	if got.Status != statusCancelled {
		t.Fatalf("esperava cancelled, veio %s", got.Status)
	}
	if len(audit.entries) != 1 || audit.entries[0].Action != ActionAdminCancel {
		t.Fatalf("auditoria inesperada: %+v", audit.entries)
	}
	if _, err := adm.Cancel(context.Background(), "staff", m.ID, "de novo", false); !errors.Is(err, ErrGone) {
		t.Fatalf("esperava ErrGone para partida já cancelada, veio %v", err)
	}
}

func TestAdminServiceDeleteCancelsDeletesPostsAndRecord(t *testing.T) {
	w := newWorld()
	m := w.publish(KindDuelo, 2, 0)
	if err := w.seat("bia", m.ID, SideB); err != nil {
		// aceita desafio primeiro
		if _, err := w.svc.AcceptChallenge(context.Background(), SeatInput{UserID: "bia", MatchID: m.ID, ServerID: "cla"}); err != nil {
			t.Fatalf("AcceptChallenge: %v", err)
		}
	}
	store := &fakeAdminStore{memStore: w.store}
	posts := &fakePostRemover{counts: map[string]int{m.ID: 2}}
	audit := &fakeAudit{}
	adm := NewAdminService(store, w.svc, posts, audit)

	res, err := adm.Delete(context.Background(), "staff", m.ID, "spam entre servidores")
	if err != nil {
		t.Fatalf("Delete: %v", err)
	}
	if !res.Changed || res.PostsDeleted != 2 {
		t.Fatalf("resultado inesperado: %+v", res)
	}
	if len(store.deletedIDs) != 1 || store.deletedIDs[0] != m.ID {
		t.Fatalf("não apagou a partida: %+v", store.deletedIDs)
	}
	if len(audit.entries) != 1 || audit.entries[0].Action != ActionAdminDelete {
		t.Fatalf("auditoria inesperada: %+v", audit.entries)
	}
}
