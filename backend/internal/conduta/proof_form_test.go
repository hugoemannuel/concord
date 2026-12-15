package conduta

import (
	"bytes"
	"errors"
	"mime/multipart"
	"os"
	"testing"

	"gin-quickstart/backend/internal/platform/media"
)

var pngBytes = []byte("\x89PNG\r\n\x1a\n" + "resto da imagem")

type part struct {
	name, filename string
	body           []byte
}

func multipartOf(t *testing.T, parts ...part) *multipart.Reader {
	t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	for _, p := range parts {
		var dst interface{ Write([]byte) (int, error) }
		var err error
		if p.filename != "" {
			dst, err = w.CreateFormFile(p.name, p.filename)
		} else {
			dst, err = w.CreateFormField(p.name)
		}
		if err != nil {
			t.Fatal(err)
		}
		dst.Write(p.body)
	}
	w.Close()
	return multipart.NewReader(&buf, w.Boundary())
}

func proofStore(t *testing.T) (*media.Store, string) {
	t.Helper()
	dir := t.TempDir()
	store, err := media.NewStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	return store, dir
}

func filesIn(t *testing.T, dir string) int {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	return len(entries)
}

func TestReadReportFormGuardaAsProvasEODado(t *testing.T) {
	store, dir := proofStore(t)
	form, err := readReportForm(multipartOf(t,
		part{name: "data", body: []byte(`{"user_id":"x"}`)},
		part{name: "proof", filename: "a.png", body: pngBytes},
		part{name: "outro", body: []byte("ignorado")},
		part{name: "proof", filename: "b.png", body: pngBytes},
	), store)
	if err != nil {
		t.Fatal(err)
	}
	if form.Data != `{"user_id":"x"}` || len(form.ProofIDs) != 2 || filesIn(t, dir) != 2 {
		t.Fatalf("form = %+v, arquivos = %d", form, filesIn(t, dir))
	}
}

func TestReadReportFormRecusaENaoDeixaArquivo(t *testing.T) {
	big := append(append([]byte{}, pngBytes...), make([]byte, MaxProofBytes)...)
	five := []part{}
	for range MaxProofs + 1 {
		five = append(five, part{name: "proof", filename: "p.png", body: pngBytes})
	}
	cases := []struct {
		name  string
		parts []part
		want  error
	}{
		{"não é imagem", []part{{name: "proof", filename: "a.png", body: pngBytes}, {name: "proof", filename: "b.txt", body: []byte("texto")}}, ErrNotImage},
		{"provas demais", five, ErrTooManyProofs},
		{"imagem grande", []part{{name: "proof", filename: "a.png", body: big}}, media.ErrTooLarge},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			store, dir := proofStore(t)
			if _, err := readReportForm(multipartOf(t, tc.parts...), store); !errors.Is(err, tc.want) {
				t.Fatalf("err = %v, quer %v", err, tc.want)
			}
			if n := filesIn(t, dir); n != 0 {
				t.Errorf("sobraram %d arquivos", n)
			}
		})
	}
}

func TestReadReportFormMalformado(t *testing.T) {
	store, _ := proofStore(t)
	r := multipart.NewReader(bytes.NewReader([]byte("--x\r\nlixo")), "x")
	if _, err := readReportForm(r, store); !errors.Is(err, media.ErrBadForm) {
		t.Fatalf("err = %v, quer ErrBadForm", err)
	}
}
