package plugin

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"sync"
	"testing"
)

func (p *pluginDB) hosted(t *testing.T, author string, perms ...string) Plugin {
	t.Helper()
	d := Draft{Source: SourceHosted, Name: "Enquete", Description: "d", HTML: "<p>v1</p>", Permissions: perms}
	pl, err := p.repo.Create(p.ctx, author, valid(t, d), 100)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = p.db.Exec(p.ctx, `DELETE FROM plugins WHERE id = $1`, pl.ID) })
	return pl
}

func (p *pluginDB) publish(t *testing.T, id, name string, perms ...string) Plugin {
	t.Helper()
	pl, err := p.repo.Publish(p.ctx, id, valid(t, Draft{Source: SourceHosted, Name: name, Description: "d", HTML: "<p>" + name + "</p>", Permissions: perms}))
	if err != nil {
		t.Fatal(err)
	}
	return pl
}

func (p *pluginDB) must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func (p *pluginDB) livePage(t *testing.T, id string) string {
	t.Helper()
	page, err := p.repo.LivePage(p.ctx, id)
	if errors.Is(err, ErrNotFound) {
		return ""
	}
	p.must(t, err)
	return page.HTML
}

// O caminho todo: rascunho no ar, aprovado preso à versão vista, atualização
// recusada e aprovada, tirado do ar e de volta.
func TestHostedLifecycle(t *testing.T) {
	p := newPluginDB(t)
	a, team := p.user(t), p.user(t)
	pl := p.hosted(t, a)
	if pl.Status != StatusDraft || pl.Version != 1 || pl.PanelURL != "/api/plugin-pages/"+pl.ID+"?v=1" {
		t.Fatalf("criado: %+v", pl)
	}
	if pl = p.publish(t, pl.ID, "dois"); pl.LiveVersion != 2 || pl.Name != "dois" || p.livePage(t, pl.ID) != "<p>dois</p>" {
		t.Fatalf("rascunho novo deveria valer na hora: %+v", pl)
	}
	p.must(t, p.repo.RequestListing(p.ctx, pl.ID))
	pl = p.publish(t, pl.ID, "tres")
	aprovado, err := p.review(pl.ID, StatusApproved, nil, team)
	p.must(t, err)
	if aprovado.LiveVersion != 2 || aprovado.Name != "dois" || aprovado.Version != 3 || aprovado.ReviewVersion != nil {
		t.Fatalf("aprovar põe no ar a versão pedida, não a última: %+v", aprovado)
	}
	if got := p.publish(t, pl.ID, "quatro", PermInternet); got.LiveVersion != 2 || got.Name != "dois" || len(got.Permissions) != 0 {
		t.Fatalf("versão nova de aprovado não pode ir ao ar sozinha: %+v", got)
	}
	p.must(t, p.repo.RequestListing(p.ctx, pl.ID))
	recusado, err := p.review(pl.ID, StatusRejected, nil, team)
	p.must(t, err)
	if recusado.Status != StatusApproved || recusado.LiveVersion != 2 {
		t.Fatalf("recusar a atualização não tira a antiga: %+v", recusado)
	}
	p.must(t, p.repo.RequestListing(p.ctx, pl.ID))
	atualizado, err := p.review(pl.ID, StatusApproved, nil, team)
	p.must(t, err)
	if atualizado.LiveVersion != 4 || !slices.Equal(atualizado.Permissions, []string{PermInternet}) {
		t.Fatalf("atualização aprovada: %+v", atualizado)
	}
	motivo := "golpe"
	if _, err := p.review(pl.ID, StatusRemoved, &motivo, team); err != nil {
		t.Fatal(err)
	}
	if p.livePage(t, pl.ID) != "" {
		t.Fatal("tirado do ar continuou abrindo")
	}
	if _, err := p.repo.Publish(p.ctx, pl.ID, valid(t, hostedDraft())); !errors.Is(err, ErrRemoved) {
		t.Fatalf("publicar tirado do ar: %v", err)
	}
	if _, err := p.review(pl.ID, StatusDraft, nil, team); err != nil {
		t.Fatal(err)
	}
	if p.livePage(t, pl.ID) == "" {
		t.Fatal("deveria ter voltado")
	}
}

