package plugin

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

func slot(personal bool) Slot {
	return Slot{PluginID: plgID, ServerID: srvID, UserID: "u1", Key: "votos", Personal: personal}
}

func TestStorageRefusals(t *testing.T) {
	com := func(change func(*Slot)) Slot {
		s := slot(false)
		change(&s)
		return s
	}
	grande := []byte(`"` + strings.Repeat("a", MaxValueBytes) + `"`)
	casos := []struct {
		nome    string
		slot    Slot
		value   []byte
		allowed bool
		perr    error
		erro    error
	}{
		{"certo", slot(false), []byte(`1`), true, nil, nil},
		{"sem ligar ou sem aceitar", slot(false), []byte(`1`), false, nil, ErrStorageDenied},
		{"fora do servidor", slot(false), []byte(`1`), true, permission.ErrNotMember, permission.ErrNotMember},
		{"servidor inválido", com(func(s *Slot) { s.ServerID = "x" }), []byte(`1`), true, nil, permission.ErrNotMember},
		{"plugin inválido", com(func(s *Slot) { s.PluginID = "x" }), []byte(`1`), true, nil, ErrNotFound},
		{"chave com barra", com(func(s *Slot) { s.Key = "../x" }), []byte(`1`), true, nil, ErrInvalidKey},
		{"chave longa", com(func(s *Slot) { s.Key = strings.Repeat("a", 65) }), []byte(`1`), true, nil, ErrInvalidKey},
		{"grande demais", slot(false), grande, true, nil, ErrValueTooLarge},
		{"não é JSON", slot(false), []byte(`{`), true, nil, ErrInvalidValue},
		{"sem valor", slot(false), nil, true, nil, ErrInvalidValue},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			st := &fakeStore{allowed: c.allowed}
			svc, pub := newSvc(st, c.perr)
			_, err := svc.Storage.Write(context.Background(), c.slot, Write{Value: c.value})
			if !errors.Is(err, c.erro) {
				t.Fatalf("erro = %v, quer %v", err, c.erro)
			}
			if c.erro != nil && (st.lastWrite.Value != nil || len(pub.names()) != 0) {
				t.Fatal("gravou ou avisou apesar da recusa")
			}
		})
	}
}

// Ler e apagar passam pela mesma porta que gravar.
func TestStorageReadAndDeleteAreGuarded(t *testing.T) {
	svc, _ := newSvc(&fakeStore{allowed: false}, nil)
	if _, err := svc.Storage.Read(context.Background(), slot(false)); !errors.Is(err, ErrStorageDenied) {
		t.Fatalf("ler: %v", err)
	}
	if err := svc.Storage.Delete(context.Background(), slot(false)); !errors.Is(err, ErrStorageDenied) {
		t.Fatalf("apagar: %v", err)
	}
}

// O aviso diz só qual chave mudou, e o que é da pessoa só chega nela.
func TestStorageAnnounce(t *testing.T) {
	for personal, room := range map[bool]string{false: "server:" + srvID, true: "user:u1"} {
		svc, pub := newSvc(&fakeStore{allowed: true}, nil)
		if _, err := svc.Storage.Write(context.Background(), slot(personal), Write{Value: []byte(`"segredo"`)}); err != nil {
			t.Fatal(err)
		}
		if !reflect.DeepEqual(pub.names(), []string{room}) {
			t.Fatalf("salas: %v", pub.names())
		}
		ev := string(pub.rooms[room])
		if strings.Contains(ev, "segredo") || !strings.Contains(ev, `"key":"votos"`) {
			t.Fatalf("evento: %s", ev)
		}
		if err := svc.Storage.Delete(context.Background(), slot(personal)); err != nil {
			t.Fatal(err)
		}
		if !strings.Contains(string(pub.rooms[room]), `"version":0`) {
			t.Fatalf("apagar: %s", pub.rooms[room])
		}
	}
}

func TestCheckWrite(t *testing.T) {
	v := func(n int64) *int64 { return &n }
	value := []byte(strings.Repeat("a", 1000))
	casos := []struct {
		nome     string
		u        usage
		personal bool
		ifv      *int64
		erro     error
	}{
		{"cabe", usage{}, false, nil, nil},
		{"versão certa", usage{version: 2}, false, v(2), nil},
		{"mudou no meio", usage{version: 3}, false, v(2), ErrStorageConflict},
		{"só se não existe, e existe", usage{version: 1}, false, v(0), ErrStorageConflict},
		{"servidor cheio", usage{scopeBytes: MaxServerBytes - 100}, false, nil, ErrStorageFull},
		{"pessoa cheia", usage{scopeBytes: MaxMemberBytes - 100}, true, nil, ErrStorageFull},
		{"o mesmo tanto cabe no servidor", usage{scopeBytes: MaxMemberBytes - 100}, false, nil, nil},
		{"chaves demais", usage{scopeKeys: MaxKeys}, false, nil, ErrStorageFull},
		{"dono com a cota cheia", usage{ownerBytes: MaxOwnerBytes}, false, nil, ErrStorageFull},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			if err := checkWrite(c.u, slot(c.personal), Write{Value: value, IfVersion: c.ifv}); !errors.Is(err, c.erro) {
				t.Fatalf("erro = %v, quer %v", err, c.erro)
			}
		})
	}
}
