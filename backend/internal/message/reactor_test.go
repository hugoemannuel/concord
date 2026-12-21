package message

import (
	"context"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/expression"
)

type fakeReactionStore struct {
	msg     *Message
	changed bool
	err     error
	calls   int
}

func (f *fakeReactionStore) FindByID(context.Context, string) (*Message, error) {
	if f.msg == nil {
		return nil, ErrMessageNotFound
	}
	return f.msg, nil
}

func (f *fakeReactionStore) AddReaction(context.Context, string, string, ReactionInput) (bool, error) {
	f.calls++
	return f.changed, f.err
}

func (f *fakeReactionStore) RemoveReaction(context.Context, string, string, string) (bool, error) {
	f.calls++
	return f.changed, f.err
}

type fakeReactionPublisher struct{ added, removed []ReactionEvent }

func (p *fakeReactionPublisher) PublishReactionAdd(e ReactionEvent) { p.added = append(p.added, e) }
func (p *fakeReactionPublisher) PublishReactionRemove(e ReactionEvent) {
	p.removed = append(p.removed, e)
}

func channelTarget(channelID string) reactionTarget {
	return reactionTarget{
		channelID: channelID, messageID: "m1", userID: "ana",
		destination: func(context.Context) expression.Destination { return expression.Destination{} },
	}
}

func TestReactorAvisaASalaSoQuandoMuda(t *testing.T) {
	boom := errors.New("banco")
	tests := []struct {
		name    string
		channel string
		changed bool
		dbErr   error
		want    error
		events  int
	}{
		{"mudou", "geral", true, nil, nil, 1},
		{"já estava assim", "geral", false, nil, nil, 0},
		{"mensagem de outra sala", "outro", true, nil, ErrMessageNotFound, 0},
		{"erro do banco", "geral", false, boom, boom, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			store := &fakeReactionStore{msg: &Message{ID: "m1", ChannelID: strPtr("geral")}, changed: tt.changed, err: tt.dbErr}
			pub := &fakeReactionPublisher{}
			r := reactor{store: store, publisher: pub}

			if err := r.add(context.Background(), channelTarget(tt.channel), ReactionInput{Emoji: "👍"}); !errors.Is(err, tt.want) {
				t.Errorf("add: %v, quer %v", err, tt.want)
			}
			if err := r.remove(context.Background(), channelTarget(tt.channel), "👍"); !errors.Is(err, tt.want) {
				t.Errorf("remove: %v, quer %v", err, tt.want)
			}
			if len(pub.added) != tt.events || len(pub.removed) != tt.events {
				t.Errorf("eventos: %d pondo e %d tirando, quer %d", len(pub.added), len(pub.removed), tt.events)
			}
		})
	}
}

// O emoji de fora recusado pela regra nem chega ao banco.
func TestReactorRespeitaARegraDoEmoji(t *testing.T) {
	store := &fakeReactionStore{msg: &Message{ID: "m1", ChannelID: strPtr("geral")}}
	r := reactor{store: store, publisher: &fakeReactionPublisher{}, expressions: &expressionUse{
		guard: &fakeExpressionGuard{reactionErr: expression.ErrForbidden}, reactions: fakeReactionLookup{},
	}}
	err := r.add(context.Background(), channelTarget("geral"), ReactionInput{Emoji: "<:11111111-1111-4111-8111-111111111111>"})
	if !errors.Is(err, ErrExternalExpression) || store.calls != 0 {
		t.Fatalf("err = %v, idas ao banco = %d", err, store.calls)
	}
}

// Emoji inválido é recusado antes de qualquer consulta, nas quatro rotas.
func TestReacaoRecusaEmojiInvalidoAntesDoBanco(t *testing.T) {
	svc, ctx := &Service{}, context.Background()
	for name, call := range map[string]func() error{
		"canal: pôr":      func() error { return svc.AddChannelReaction(ctx, "c", "m", "u", ReactionInput{Emoji: "a b"}) },
		"canal: tirar":    func() error { return svc.RemoveChannelReaction(ctx, "c", "m", "u", "a b") },
		"conversa: pôr":   func() error { return svc.AddConversationReaction(ctx, "d", "m", "u", ReactionInput{Emoji: "a b"}) },
		"conversa: tirar": func() error { return svc.RemoveConversationReaction(ctx, "d", "m", "u", "a b") },
	} {
		if err := call(); !errors.Is(err, ErrInvalidEmoji) {
			t.Errorf("%s: %v", name, err)
		}
	}
}

func TestFillReactionsDaListaVaziaAQuemNaoTem(t *testing.T) {
	msgs := []Message{{ID: "a"}, {ID: "b"}}
	fillReactions(msgs, map[string][]ReactionSummary{"b": {{Emoji: "👍", Count: 1}}})
	if msgs[0].Reactions == nil || len(msgs[0].Reactions) != 0 || len(msgs[1].Reactions) != 1 {
		t.Fatalf("reações = %+v", msgs)
	}
}
