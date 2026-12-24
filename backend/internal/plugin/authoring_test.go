package plugin

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"testing"
)

const (
	srvID = "11111111-1111-4111-8111-111111111111"
	plgID = "22222222-2222-4222-8222-222222222222"
)

func hosted(author string, st Status) Plugin {
	return Plugin{ID: plgID, AuthorID: author, Source: SourceHosted, Status: st, Version: 3, LiveVersion: 3}
}

func hostedDraft() Draft {
	return Draft{Source: SourceHosted, Name: "Enquete", Description: "Vota aí", HTML: "<p>oi</p>", Permissions: []string{"armazenamento", "contexto"}}
}

func TestValidateDraftHosted(t *testing.T) {
	com := func(change func(*Draft)) Draft {
		d := hostedDraft()
		change(&d)
		return d
	}
	casos := []struct {
		nome string
		d    Draft
		erro error
	}{
		{"certo", hostedDraft(), nil},
		{"sem html", com(func(d *Draft) { d.HTML = "  \n" }), ErrInvalidHTML},
		{"html no limite", com(func(d *Draft) { d.HTML = strings.Repeat("a", MaxHTMLBytes) }), nil},
		{"html grande demais", com(func(d *Draft) { d.HTML = strings.Repeat("a", MaxHTMLBytes+1) }), ErrInvalidHTML},
		{"html com byte nulo", com(func(d *Draft) { d.HTML = "a\x00b" }), ErrInvalidHTML},
		{"permissão inventada", com(func(d *Draft) { d.Permissions = []string{"tudo"} }), ErrInvalidPermission},
		{"origem inventada", com(func(d *Draft) { d.Source = "ftp" }), ErrInvalidSource},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			got, err := ValidateDraft(c.d)
			if !errors.Is(err, c.erro) {
				t.Fatalf("erro = %v, quer %v", err, c.erro)
			}
			if err == nil && !reflect.DeepEqual(got.Permissions, []string{PermContext, PermStorage}) {
				t.Fatalf("permissões fora da ordem: %v", got.Permissions)
			}
		})
	}
}

// Cadastro por URL ignora html e permissões: a página é de fora.
func TestValidateDraftURLIgnoresHostedFields(t *testing.T) {
	d, err := ValidateDraft(Draft{Name: "P", Description: "d", PanelURL: "https://x.com", HTML: "<p>", Permissions: []string{"mensagens.ler"}})
	if err != nil || d.Source != SourceURL || d.HTML != "" || len(d.Permissions) != 0 {
		t.Fatalf("%+v %v", d, err)
	}
}

// Tudo que é do autor recusa os outros com "não existe", sem mexer em nada.
func TestAuthoringRefusesOthers(t *testing.T) {
	ctx := context.Background()
	st := &fakeStore{plugin: hosted("autor", StatusDraft)}
	svc, pub := newSvc(st, nil)
	a := svc.Authoring
	acoes := map[string]func(user, id string) error{
		"publicar": func(u, id string) error { _, err := a.Publish(ctx, u, id, hostedDraft()); return err },
		"versões":  func(u, id string) error { _, err := a.Versions(ctx, u, id); return err },
		"versão":   func(u, id string) error { _, err := a.Version(ctx, u, id, 1); return err },
		"link":     func(u, id string) error { _, err := a.SetLink(ctx, u, id, true); return err },
		"pedir":    func(u, id string) error { _, err := a.RequestListing(ctx, u, id); return err },
		"cancelar": func(u, id string) error { _, err := a.CancelListing(ctx, u, id); return err },
		"apagar":   func(u, id string) error { return a.Delete(ctx, u, id) },
	}
	for nome, acao := range acoes {
		if err := acao("outro", plgID); !errors.Is(err, ErrNotFound) {
			t.Errorf("%s por outra pessoa: %v", nome, err)
		}
		if err := acao("autor", "nao-e-uuid"); !errors.Is(err, ErrNotFound) {
			t.Errorf("%s com id inválido: %v", nome, err)
		}
	}
	if len(st.did) != 0 || len(pub.names()) != 0 {
		t.Fatalf("mexeu: %v %v", st.did, pub.names())
	}
	for nome, acao := range acoes {
		if err := acao("autor", plgID); err != nil {
			t.Errorf("%s pelo autor: %v", nome, err)
		}
	}
	if len(st.did) != 5 {
		t.Fatalf("mudanças do autor: %v", st.did)
	}
}

