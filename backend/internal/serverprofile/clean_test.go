package serverprofile

import (
	"context"
	"errors"
	"testing"
)

func TestCardServidorSuspensoVoltaLocked(t *testing.T) {
	store := newFakeStore()
	f := store.facts["s1"]
	f.Suspended = true
	store.facts["s1"] = f
	svc := newTestService(store, &fakePublisher{})

	card, err := svc.Card(context.Background(), "s1", "ana", "CODIGO")
	if err != nil {
		t.Fatalf("Card: %v", err)
	}
	if !card.Locked || card.Name != "" || card.Profile != nil {
		t.Fatalf("card de servidor suspenso deve ser locked: %+v", card)
	}
}

func TestAdminCleanLimpaItensEPublicaEventos(t *testing.T) {
	ctx := context.Background()
	store := newFakeStore()
	store.profiles["s1"] = Profile{
		Description: "desc imprópria",
		Banner:      Art{Preset: "sunset", Image: "/banner.png", Colors: []string{"#fff"}, Angle: 90, Animated: true},
		Strip:       Art{Preset: "neon", Image: "/strip.png"},
		Tag:         &Tag{ServerID: "s1", Name: "RUIM", Badge: "star", Color: "#fff"},
	}
	pub := &fakePublisher{}
	svc := newTestService(store, pub)

	// Lista vazia: nada muda.
	if changed, err := svc.AdminClean(ctx, "s1", nil); err != nil || changed {
		t.Fatalf("lista vazia = %v, %v", changed, err)
	}

	// Limpa descrição e banner sem mexer na tag nem na faixa.
	changed, err := svc.AdminClean(ctx, "s1", []string{"descricao", "banner"})
	if err != nil || !changed {
		t.Fatalf("limpar desc/banner = %v, %v", changed, err)
	}
	got := store.profiles["s1"]
	if got.Description != "" || !artEmpty(got.Banner) || artEmpty(got.Strip) || got.Tag == nil {
		t.Fatalf("perfil após limpeza parcial = %+v", got)
	}
	if len(pub.profiles) != 1 || len(pub.tags) != 0 || len(store.resets) != 0 {
		t.Fatalf("eventos = profiles:%d tags:%d resets:%v", len(pub.profiles), len(pub.tags), store.resets)
	}

	// Limpar novamente o que já está vazio retorna changed=false.
	if changed, err := svc.AdminClean(ctx, "s1", []string{"descricao", "banner"}); err != nil || changed {
		t.Fatalf("repetido = %v, %v", changed, err)
	}

	// Limpa faixa e tag: dispara reset de tag e PublishServerTag.
	changed, err = svc.AdminClean(ctx, "s1", []string{"faixa", "tag"})
	if err != nil || !changed {
		t.Fatalf("limpar faixa/tag = %v, %v", changed, err)
	}
	got = store.profiles["s1"]
	if !artEmpty(got.Strip) || got.Tag != nil {
		t.Fatalf("perfil após limpar faixa/tag = %+v", got)
	}
	if len(pub.profiles) != 2 || len(pub.tags) != 1 || len(store.resets) != 1 {
		t.Fatalf("eventos = profiles:%d tags:%d resets:%v", len(pub.profiles), len(pub.tags), store.resets)
	}

	// Erro do store propagado.
	errStore := &errEditStore{err: errors.New("falha tx")}
	svcErr := NewService(errStore, pub, nil)
	if _, err := svcErr.AdminClean(ctx, "s1", []string{"tag"}); err == nil {
		t.Fatal("esperava erro do store")
	}
}

type errEditStore struct {
	fakeStore
	err error
}

func (e *errEditStore) Edit(context.Context, string, EditFunc) (Profile, Profile, error) {
	return Profile{}, Profile{}, e.err
}
