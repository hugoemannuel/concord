package admin

import (
	"context"
	"testing"
)

func TestDBAuditoriaGravaFiltraEPagina(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	ana, bia, alvo := insertUser(t, db, "ana"), insertUser(t, db, "bia"), insertUser(t, db, "alvo")
	log, repo := NewAuditLog(db), NewAuditRepository(db)
	action := "teste." + ana[:8]
	for i := range AuditPageSize + 2 {
		actor := ana
		if i%2 == 1 {
			actor = bia
		}
		if err := log.Record(ctx, Entry{ActorID: actor, Action: action, TargetType: TargetUser, TargetID: alvo, Detail: map[string]any{"i": i}}); err != nil {
			t.Fatal(err)
		}
	}
	if err := log.Record(ctx, Entry{ActorID: ana, Action: action, TargetType: "comunicado", TargetID: "nao-e-uuid"}); err != nil {
		t.Fatal(err)
	}

	page, err := repo.List(ctx, AuditFilter{Action: action})
	if err != nil {
		t.Fatal(err)
	}
	if len(page.Entries) != AuditPageSize || !page.HasMore {
		t.Fatalf("primeira página: %d entradas, has_more=%v", len(page.Entries), page.HasMore)
	}
	first := page.Entries[0]
	if first.TargetID != "nao-e-uuid" || first.TargetLabel != "" || first.Actor == nil || first.Actor.ID != ana {
		t.Fatalf("mais nova = %+v", first)
	}
	if page.Entries[1].TargetLabel == "" || page.Entries[1].TargetLabel[0] != '@' {
		t.Fatalf("rótulo do alvo = %q, quer o @", page.Entries[1].TargetLabel)
	}
	rest, _ := repo.List(ctx, AuditFilter{Action: action, Before: page.Entries[len(page.Entries)-1].ID})
	if len(rest.Entries) != 3 || rest.HasMore {
		t.Fatalf("segunda página: %d, has_more=%v", len(rest.Entries), rest.HasMore)
	}
	onlyBia, _ := repo.List(ctx, AuditFilter{Action: action, ActorID: bia})
	for _, e := range onlyBia.Entries {
		if e.Actor == nil || e.Actor.ID != bia {
			t.Fatalf("filtro por pessoa trouxe %+v", e.Actor)
		}
	}
	if len(onlyBia.Entries) != (AuditPageSize+2)/2 {
		t.Fatalf("bia: %d entradas", len(onlyBia.Entries))
	}

	exec(t, db, `DELETE FROM users WHERE id = $1`, bia)
	after, _ := repo.List(ctx, AuditFilter{Action: action})
	if after.Entries[1].Actor != nil {
		t.Fatalf("conta apagada ainda aparece como autor: %+v", after.Entries[1].Actor)
	}

	f, err := repo.Filters(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if !hasAction(f.Actions, action) {
		t.Fatalf("filtros sem a ação %s: %v", action, f.Actions)
	}
}

func hasAction(list []string, want string) bool {
	for _, a := range list {
		if a == want {
			return true
		}
	}
	return false
}