// O time lê as versões para revisar, mas não edita o plugin de ninguém.
func TestTeamReadsButDoesNotEdit(t *testing.T) {
	ctx := context.Background()
	st := &fakeStore{plugin: hosted("autor", StatusPending)}
	svc, _ := newSvc(st, nil)
	if v, err := svc.Authoring.Version(ctx, "tech", plgID, 3); err != nil || v.HTML == "" {
		t.Fatalf("time deveria ler: %+v %v", v, err)
	}
	if _, err := svc.Authoring.Publish(ctx, "tech", plgID, hostedDraft()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("time não deveria publicar: %v", err)
	}
}

func TestEditableStates(t *testing.T) {
	ctx := context.Background()
	casos := []struct {
		nome string
		p    Plugin
		erro error
	}{
		{"tirado do ar", hosted("autor", StatusRemoved), ErrRemoved},
		{"de URL", Plugin{AuthorID: "autor", Source: SourceURL, Status: StatusApproved}, ErrNotHosted},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			st := &fakeStore{plugin: c.p}
			svc, _ := newSvc(st, nil)
			if _, err := svc.Authoring.Publish(ctx, "autor", plgID, hostedDraft()); !errors.Is(err, c.erro) {
				t.Fatalf("publicar: %v", err)
			}
			if _, err := svc.Authoring.RequestListing(ctx, "autor", plgID); !errors.Is(err, c.erro) {
				t.Fatalf("pedir vitrine: %v", err)
			}
			if err := svc.Authoring.Delete(ctx, "autor", plgID); err != nil {
				t.Fatalf("o autor sempre pode apagar: %v", err)
			}
		})
	}
}

// Versão nova de um plugin fora da vitrine já vale nos servidores; de um
// aprovado, ninguém é avisado, porque quem usa continua na aprovada.
func TestPublishNotifiesOnlyWhenLive(t *testing.T) {
	for st, quer := range map[Status][]string{StatusDraft: {"server:s1"}, StatusApproved: nil} {
		store := &fakeStore{plugin: hosted("autor", st), servers: []string{"s1"}}
		svc, pub := newSvc(store, nil)
		if _, err := svc.Authoring.Publish(context.Background(), "autor", plgID, hostedDraft()); err != nil {
			t.Fatal(err)
		}
		if got := pub.names(); !reflect.DeepEqual(got, quer) {
			t.Errorf("%s: avisou %v, quer %v", st, got, quer)
		}
	}
}

func TestCatalogGet(t *testing.T) {
	nota := "segredo do time"
	com := func(change func(*Plugin)) Plugin {
		p := hosted("autor", StatusDraft)
		p.ReviewNote = &nota
		change(&p)
		return p
	}
	casos := []struct {
		nome, quem string
		p          Plugin
		ve, comTal bool
	}{
		{"autor vê o rascunho", "autor", com(func(*Plugin) {}), true, true},
		{"time vê o rascunho", "tech", com(func(*Plugin) {}), true, true},
		{"outro não vê o rascunho", "outro", com(func(*Plugin) {}), false, false},
		{"outro com o link", "outro", com(func(p *Plugin) { p.LinkEnabled = true }), true, false},
		{"outro na vitrine", "outro", com(func(p *Plugin) { p.Status = StatusApproved }), true, false},
		{"tirado do ar some, mesmo com link", "outro", com(func(p *Plugin) { p.Status, p.LinkEnabled = StatusRemoved, true }), false, false},
		{"autor suspenso some", "outro", com(func(p *Plugin) { p.LinkEnabled, p.AuthorSuspended = true, true }), false, false},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			svc, _ := newSvc(&fakeStore{plugin: c.p}, nil)
			got, err := svc.Catalog.Get(context.Background(), c.quem, plgID)
			if c.ve != (err == nil) {
				t.Fatalf("erro = %v", err)
			}
			if c.ve && (got.ReviewNote != nil) != c.comTal {
				t.Fatalf("recado do time: %v", got.ReviewNote)
			}
		})
	}
}

// App novo (hosted=1) vê só aprovados, até o time: a revisão tem tela própria.
func TestCatalogListHostedIsTheShowcase(t *testing.T) {
	st := &fakeStore{}
	svc, _ := newSvc(st, nil)
	if _, err := svc.Catalog.List(context.Background(), "tech", true); err != nil {
		t.Fatal(err)
	}
	if st.filter != (ListFilter{Hosted: true}) {
		t.Fatalf("filtro: %+v", st.filter)
	}
}
