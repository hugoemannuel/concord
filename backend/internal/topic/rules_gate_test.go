package topic

import (
	"errors"
	"testing"

	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/permission"
)

// Quem ainda não aceitou as regras do servidor (ADR 0119) vê os tópicos e os posts,
// e mais nada: não cria, não segue, não edita, não fecha.
func TestSemAceitarAsRegrasOTopicoESoLeitura(t *testing.T) {
	r := newRig(t)
	snap, err := r.perms.Snapshot(r.ctx, "s1")
	if err != nil {
		t.Fatal(err)
	}
	snap.WithMember("nova").WithUnaccepted("nova")
	refused := 0
	r.perms.OnRulesRefused(func(string, string) { refused++ })
	other := r.opened(t, "geral")
	post := r.opened(t, "forum")
	// Um tópico dela, de antes de o dono pedir novo aceite.
	mine := r.opened(t, "geral")
	r.store.topics[mine.ID].OwnerID = "nova"
	name, yes := "Outro nome", true

	for _, id := range []string{other.ID, post.ID} {
		if _, err := r.Get(r.ctx, "nova", id); err != nil {
			t.Errorf("ver %s: %v", id, err)
		}
	}
	calls := map[string]func() error{
		"criar tópico": func() error { _, err := r.Create(r.ctx, "nova", "geral", CreateInput{Name: "x"}); return err },
		"criar post": func() error {
			_, err := r.Parent(r.ctx, "nova", "forum", channel.TypeForum, permission.SendMessages)
			return err
		},
		"seguir":        func() error { _, err := r.Follow(r.ctx, "nova", other.ID); return err },
		"seguir o post": func() error { _, err := r.Follow(r.ctx, "nova", post.ID); return err },
		"renomear":      func() error { _, err := r.Edit(r.ctx, "nova", mine.ID, Change{Name: &name}); return err },
		"fechar":        func() error { _, err := r.Edit(r.ctx, "nova", mine.ID, Change{Closed: &yes}); return err },
	}
	for what, call := range calls {
		if err := call(); !errors.Is(err, permission.ErrRulesPending) {
			t.Errorf("%s = %v, quer ErrRulesPending", what, err)
		}
	}
	if err := r.Delete(r.ctx, "nova", mine.ID); !errors.Is(err, permission.ErrMissingPermission) {
		t.Errorf("apagar = %v", err)
	}
	if refused != len(calls) || len(r.events.log) != 0 {
		t.Errorf("recusas avisadas = %d (quer %d), eventos = %v", refused, len(calls), r.events.log)
	}
	if _, err := r.Follow(r.ctx, "bia", other.ID); err != nil {
		t.Errorf("quem está em dia segue: %v", err)
	}
}
