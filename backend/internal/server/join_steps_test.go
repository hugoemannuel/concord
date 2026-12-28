package server

import (
	"context"
	"errors"
	"reflect"
	"testing"

	"github.com/jackc/pgx/v5"
)

func TestJoinStepsRunInOrderAndStopOnError(t *testing.T) {
	s := ServerService(nil, nil, nil)
	var ran []string

	s.AddJoinStep(nil)
	if s.joinStep != nil {
		t.Fatal("AddJoinStep(nil) não devia registrar passo")
	}

	s.AddJoinStep(func(context.Context, pgx.Tx, string, string) error {
		ran = append(ran, "first")
		return nil
	})
	s.AddJoinStep(func(context.Context, pgx.Tx, string, string) error {
		ran = append(ran, "second")
		return nil
	})

	if err := s.joinStep(context.Background(), nil, "s1", "u1"); err != nil {
		t.Fatalf("joinStep = %v, quer nil", err)
	}
	if !reflect.DeepEqual(ran, []string{"first", "second"}) {
		t.Fatalf("ordem = %v, quer [first second]", ran)
	}

	boom := errors.New("falhou")
	ran = nil
	s.SetJoinStep(func(context.Context, pgx.Tx, string, string) error {
		ran = append(ran, "replace")
		return boom
	})
	s.AddJoinStep(func(context.Context, pgx.Tx, string, string) error {
		ran = append(ran, "never")
		return nil
	})

	if err := s.joinStep(context.Background(), nil, "s1", "u1"); !errors.Is(err, boom) {
		t.Fatalf("joinStep = %v, quer %v", err, boom)
	}
	if !reflect.DeepEqual(ran, []string{"replace"}) {
		t.Fatalf("esperava parar no primeiro erro, rodou %v", ran)
	}

	s.SetJoinStep(nil)
	if s.joinStep != nil {
		t.Fatal("SetJoinStep(nil) devia limpar os passos")
	}
}
