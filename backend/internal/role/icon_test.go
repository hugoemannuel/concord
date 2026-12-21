package role

import (
	"context"
	"errors"
	"reflect"
	"testing"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/audit/audittest"
	"gin-quickstart/backend/internal/permission"
)

func (f *fakeStore) SetIcon(_ context.Context, _ string, roleID string, icon Icon) (*Role, *string, error) {
	r, ok := f.snap.Roles[roleID]
	if !ok {
		return nil, nil, ErrRoleNotFound
	}
	old := r.IconURL
	r.IconURL, r.IconEmoji = icon.URL, icon.Emoji
	f.snap.Roles[roleID] = r
	return &r, old, nil
}

type removedFiles struct {
	names []string
	err   error
}

func (f *removedFiles) Remove(name string) error {
	f.names = append(f.names, name)
	return f.err
}

func setupIcons() (*Service, *fakeStore, *recorder, *removedFiles) {
	s, f, rec := setup()
	files := &removedFiles{}
	s.SetIconFiles(files)
	return s, f, rec, files
}

func TestSetIconQuemPode(t *testing.T) {
	cases := []struct {
		name, actor, role string
		want              error
	}{
		{"cargo abaixo do seu", "gerente", "vip", nil},
		{"o próprio cargo mais alto", "gerente", "gerente", ErrRoleHierarchy},
		{"cargo acima", "gerente", "admin", ErrRoleHierarchy},
		{"o dono, qualquer cargo", "dono", "admin", nil},
		{"o @everyone não tem ícone", "dono", "everyone", ErrEveryoneRole},
		{"sem Gerenciar cargos", "ana", "vip", permission.ErrMissingPermission},
		{"de fora do servidor", "zeca", "vip", permission.ErrNotMember},
		{"cargo que não existe", "dono", "nada", ErrRoleNotFound},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			s, f, rec, _ := setupIcons()
			_, err := s.SetIcon(ctx, "s1", tc.actor, tc.role, Icon{Emoji: ptr("🔥")})
			if !errors.Is(err, tc.want) {
				t.Fatalf("err = %v, quer %v", err, tc.want)
			}
			changed := f.snap.Roles[tc.role].IconEmoji != nil
			if changed != (tc.want == nil) || (len(rec.events) == 1) != (tc.want == nil) {
				t.Errorf("mudou = %v, eventos = %v", changed, rec.events)
			}
		})
	}
}

func TestSetIconApagaAImagemAntiga(t *testing.T) {
	s, f, rec, files := setupIcons()
	for _, icon := range []Icon{
		{URL: ptr(IconPath + "um")},
		{URL: ptr(IconPath + "dois")}, // trocar apaga "um"
		{Emoji: ptr("🎨")},             // virar emoji apaga "dois"
		{},                            // tirar o emoji não tem arquivo para apagar
	} {
		if _, err := s.SetIcon(ctx, "s1", "gerente", "vip", icon); err != nil {
			t.Fatal(err)
		}
	}
	if !reflect.DeepEqual(files.names, []string{"um", "dois"}) {
		t.Errorf("apagou %v, quer [um dois]", files.names)
	}
	if r := f.snap.Roles["vip"]; r.IconURL != nil || r.IconEmoji != nil {
		t.Errorf("sobrou ícone: %+v", r)
	}
	if want := []string{"update:vip", "update:vip", "update:vip", "update:vip"}; !reflect.DeepEqual(rec.events, want) {
		t.Errorf("eventos = %v, quer %v", rec.events, want)
	}
}

func TestApagarOCargoApagaAImagem(t *testing.T) {
	s, _, _, files := setupIcons()
	files.err = errors.New("disco") // falha ao apagar não desfaz a ação
	if _, err := s.SetIcon(ctx, "s1", "dono", "vip", Icon{URL: ptr(IconPath + "um")}); err != nil {
		t.Fatal(err)
	}
	if err := s.Delete(ctx, "s1", "dono", "vip"); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(files.names, []string{"um"}) {
		t.Errorf("apagou %v, quer [um]", files.names)
	}
}

func TestSetIconNaAuditoria(t *testing.T) {
	s, _, _, _ := setupIcons()
	log := &audittest.Recorder{}
	s.SetAudit(log)
	if _, err := s.SetIcon(ctx, "s1", "gerente", "vip", Icon{Emoji: ptr("🔥")}); err != nil {
		t.Fatal(err)
	}
	e, _ := log.Last()
	want := []audit.Change{{Field: "emoji", After: "🔥"}}
	if e.Action != audit.RoleUpdate || e.TargetID != "vip" || e.ActorID != "gerente" || !reflect.DeepEqual(e.Changes, want) {
		t.Fatalf("registro = %+v", e)
	}
	// O mesmo ícone de novo não suja o registro.
	n := len(log.Events())
	if _, err := s.SetIcon(ctx, "s1", "gerente", "vip", Icon{Emoji: ptr("🔥")}); err != nil {
		t.Fatal(err)
	}
	if len(log.Events()) != n {
		t.Errorf("gravou sem mudança: %+v", log.Events())
	}
}

func TestValidEmoji(t *testing.T) {
	for _, emoji := range []string{"🔥", "❤️", "👍🏽", "🇧🇷", "👨‍👩‍👧", "🏳️‍🌈", "1️⃣", "#️⃣", "🏴󠁧󠁢󠁥󠁮󠁧󠁿", "‼️", "♀️", "ℹ️", "〰️", "↔️", "◾"} {
		if !validEmoji(emoji) {
			t.Errorf("recusou %q", emoji)
		}
	}
	for _, text := range []string{"", "a", "1", "12", "é", "я", "🔥🔥", "🔥a", "🇧", "🇧🇷🇧🇷", "🇧🇷🔥", "<:fogo:1>", "€", "…", "—", "“", " ", "\u200d", "\ufe0f", "\xff", "👨‍👩‍👧‍👦👨‍👩‍👧‍👦"} {
		if validEmoji(text) {
			t.Errorf("aceitou %q", text)
		}
	}
}
