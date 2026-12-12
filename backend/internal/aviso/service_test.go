package aviso

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"
)

type fakeStore struct {
	active  []Announcement
	saved   []Announcement
	author  string
	imageID string
	endErr  error
	err     error
	// onInsert: roda logo depois de gravar (ex.: a conexão cai).
	onInsert func()
}

func (f *fakeStore) Active(ctx context.Context, _ time.Time) ([]Announcement, error) {
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	return f.active, f.err
}
func (f *fakeStore) Recent(context.Context, int) ([]Announcement, error) { return f.saved, f.err }
func (f *fakeStore) Insert(_ context.Context, a Announcement, imageID, author string) error {
	if f.err != nil {
		return f.err
	}
	f.saved = append(f.saved, a)
	f.active = append(f.active, a)
	f.author, f.imageID = author, imageID
	if f.onInsert != nil {
		f.onInsert()
	}
	return nil
}
func (f *fakeStore) End(context.Context, string, time.Time) error {
	if f.endErr == nil {
		f.active = nil
	}
	return f.endErr
}

type fakePublisher struct{ events [][]byte }

func (f *fakePublisher) BroadcastAll(e []byte) { f.events = append(f.events, e) }

var now = time.Date(2026, 12, 11, 12, 0, 0, 0, time.UTC)

func newTestService(st *fakeStore) (*Service, *fakePublisher) {
	pub := &fakePublisher{}
	s := NewService(st, pub, []string{"tech"})
	s.now = func() time.Time { return now }
	return s, pub
}

func validInput() Input {
	return Input{Title: " Manutenção hoje ", Text: "Voltamos às 22h.", ButtonLabel: "Ver", ButtonTarget: "app:novidades", Days: 3}
}

func lastEvent(t *testing.T, pub *fakePublisher) (string, []Announcement) {
	t.Helper()
	if len(pub.events) == 0 {
		t.Fatal("nenhum evento enviado")
	}
	var e struct {
		Type    string `json:"type"`
		Payload struct {
			Announcements []Announcement `json:"announcements"`
		} `json:"payload"`
	}
	if err := json.Unmarshal(pub.events[len(pub.events)-1], &e); err != nil {
		t.Fatal(err)
	}
	if e.Payload.Announcements == nil {
		t.Fatalf("lista nula no evento: %s", pub.events[len(pub.events)-1])
	}
	return e.Type, e.Payload.Announcements
}

// Enviar grava e avisa todo mundo online com a lista do que está no ar.
func TestSendGravaEAvisaTodos(t *testing.T) {
	st := &fakeStore{}
	s, pub := newTestService(st)
	in := validInput()
	in.ImageID = "img"
	a, err := s.Send(context.Background(), "tech", in)
	if err != nil {
		t.Fatal(err)
	}
	if a.Title != "Manutenção hoje" || a.ImageURL != "/api/avisos/imagens/img" || !a.ExpiresAt.Equal(now.AddDate(0, 0, 3)) {
		t.Errorf("aviso = %+v", a)
	}
	if st.author != "tech" || st.imageID != "img" {
		t.Errorf("autor %q, imagem %q", st.author, st.imageID)
	}
	if typ, list := lastEvent(t, pub); typ != "aviso:update" || len(list) != 1 || list[0].ID != a.ID {
		t.Errorf("evento = %s %+v", typ, list)
	}
}

// A conexão de quem enviou caiu depois de gravar: todo mundo ainda recebe.
func TestSendAvisaMesmoComPedidoCancelado(t *testing.T) {
	st := &fakeStore{}
	s, pub := newTestService(st)
	ctx, cancel := context.WithCancel(context.Background())
	st.onInsert = cancel
	if _, err := s.Send(ctx, "tech", validInput()); err != nil {
		t.Fatal(err)
	}
	if _, list := lastEvent(t, pub); len(list) != 1 {
		t.Errorf("lista = %+v", list)
	}
}

