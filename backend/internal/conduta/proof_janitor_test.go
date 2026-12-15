package conduta

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/media"
)

type fakeDisk struct {
	files   []media.FileInfo
	removed []string
}

func (f *fakeDisk) List() ([]media.FileInfo, error) { return f.files, nil }
func (f *fakeDisk) Remove(name string) error {
	f.removed = append(f.removed, name)
	return nil
}

type fakeRefs struct {
	ids []string
	err error
}

func (f fakeRefs) ProofIDs(context.Context) ([]string, error) { return f.ids, f.err }

func TestJanitorApagaSoAsProvasSemRegistroEVelhas(t *testing.T) {
	now := time.Date(2026, 12, 14, 12, 0, 0, 0, time.UTC)
	old := now.Add(-2 * time.Hour)
	disk := &fakeDisk{files: []media.FileInfo{
		{ID: "usada", ModTime: old},
		{ID: "orfa", ModTime: old},
		{ID: "recente", ModTime: now.Add(-time.Minute)}, // upload em andamento
		{ID: "temp", Temp: true, ModTime: old},
	}}
	j := NewProofJanitor(disk, fakeRefs{ids: []string{"usada"}})
	j.now = func() time.Time { return now }
	if err := j.Sweep(context.Background()); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(disk.removed, []string{"orfa"}) {
		t.Errorf("apagadas = %v, quer [orfa]", disk.removed)
	}
}

func TestJanitorSemBancoNaoApaga(t *testing.T) {
	disk := &fakeDisk{files: []media.FileInfo{{ID: "x"}}}
	j := NewProofJanitor(disk, fakeRefs{err: errors.New("fora")})
	if err := j.Sweep(context.Background()); err == nil || len(disk.removed) != 0 {
		t.Fatalf("err = %v, apagadas = %v", err, disk.removed)
	}
}

func TestJanitorRunFazUmaFaxinaEParaComOContexto(t *testing.T) {
	disk := &fakeDisk{files: []media.FileInfo{{ID: "orfa"}}}
	j := NewProofJanitor(disk, fakeRefs{err: errors.New("fora")})
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	j.Run(ctx) // volta na hora: contexto já acabou
	j.refs = fakeRefs{}
	j.Run(ctx)
	if !slices.Equal(disk.removed, []string{"orfa"}) {
		t.Fatalf("apagadas = %v", disk.removed)
	}
}

func TestWaitTique(t *testing.T) {
	tick := make(chan time.Time, 1)
	tick <- time.Now()
	if !wait(context.Background(), tick) {
		t.Fatal("tique devia seguir")
	}
}
