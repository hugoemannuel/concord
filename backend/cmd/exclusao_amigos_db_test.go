package main

import (
	"context"
	"strings"
	"testing"
)

// Excluir a conta tira a pessoa das listas dos amigos na hora: a amizade some do
// banco pela cascata, e sem aviso o app só veria na próxima releitura.
func TestDBExcluirContaAvisaOsAmigos(t *testing.T) {
	w := newAdultApp(t)
	ctx := context.Background()
	if _, err := w.db.Exec(ctx, `INSERT INTO friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'accepted')`, w.ids["ana"], w.ids["bia"]); err != nil {
		t.Fatal(err)
	}
	friend, other := w.follow("bia"), w.follow("caio")

	if err := w.app.accountDeletion.Delete(ctx, w.ids["ana"]); err != nil {
		t.Fatal(err)
	}

	w.eventually(friend, "friend:sync")
	if got := other(); strings.Contains(got, "friend:sync") {
		t.Errorf("quem só divide servidor recebeu friend:sync: %s", got)
	}
}