// A decisão vale para a ficha que o time abriu: se o autor pediu outra versão no
// meio, nada muda.
func TestSetReviewDetectsRace(t *testing.T) {
	p := newPluginDB(t)
	a := p.user(t)
	pl := p.hosted(t, a)
	p.must(t, p.repo.RequestListing(p.ctx, pl.ID))
	vista, err := p.repo.Get(p.ctx, pl.ID)
	p.must(t, err)
	p.publish(t, pl.ID, "troca")
	p.must(t, p.repo.RequestListing(p.ctx, pl.ID))
	if _, err := p.repo.SetReview(p.ctx, vista, Decision{Status: StatusApproved}, a); !errors.Is(err, ErrVersionChanged) {
		t.Fatalf("aprovou o que não viu: %v", err)
	}
	if got, _ := p.repo.Get(p.ctx, pl.ID); got.Status != StatusPending {
		t.Fatalf("mudou: %+v", got)
	}
}

func TestVersionsKeepTenPlusLiveAndReview(t *testing.T) {
	p := newPluginDB(t)
	a := p.user(t)
	pl := p.hosted(t, a)
	p.must(t, p.repo.RequestListing(p.ctx, pl.ID))
	_, err := p.review(pl.ID, StatusApproved, nil, a)
	p.must(t, err)
	p.publish(t, pl.ID, "dois")
	p.must(t, p.repo.RequestListing(p.ctx, pl.ID))
	for i := range 14 {
		p.publish(t, pl.ID, fmt.Sprint("v", i))
	}
	list, err := p.repo.Versions(p.ctx, pl.ID)
	p.must(t, err)
	var got []int
	for _, v := range list {
		got = append(got, v.Version)
	}
	if !slices.Equal(got, []int{16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 2, 1}) {
		t.Fatalf("versões guardadas: %v", got)
	}
	if v, err := p.repo.VersionHTML(p.ctx, pl.ID, 1); err != nil || v.HTML != "<p>v1</p>" || v.Size != 9 {
		t.Fatalf("%+v %v", v, err)
	}
	if _, err := p.repo.VersionHTML(p.ctx, pl.ID, 5); !errors.Is(err, ErrNotFound) {
		t.Fatalf("versão apagada: %v", err)
	}
}

func TestPluginLimitPerAuthor(t *testing.T) {
	p := newPluginDB(t)
	a := p.user(t)
	var wg sync.WaitGroup
	errs := make([]error, 8)
	for i := range errs {
		wg.Go(func() { _, errs[i] = p.repo.Create(p.ctx, a, valid(t, hostedDraft()), 3) })
	}
	wg.Wait()
	recusados := 0
	for _, err := range errs {
		if errors.Is(err, ErrPluginLimit) {
			recusados++
		}
	}
	if list, _ := p.repo.ListByAuthor(p.ctx, a); len(list) != 3 || recusados != 5 {
		t.Fatalf("criou %d, recusou %d", len(list), recusados)
	}
}

// Instalado e não verificado: o app novo vê, o antigo não; tirado do ar ou com o
// autor suspenso, ninguém.
func TestListServerHosted(t *testing.T) {
	p := newPluginDB(t)
	s := p.scene(t)
	autor := p.user(t)
	pl := p.hosted(t, autor, PermContext, PermStorage)
	p.must(t, p.repo.Install(p.ctx, s.srv, pl.ID, s.a))
	conta := func(hosted bool) int {
		got, err := p.repo.ListServer(p.ctx, s.srv, s.b, hosted)
		p.must(t, err)
		return len(got)
	}
	if conta(true) != 2 || conta(false) != 1 {
		t.Fatalf("novo %d, antigo %d", conta(true), conta(false))
	}
	p.must(t, p.repo.SetEnabled(p.ctx, s.srv, s.b, pl.ID, Choice{Enabled: true, Permissions: []string{PermStorage, PermInternet}}))
	got, _ := p.repo.ListServer(p.ctx, s.srv, s.b, true)
	if !got[1].Enabled || !slices.Equal(got[1].Granted, []string{PermStorage}) {
		t.Fatalf("aceitou só o que a ficha pede: %+v", got[1])
	}
	p.must(t, p.repo.SetEnabled(p.ctx, s.srv, s.b, pl.ID, Choice{Enabled: true}))
	if got, _ := p.repo.ListServer(p.ctx, s.srv, s.b, true); len(got[1].Granted) != 1 {
		t.Fatalf("sem lista, mantém o aceito: %+v", got[1].Granted)
	}
	_, err := p.db.Exec(p.ctx, `UPDATE users SET suspended_at = NOW() WHERE id = $1`, autor)
	p.must(t, err)
	if conta(true) != 1 || p.livePage(t, pl.ID) != "" {
		t.Fatal("autor suspenso: o não verificado deveria sair do ar")
	}
}

