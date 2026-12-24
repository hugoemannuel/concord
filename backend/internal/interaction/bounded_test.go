package interaction

import (
	"slices"
	"testing"
	"testing/synctest"
	"time"
)

func TestBoundedTiraOMaisVelhoAcimaDoTeto(t *testing.T) {
	b := newBounded[string](2, 10, time.Minute)
	b.put("a", "A", 1)
	b.put("b", "B", 1)
	b.put("a", "A2", 1) // mexer renova
	if out := b.put("c", "C", 1); !slices.Equal(out, []string{"B"}) {
		t.Errorf("saiu %v, quer B", out)
	}
	if out := b.put("d", "D", 9); !slices.Equal(out, []string{"A2"}) {
		t.Errorf("acima dos bytes saiu %v, quer A2", out)
	}
	if v, ok := b.get("c"); !ok || v != "C" || len(b.all()) != 2 {
		t.Errorf("c = %q %v, todos = %v", v, ok, b.all())
	}
	b.remove("c")
	b.remove("não existe")
	if _, ok := b.get("c"); ok || b.bytes != 9 {
		t.Errorf("c ficou; bytes = %d", b.bytes)
	}
	if out := b.put("gigante", "G", 50); !slices.Equal(out, []string{"D", "G"}) {
		t.Errorf("maior que o teto: %v", out)
	}
}

func TestBoundedVence(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		b := newBounded[string](9, 99, time.Minute)
		b.put("a", "A", 1)
		time.Sleep(time.Minute)
		if _, ok := b.get("a"); ok {
			t.Error("vencido ainda vale")
		}
		if out := b.put("b", "B", 1); !slices.Equal(out, []string{"A"}) {
			t.Errorf("o vencido não saiu: %v", out)
		}
	})
}
