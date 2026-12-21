package permission

import (
	"context"
	"testing"
)

const member = ViewChannel | SendMessages | AttachFiles | AddReactions | ReadHistory

func topicSnapshot() *Snapshot {
	return NewSnapshot("s1", "dono", member).
		WithChannel("geral", ChannelText).
		WithChannel("privado", ChannelText, Overwrite{TargetType: TargetRole, TargetID: "everyone", Deny: ViewChannel}).
		WithChannel("forum", ChannelForum).
		WithRole("mod", 5, ManageMessages).
		WithMember("dono").WithMember("ana").WithMember("mod1", "mod").
		WithTopic("aberto", "geral", false).
		WithTopic("fechado", "geral", true).
		WithTopic("escondido", "privado", false).
		WithTopic("post", "forum", false)
}

func TestTopicoHerdaAPermissaoDoPai(t *testing.T) {
	svc := NewService(&StaticStore{Snapshots: map[string]*Snapshot{"s1": topicSnapshot()}})
	tests := []struct {
		name, channel, user string
		can, cannot         int64
	}{
		{"membro escreve no tópico do canal", "aberto", "ana", member, ManageMessages},
		{"fechado por moderador: lê, não escreve nem reage", "fechado", "ana", ViewChannel | ReadHistory, SendMessages | AttachFiles | AddReactions},
		{"quem modera escreve no fechado", "fechado", "mod1", SendMessages | AddReactions, 0},
		{"tópico de canal privado não aparece", "escondido", "ana", 0, ViewChannel},
		{"dono vê o do canal privado", "escondido", "dono", ViewChannel, 0},
		{"fórum: ninguém escreve nele", "forum", "ana", ViewChannel | AddReactions, SendMessages | AttachFiles},
		{"nem o dono, e lá não há call", "forum", "dono", ManageChannels, SendMessages | Connect},
		{"tópico não tem call", "aberto", "dono", SendMessages, Connect | Stream},
		{"no post do fórum se escreve", "post", "ana", member, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := svc.ChannelPerms(context.Background(), tt.channel, tt.user)
			if err != nil {
				t.Fatal(err)
			}
			if !Has(got, tt.can) || got&tt.cannot != 0 {
				t.Errorf("perms = %b, queria %b e nada de %b", got, tt.can, tt.cannot)
			}
		})
	}
}

func TestGrantedNoForumDizQuemCriaPost(t *testing.T) {
	if !Has(topicSnapshot().Granted("forum", "ana"), SendMessages|AttachFiles) {
		t.Error("o membro com Enviar mensagens cria post")
	}
}

func TestTopicoDesconhecidoOuDeOutroServidorNaoDaAcesso(t *testing.T) {
	snap := topicSnapshot()
	if snap.CanView("nunca-visto", "dono") {
		t.Error("tópico fora do índice não pode dar acesso")
	}
	other := NewSnapshot("s2", "dono", member).WithMember("dono").WithChannel("geral", ChannelText)
	other.adoptTopics(snap.topics)
	if other.CanView("aberto", "dono") || other.Owns("aberto") {
		t.Error("tópico de outro servidor não pode responder por este")
	}
	if !snap.Owns("aberto") || !snap.Owns("geral") {
		t.Error("o servidor é dono do canal e do tópico dele")
	}
}

func TestFecharEApagarTopicoValemNaHora(t *testing.T) {
	store := newCountingStore(topicSnapshot())
	svc := NewService(store)
	ctx := context.Background()
	if err := svc.RequireChannel(ctx, "aberto", "ana", SendMessages); err != nil {
		t.Fatal(err)
	}
	svc.SetTopic("aberto", ChannelRef{ServerID: "s1", ParentID: "geral", Locked: true})
	if err := svc.RequireChannel(ctx, "aberto", "ana", SendMessages); err != ErrMissingPermission {
		t.Errorf("fechado: err = %v", err)
	}
	if got := svc.ParentChannel(ctx, "aberto"); got != "geral" {
		t.Errorf("pai = %q", got)
	}
	if got := svc.ParentChannel(ctx, "geral"); got != "geral" {
		t.Errorf("canal comum é o próprio: %q", got)
	}
	if store.loads.Load() != 1 {
		t.Error("tópico não pode recarregar o snapshot")
	}
	svc.ForgetTopic("aberto")
	if svc.topics.learn("aberto", ChannelRef{ServerID: "s1", ParentID: "geral"}).Locked {
		t.Error("esquecido: vale o que o banco disser")
	}
}

func TestLeituraAtrasadaNaoReabreOTopico(t *testing.T) {
	x := &topicIndex{}
	x.set("t", ChannelRef{Locked: true})
	if !x.learn("t", ChannelRef{Locked: false}).Locked {
		t.Error("a leitura que começou antes do fechamento não pode valer")
	}
}