func (p *pluginDB) write(srv, user, id, key, value string, personal bool, ifv *int64) (int64, error) {
	return p.repo.WriteEntry(p.ctx, Slot{PluginID: id, ServerID: srv, UserID: user, Key: key, Personal: personal}, Write{Value: []byte(value), IfVersion: ifv})
}

func TestStorageRoundTripAndIsolation(t *testing.T) {
	p := newPluginDB(t)
	s := p.scene(t)
	pl, outro := p.hosted(t, s.a, PermStorage), p.hosted(t, s.a, PermStorage)
	ler := func(id, user string, personal bool) string {
		e, err := p.repo.ReadEntry(p.ctx, Slot{PluginID: id, ServerID: s.srv, UserID: user, Key: "k", Personal: personal})
		p.must(t, err)
		return fmt.Sprintf("%s@%d", e.Value, e.Version)
	}
	for i, value := range []string{`1`, `{"é":"\u0000"}`} {
		if v, err := p.write(s.srv, s.b, pl.ID, "k", value, false, nil); err != nil || v != int64(i+1) {
			t.Fatalf("gravar %s: %d %v", value, v, err)
		}
	}
	_, err := p.write(s.srv, s.b, pl.ID, "k", `"meu"`, true, nil)
	p.must(t, err)
	casos := map[string][2]string{
		"do servidor, por outra pessoa": {ler(pl.ID, s.c, false), `{"é":"\u0000"}@2`},
		"da pessoa":                     {ler(pl.ID, s.b, true), `"meu"@1`},
		"da outra pessoa, vazio":        {ler(pl.ID, s.c, true), `null@0`},
		"de outro plugin, vazio":        {ler(outro.ID, s.b, false), `null@0`},
	}
	for nome, c := range casos {
		if c[0] != c[1] {
			t.Errorf("%s: %s, quer %s", nome, c[0], c[1])
		}
	}
	velha := int64(1)
	if _, err := p.write(s.srv, s.c, pl.ID, "k", `3`, false, &velha); !errors.Is(err, ErrStorageConflict) {
		t.Fatalf("gravou por cima sem saber: %v", err)
	}
	// Sair do servidor leva o que é da pessoa; desinstalar, tudo.
	_, err = p.db.Exec(p.ctx, `DELETE FROM server_members WHERE server_id = $1 AND user_id = $2`, s.srv, s.b)
	p.must(t, err)
	if ler(pl.ID, s.b, true) != "null@0" || ler(pl.ID, s.c, false) == "null@0" {
		t.Fatal("sair deveria apagar só o que é da pessoa")
	}
	p.must(t, p.repo.Uninstall(p.ctx, s.srv, pl.ID))
	if ler(pl.ID, s.c, false) != "null@0" {
		t.Fatal("desinstalar deveria apagar os dados")
	}
}

func TestStorageLimitsInDatabase(t *testing.T) {
	p := newPluginDB(t)
	s := p.scene(t)
	pl := p.hosted(t, s.a, PermStorage)
	cheio := `"` + strings.Repeat("a", MaxValueBytes-2) + `"`
	gravar := func(personal bool) (n int) {
		for ; n < 40; n++ {
			if _, err := p.write(s.srv, s.b, pl.ID, fmt.Sprint("k", n), cheio, personal, nil); err != nil {
				if !errors.Is(err, ErrStorageFull) {
					t.Fatal(err)
				}
				return n
			}
		}
		return n
	}
	if n := gravar(false); n != 15 {
		t.Fatalf("no servidor couberam %d valores de 64 KB", n)
	}
	if n := gravar(true); n != 1 {
		t.Fatalf("na pessoa couberam %d", n)
	}
	if _, err := p.write(s.srv, s.b, pl.ID, "k0", `1`, false, nil); err != nil {
		t.Fatalf("trocar por um menor deveria caber: %v", err)
	}
}

// Quem grava ao mesmo tempo com a versão lida não perde o voto de ninguém.
func TestStorageConcurrentWrites(t *testing.T) {
	p := newPluginDB(t)
	s := p.scene(t)
	pl := p.hosted(t, s.a, PermStorage)
	var wg sync.WaitGroup
	var mu sync.Mutex
	ok := 0
	zero := int64(0)
	for range 8 {
		wg.Go(func() {
			if _, err := p.write(s.srv, s.b, pl.ID, "k", `1`, false, &zero); err == nil {
				mu.Lock()
				ok++
				mu.Unlock()
			}
		})
	}
	wg.Wait()
	if ok != 1 {
		t.Fatalf("%d gravações passaram com a mesma versão", ok)
	}
}

