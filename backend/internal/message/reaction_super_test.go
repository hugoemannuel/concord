package message

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

// GroupReactions: a contagem do emoji é uma só; quem mandou super vai à parte.
func TestGroupReactionsSeparaQuemMandouSuper(t *testing.T) {
	grouped := GroupReactions([]ReactionRow{
		{MessageID: "m1", UserID: "ana", Emoji: "🔥", Super: true},
		{MessageID: "m1", UserID: "bia", Emoji: "🔥"},
		{MessageID: "m1", UserID: "caio", Emoji: "🔥", Super: true},
		{MessageID: "m1", UserID: "bia", Emoji: "👍"},
	})
	want := []ReactionSummary{
		{Emoji: "🔥", Count: 3, UserIDs: []string{"ana", "bia", "caio"}, SuperUserIDs: []string{"ana", "caio"}},
		{Emoji: "👍", Count: 1, UserIDs: []string{"bia"}},
	}
	if !reflect.DeepEqual(grouped["m1"], want) {
		t.Fatalf("grupos = %+v, quer %+v", grouped["m1"], want)
	}
}

// App antigo: sem super, o JSON é igual ao de sempre.
func TestReacaoNormalNaoMudaOJSON(t *testing.T) {
	summary, _ := json.Marshal(ReactionSummary{Emoji: "👍", Count: 1, UserIDs: []string{"ana"}})
	event, _ := json.Marshal(ReactionEvent{MessageID: "m1", UserID: "ana", Emoji: "👍"})
	for _, body := range []string{string(summary), string(event)} {
		if strings.Contains(body, "super") {
			t.Errorf("JSON com campo novo sem super: %s", body)
		}
	}
}

func boolPtr(v bool) *bool { return &v }

// superRecorder guarda os avisos de reação e ignora o resto.
type superRecorder struct {
	fakePublisher
	added []ReactionEvent
}

func (p *superRecorder) PublishReactionAdd(e ReactionEvent) { p.added = append(p.added, e) }

// Normal e super da mesma pessoa no mesmo emoji (Postgres de verdade): uma
// linha só; a outra forma troca, repetir não muda e o app antigo (sem o campo)
// não desfaz a super.
func TestSuperReacaoDB(t *testing.T) {
	e := newExternalDB(t)
	pub := &superRecorder{}
	e.service.publisher = pub
	msg, err := e.service.Post(e.ctx, NewMessage{Room: Room{ChannelID: e.canal}, AuthorID: e.ana, Content: "oi"})
	if err != nil {
		t.Fatal(err)
	}
	yes, no := true, false
	steps := []struct {
		name    string
		super   *bool
		changed bool
		isSuper bool
	}{
		{"normal nova", nil, true, false},
		{"troca para super", &yes, true, true},
		{"super de novo", &yes, false, true},
		{"app antigo não desfaz", nil, false, true},
		{"troca para normal", &no, true, false},
		{"normal de novo", &no, false, false},
	}
	for _, step := range steps {
		pub.added = nil
		if err := e.service.AddChannelReaction(e.ctx, e.canal, msg.ID, e.bia, ReactionInput{Emoji: "👍", Super: step.super}); err != nil {
			t.Fatalf("%s: %v", step.name, err)
		}
		if (len(pub.added) == 1) != step.changed {
			t.Fatalf("%s: %d aviso(s), mudou = %v", step.name, len(pub.added), step.changed)
		}
		if step.changed && pub.added[0].Super != step.isSuper {
			t.Fatalf("%s: aviso com super = %v", step.name, pub.added[0].Super)
		}
		want := ReactionSummary{Emoji: "👍", Count: 1, UserIDs: []string{e.bia}}
		if step.isSuper {
			want.SuperUserIDs = []string{e.bia}
		}
		got, err := e.repo.FindByID(e.ctx, msg.ID)
		if err != nil || !reflect.DeepEqual(got.Reactions, []ReactionSummary{want}) {
			t.Fatalf("%s: %v %+v, quer %+v", step.name, err, got.Reactions, want)
		}
	}
}
