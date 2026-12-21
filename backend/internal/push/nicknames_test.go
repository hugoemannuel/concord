package push

import (
	"context"
	"errors"
	"testing"
	"time"
)

// fakeNicknames: pessoa -> quem deu o apelido -> apelido.
type fakeNicknames struct {
	given map[string]map[string]string
	err   error
	calls *int
}

func (f fakeNicknames) NicknamesFor(_ context.Context, targetID string, ownerIDs []string) (map[string]string, error) {
	*f.calls++
	out := map[string]string{}
	for _, id := range ownerIDs {
		if nick, ok := f.given[targetID][id]; ok {
			out[id] = nick
		}
	}
	return out, f.err
}

func (r *rig) buildWithNicknames(f fakeNicknames) *int {
	f.calls = new(int)
	r.n = NewNotifier(Deps{
		Presence: r.presence, Settings: r.settings, Directory: r.dir, Access: r.access, Nicknames: f,
		Tokens: r.tokens, Sender: r.sender, Run: func(f func()) { f() }, Now: func() time.Time { return fixedNow },
	})
	return f.calls
}

func anaCallsAuthor(nickname string) fakeNicknames {
	return fakeNicknames{given: map[string]map[string]string{"u-autor": {"u-ana": nickname}}}
}

func TestPushDeDMUsaOApelidoDeQuemRecebe(t *testing.T) {
	r := newRig()
	r.buildWithNicknames(anaCallsAuthor("Chefinho"))
	r.n.OnMessage(dmEvent("oi", "u-ana"))
	expectTokens(t, r, "tok-ana")
	if m := r.sender.sent[0]; m.Title != "Chefinho" || m.Data["name"] != "Chefinho" || m.Data["message_id"] != "m1" {
		t.Fatalf("push = %q %v", m.Title, m.Data)
	}
}

func TestPushDeGrupoCadaUmVeOSeuApelido(t *testing.T) {
	r := newRig()
	r.dir.convName, r.dir.group = "DEVS", true
	calls := r.buildWithNicknames(anaCallsAuthor("Chefinho"))
	r.n.OnMessage(dmEvent("oi", "u-ana", "u-bia"))
	expectTokens(t, r, "tok-ana", "tok-bia")
	if ana, bia := r.sender.sent[0], r.sender.sent[1]; ana.Title != "Chefinho · DEVS" || bia.Title != "Autor · DEVS" || ana.Data["name"] != "DEVS" {
		t.Fatalf("títulos = %q e %q (%v)", ana.Title, bia.Title, ana.Data)
	}
	if *calls != 1 || r.tokens.calls.batch != 1 {
		t.Fatalf("consultas: apelidos %d, tokens %d; quer 1 e 1", *calls, r.tokens.calls.batch)
	}
}

func TestPushDeChamadaUsaOApelidoDeQuemRecebe(t *testing.T) {
	r := newRig()
	r.buildWithNicknames(anaCallsAuthor("Chefinho"))
	r.n.OnCallInvite(CallInvite{CallID: "c1", ConversationID: "conv-1", CalleeID: "u-ana", InitiatorID: "u-autor", InitiatorName: "Autor"})
	if m := r.sender.sent[0]; m.Title != "Chefinho" || m.Data["name"] != "Chefinho" {
		t.Fatalf("push = %q %v", m.Title, m.Data)
	}
}

func TestPushSemConseguirLerApelidosVaiComONomeDeSempre(t *testing.T) {
	r := newRig()
	r.buildWithNicknames(fakeNicknames{err: errors.New("banco fora")})
	r.n.OnMessage(dmEvent("oi", "u-ana"))
	expectTokens(t, r, "tok-ana")
	if m := r.sender.sent[0]; m.Title != "Autor" {
		t.Fatalf("título = %q", m.Title)
	}
}

func TestPushDeMencaoNoServidorNaoUsaApelidoDeAmigo(t *testing.T) {
	r := newRig()
	calls := r.buildWithNicknames(anaCallsAuthor("Chefinho"))
	r.n.OnMessage(channelEvent("oi @ana_mobile", nil))
	if m := r.sender.sent[0]; m.Title != "Autor em #geral" || *calls != 0 {
		t.Fatalf("título = %q, consultas de apelido = %d", m.Title, *calls)
	}
}

// Tópico e post ficam no servidor: nunca o apelido de amigo.
func TestPushDeTopicoNaoUsaApelidoDeAmigo(t *testing.T) {
	r := newRig()
	calls := r.buildWithNicknames(fakeNicknames{given: map[string]map[string]string{"u-ana": {"u-bia": "Prima"}}})
	r.n.OnMessage(topicEvent())
	expectTokens(t, r, "tok-bia")
	if m := r.sender.sent[0]; m.Title != "Ana em geral" || *calls != 0 {
		t.Fatalf("título = %q, consultas de apelido = %d", m.Title, *calls)
	}
}