func TestStorageAllowed(t *testing.T) {
	p := newPluginDB(t)
	s := p.scene(t)
	autor := p.user(t)
	p.member(t, s.srv, autor)
	com, sem := p.hosted(t, autor, PermStorage), p.hosted(t, autor)
	for _, id := range []string{com.ID, sem.ID} {
		p.must(t, p.repo.Install(p.ctx, s.srv, id, s.a))
		p.must(t, p.repo.SetEnabled(p.ctx, s.srv, s.b, id, Choice{Enabled: true, Permissions: []string{PermStorage}}))
		p.must(t, p.repo.SetEnabled(p.ctx, s.srv, s.c, id, Choice{Enabled: true, Permissions: []string{}}))
	}
	casos := []struct {
		nome, user, id string
		quer           bool
	}{
		{"ligou e aceitou", s.b, com.ID, true},
		{"ligou sem aceitar", s.c, com.ID, false},
		{"não ligou", s.a, com.ID, false},
		{"a ficha não pede", s.b, sem.ID, false},
		{"o autor testando", autor, sem.ID, true},
		{"autor do de URL não ganha armazenamento", s.a, s.pl.ID, false},
	}
	for _, c := range casos {
		if got, err := p.repo.StorageAllowed(p.ctx, s.srv, c.user, c.id); err != nil || got != c.quer {
			t.Errorf("%s: %v %v", c.nome, got, err)
		}
	}
}

func TestReportsInDatabase(t *testing.T) {
	p := newPluginDB(t)
	s := p.scene(t)
	in := ReportInput{Reason: "golpe", Details: "pede senha"}
	p.must(t, p.repo.CreateReport(p.ctx, s.pl, s.b, in))
	if err := p.repo.CreateReport(p.ctx, s.pl, s.b, in); !errors.Is(err, ErrAlreadyReported) {
		t.Fatalf("repetida: %v", err)
	}
	abertas := func() (n int) {
		list, err := p.repo.OpenReports(p.ctx)
		p.must(t, err)
		for _, r := range list {
			if r.PluginID == s.pl.ID && r.PluginName == "Placar" && r.Details == "pede senha" {
				n++
			}
		}
		return n
	}
	if abertas() != 1 {
		t.Fatalf("abertas: %d", abertas())
	}
	p.must(t, p.repo.ResolveReports(p.ctx, s.pl.ID, s.a))
	if abertas() != 0 {
		t.Fatal("deveria ter fechado")
	}
	p.must(t, p.repo.CreateReport(p.ctx, s.pl, s.b, in))
	for user, quer := range map[string]bool{s.b: true, p.user(t): false} {
		if got, err := p.repo.SeesPlugin(p.ctx, user, s.pl.ID); err != nil || got != quer {
			t.Errorf("vê o plugin: %v, quer %v (%v)", got, quer, err)
		}
	}
}

func TestTeamQueueAndSearch(t *testing.T) {
	p := newPluginDB(t)
	a := p.user(t)
	pl := p.hosted(t, a)
	fila := func() bool {
		list, err := p.repo.ReviewQueue(p.ctx)
		p.must(t, err)
		return findPlugin(list, pl.ID) != nil
	}
	if fila() {
		t.Fatal("rascunho na fila")
	}
	p.must(t, p.repo.RequestListing(p.ctx, pl.ID))
	if !fila() {
		t.Fatal("pedido fora da fila")
	}
	p.must(t, p.repo.CancelListing(p.ctx, pl.ID))
	if got, _ := p.repo.Get(p.ctx, pl.ID); fila() || got.Status != StatusDraft {
		t.Fatalf("cancelado: %+v", got)
	}
	p.must(t, p.repo.SetLink(p.ctx, pl.ID, true))
	achados, err := p.repo.Search(p.ctx, strings.ToUpper(pl.AuthorUsername))
	p.must(t, err)
	if len(achados) != 1 || !achados[0].LinkEnabled {
		t.Fatalf("busca pelo autor: %+v", achados)
	}
	p.must(t, p.repo.Delete(p.ctx, pl.ID))
	if _, err := p.repo.Get(p.ctx, pl.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("apagado: %v", err)
	}
}

func TestMemberServersTellsInstalled(t *testing.T) {
	p := newPluginDB(t)
	s := p.scene(t)
	for user, quer := range map[string]int{s.b: 1, p.user(t): 0} {
		got, err := p.repo.MemberServers(p.ctx, user, s.pl.ID)
		if err != nil || len(got) != quer || (quer == 1 && !got[0].Installed) {
			t.Errorf("%+v %v", got, err)
		}
	}
}