// Quem não é do time não envia, não vê o histórico e não encerra.
func TestSoOTimeTech(t *testing.T) {
	st := &fakeStore{}
	s, pub := newTestService(st)
	ctx := context.Background()
	_, sendErr := s.Send(ctx, "u1", validInput())
	_, histErr := s.History(ctx, "u1")
	for _, err := range []error{sendErr, histErr, s.End(ctx, "u1", "x")} {
		if !errors.Is(err, ErrForbidden) {
			t.Errorf("err = %v", err)
		}
	}
	if len(st.saved) != 0 || len(pub.events) != 0 {
		t.Error("gravou ou avisou sem permissão")
	}
}

func TestSendRecusaInvalido(t *testing.T) {
	casos := map[string]func(*Input){
		"sem título":        func(in *Input) { in.Title = "  " },
		"título longo":      func(in *Input) { in.Title = strings.Repeat("á", maxTitle+1) },
		"sem texto":         func(in *Input) { in.Text = "" },
		"texto longo":       func(in *Input) { in.Text = strings.Repeat("a", maxText+1) },
		"sem validade":      func(in *Input) { in.Days = 0 },
		"validade longa":    func(in *Input) { in.Days = maxDays + 1 },
		"botão sem destino": func(in *Input) { in.ButtonTarget = "" },
		"destino sem botão": func(in *Input) { in.ButtonLabel = "" },
		"rótulo longo":      func(in *Input) { in.ButtonLabel = strings.Repeat("a", maxButtonLabel+1) },
		"tela desconhecida": func(in *Input) { in.ButtonTarget = "app:admin" },
		"http sem s":        func(in *Input) { in.ButtonTarget = "http://exemplo.com" },
		"javascript":        func(in *Input) { in.ButtonTarget = "javascript:alert(1)" },
		"https sem host":    func(in *Input) { in.ButtonTarget = "https:///x" },
		"usuário na URL":    func(in *Input) { in.ButtonTarget = "https://salinha@exemplo.com" },
	}
	for nome, muda := range casos {
		st := &fakeStore{}
		s, pub := newTestService(st)
		in := validInput()
		muda(&in)
		if _, err := s.Send(context.Background(), "tech", in); !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: err = %v", nome, err)
		}
		if len(st.saved)+len(pub.events) != 0 {
			t.Errorf("%s: gravou ou avisou", nome)
		}
	}
}

func TestSendAceitaSemBotaoELinkHttps(t *testing.T) {
	for _, b := range [][2]string{{"", ""}, {"Abrir", "https://exemplo.com/x?y=1"}, {"Apoiar", "app:apoio"}} {
		s, _ := newTestService(&fakeStore{})
		in := validInput()
		in.ButtonLabel, in.ButtonTarget = b[0], b[1]
		if _, err := s.Send(context.Background(), "tech", in); err != nil {
			t.Errorf("%v: %v", b, err)
		}
	}
}

// Encerrar tira da tela de quem está online (a lista vai vazia, não nula).
func TestEndAvisaListaNova(t *testing.T) {
	st := &fakeStore{active: []Announcement{{ID: "a"}}}
	s, pub := newTestService(st)
	if err := s.End(context.Background(), "tech", "a"); err != nil {
		t.Fatal(err)
	}
	if _, list := lastEvent(t, pub); len(list) != 0 {
		t.Errorf("lista = %+v", list)
	}

	st.endErr = ErrNotFound
	if err := s.End(context.Background(), "tech", "a"); !errors.Is(err, ErrNotFound) || len(pub.events) != 1 {
		t.Errorf("err = %v, eventos = %d", err, len(pub.events))
	}
}

func TestView(t *testing.T) {
	s, _ := newTestService(&fakeStore{})
	v, err := s.View(context.Background(), "u1")
	if err != nil || v.CanManage || v.Announcements == nil {
		t.Errorf("view = %+v, %v", v, err)
	}
	if v, _ = s.View(context.Background(), "tech"); !v.CanManage {
		t.Error("o time tech pode enviar")
	}
	falha := errors.New("banco fora")
	s, _ = newTestService(&fakeStore{err: falha})
	if _, err := s.View(context.Background(), "u1"); !errors.Is(err, falha) {
		t.Errorf("err = %v", err)
	}
}
