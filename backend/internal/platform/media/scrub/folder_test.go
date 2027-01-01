package scrub

import (
	"bytes"
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/google/uuid"
)

// uploadsDir é uma pasta de mídia como a do servidor: subpastas, lixeira, envio em andamento, um
// arquivo encaminhado (dois nomes) e outros que não são mídia.
func uploadsDir(t *testing.T) (dir string, photos []string) {
	t.Helper()
	dir = t.TempDir()
	put := func(parts ...string) string {
		path := filepath.Join(append([]string{dir}, parts...)...)
		if err := os.MkdirAll(filepath.Dir(path), 0o750); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, phoneJPEG(t, 6), 0o640); err != nil {
			t.Fatal(err)
		}
		old := time.Date(2026, 3, 1, 10, 0, 0, 0, time.UTC)
		if err := os.Chtimes(path, old, old); err != nil {
			t.Fatal(err)
		}
		return path
	}
	photos = []string{put(uuid.NewString()), put("profiles", uuid.NewString()), put(".trash", uuid.NewString())}
	put(".tmp-" + uuid.NewString())
	put("notas.jpg")
	twin := filepath.Join(dir, uuid.NewString())
	if err := os.Link(photos[0], twin); err != nil {
		t.Skip("disco sem hard link")
	}
	for _, data := range [][]byte{plainJPEG(t), []byte("texto")} {
		if err := os.WriteFile(filepath.Join(dir, uuid.NewString()), data, 0o640); err != nil {
			t.Fatal(err)
		}
	}
	return dir, photos
}

func snapshot(t *testing.T, dir string) map[string]string {
	t.Helper()
	all := map[string]string{}
	err := filepath.Walk(dir, func(path string, info os.FileInfo, err error) error {
		if err != nil || info.IsDir() {
			return err
		}
		data, err := os.ReadFile(path)
		all[path] = info.ModTime().String() + string(data)
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	return all
}

func TestFolderSoConta(t *testing.T) {
	dir, _ := uploadsDir(t)
	before := snapshot(t, dir)
	shortcut := filepath.Join(t.TempDir(), "uploads")
	if err := os.Symlink(dir, shortcut); err != nil {
		t.Skip("disco sem atalho")
	}
	sum, err := Folder(context.Background(), shortcut, false)
	if err != nil {
		t.Fatal(err)
	}
	if got := sum.Formats["jpeg"]; got == nil || *got != (Count{Files: 4, Metadata: 3, Location: 3}) || len(sum.Formats) != 1 || sum.Unfinished != 0 {
		t.Errorf("contou %+v, %+v", got, sum)
	}
	for path, content := range snapshot(t, dir) {
		if before[path] != content {
			t.Errorf("mudou %s", path)
		}
	}
}

func TestFolderLimpaSemMudarTamanhoNemData(t *testing.T) {
	dir, photos := uploadsDir(t)
	before := map[string]os.FileInfo{}
	for _, path := range photos {
		before[path], _ = os.Stat(path)
	}
	if sum, err := Folder(context.Background(), dir, true); err != nil || sum.Formats["jpeg"].Location != 3 {
		t.Fatalf("%+v, %v", sum, err)
	}
	for _, path := range photos {
		data, _ := os.ReadFile(path)
		now, _ := os.Stat(path)
		if bytes.Contains(data, []byte(secret)) {
			t.Errorf("%s: sobrou metadado", path)
		}
		if now.Size() != before[path].Size() || !now.ModTime().Equal(before[path].ModTime()) || !os.SameFile(now, before[path]) {
			t.Errorf("%s: mudou o tamanho, a data ou o arquivo", path)
		}
	}
	if sum, err := Folder(context.Background(), dir, true); err != nil || *sum.Formats["jpeg"] != (Count{Files: 4}) {
		t.Errorf("de novo ainda achou: %+v, %v", sum.Formats["jpeg"], err)
	}
}

func TestFolderParaEContinua(t *testing.T) {
	dir, _ := uploadsDir(t)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if sum, err := Folder(ctx, dir, true); !errors.Is(err, context.Canceled) || len(sum.Formats) != 0 {
		t.Errorf("%+v, %v", sum, err)
	}
	if _, err := Folder(context.Background(), filepath.Join(dir, "nao-existe"), false); err == nil {
		t.Error("pasta que não existe passou")
	}
}

func TestFolderSegueDepoisDeUmaFalha(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("o root abre tudo")
	}
	dir, photos := uploadsDir(t)
	if err := os.Chmod(photos[1], 0o400); err != nil { // só leitura: conta, mas não limpa
		t.Fatal(err)
	}
	sum, err := Folder(context.Background(), dir, true)
	if err != nil || sum.Unfinished != 1 || sum.Formats["jpeg"].Location != 2 {
		t.Errorf("%+v, %v", sum, err)
	}
}
