package aviso

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/admin"

	"github.com/google/uuid"
)

type fakeStore struct {
	active        []Announcement
	saved         []Announcement
	author        string
	imageID       string
	endErr        error
	err           error
	targetLabels  map[string]string
	targetErr     error
	serverMembers map[string][]string
	// onInsert: roda logo depois de gravar (ex.: a conexão cai).
	onInsert func()
}

func (f *fakeStore) visible(userID string) []Announcement {
	var out []Announcement
	for _, a := range f.active {
		switch a.TargetType {
		case "", TargetAll:
			out = append(out, a)
		case TargetUser:
			if a.TargetID == userID {
				out = append(out, a)
			}
		case TargetServer:
			for _, m := range f.serverMembers[a.TargetID] {
				if m == userID {
					out = append(out, a)
					break
				}
			}
		}
	}
	return out
}

func (f *fakeStore) ActiveForUser(ctx context.Context, userID string, _ time.Time) ([]Announcement, error) {
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if f.err != nil {
		return nil, f.err
	}
	return f.visible(userID), nil
}

func (f *fakeStore) ActiveGlobal(ctx context.Context, _ time.Time) ([]Announcement, error) {
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if f.err != nil {
		return nil, f.err
	}
	var out []Announcement
	for _, a := range f.active {
		if a.TargetType == "" || a.TargetType == TargetAll {
			out = append(out, a)
		}
	}
	return out, nil
}

func (f *fakeStore) Recent(context.Context, int) ([]Announcement, error) { return f.saved, f.err }

func (f *fakeStore) TargetLabel(_ context.Context, targetType, targetID string) (string, error) {
	if f.targetErr != nil {
		return "", f.targetErr
	}
	if targetType == TargetAll {
		return "", nil
	}
	if f.targetLabels == nil {
		return "", ErrTargetNotFound
	}
	label, ok := f.targetLabels[targetType+":"+targetID]
	if !ok {
		return "", ErrTargetNotFound
	}
	return label, nil
}

func (f *fakeStore) ServerMemberIDs(_ context.Context, serverID string) ([]string, error) {
	if f.err != nil {
		return nil, f.err
	}
	return f.serverMembers[serverID], nil
}

func (f *fakeStore) ActiveTargetedUserIDs(_ context.Context, _ time.Time) ([]string, error) {
	seen := map[string]bool{}
	var out []string
	add := func(id string) {
		if id != "" && !seen[id] {
			seen[id] = true
			out = append(out, id)
		}
	}
	for _, a := range f.active {
		if a.TargetType == TargetUser {
			add(a.TargetID)
		} else if a.TargetType == TargetServer {
			for _, m := range f.serverMembers[a.TargetID] {
				add(m)
			}
		}
	}
	return out, nil
}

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

func (f *fakeStore) End(_ context.Context, id string, _ time.Time) (Announcement, error) {
	if f.endErr != nil {
		return Announcement{}, f.endErr
	}
	var ended Announcement
	var keep []Announcement
	found := false
	for _, a := range f.active {
		if a.ID == id && !found {
			ended = a
			found = true
			continue
		}
		keep = append(keep, a)
	}
	f.active = keep
	if !found {
		return Announcement{ID: id, TargetType: TargetAll}, nil
	}
	return ended, nil
}

type fakePublisher struct {
	events    [][]byte
	userEvent map[string][][]byte
	connected map[string]bool
}

func (f *fakePublisher) BroadcastAll(e []byte) { f.events = append(f.events, e) }
func (f *fakePublisher) SendToUser(userID string, e []byte) {
	if f.userEvent == nil {
		f.userEvent = map[string][][]byte{}
	}
	f.userEvent[userID] = append(f.userEvent[userID], e)
}
func (f *fakePublisher) IsConnected(userID string) bool {
	if f.connected == nil {
		return true
	}
	return f.connected[userID]
}

type fakeAuditor struct {
	entries []admin.Entry
	err     error
}

func (f *fakeAuditor) Record(_ context.Context, e admin.Entry) error {
	if f.err != nil {
		return f.err
	}
	f.entries = append(f.entries, e)
	return nil
}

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

func decodeEvent(t *testing.T, raw []byte) (string, []Announcement) {
	t.Helper()
	var e struct {
		Type    string `json:"type"`
		Payload struct {
			Announcements []Announcement `json:"announcements"`
		} `json:"payload"`
	}
	if err := json.Unmarshal(raw, &e); err != nil {
		t.Fatal(err)
	}
	if e.Payload.Announcements == nil {
		t.Fatalf("lista nula no evento: %s", raw)
	}
	return e.Type, e.Payload.Announcements
}

func lastEvent(t *testing.T, pub *fakePublisher) (string, []Announcement) {
	t.Helper()
	if len(pub.events) == 0 {
		t.Fatal("nenhum evento enviado")
	}
	return decodeEvent(t, pub.events[len(pub.events)-1])
}

// Enviar grava e avisa todo mundo online com a lista do que está no ar.
func TestSendGravaEAvisaTodos(t *testing.T) {
	st := &fakeStore{}
	s, pub := newTestService(st)
	aud := &fakeAuditor{}
	s.WithAudit(aud)
	in := validInput()
	in.ImageID = "img"
	a, err := s.Send(context.Background(), "tech", in)
	if err != nil {
		t.Fatal(err)
	}
	if a.Title != "Manutenção hoje" || a.TargetType != TargetAll || a.ImageURL != "/api/avisos/imagens/img" || !a.ExpiresAt.Equal(now.AddDate(0, 0, 3)) {
		t.Errorf("aviso = %+v", a)
	}
	if st.author != "tech" || st.imageID != "img" {
		t.Errorf("autor %q, imagem %q", st.author, st.imageID)
	}
	if typ, list := lastEvent(t, pub); typ != "aviso:update" || len(list) != 1 || list[0].ID != a.ID {
		t.Errorf("evento = %s %+v", typ, list)
	}
	if len(aud.entries) != 1 || aud.entries[0].Action != auditActionSend || aud.entries[0].TargetType != auditTargetAll || aud.entries[0].TargetID != a.ID {
		t.Errorf("auditoria = %+v", aud.entries)
	}
}

// Aviso para usuário específico entrega só para ele e nunca via BroadcastAll.
func TestSendParaUsuarioEntregaSoParaAlvo(t *testing.T) {
	targetID := uuid.NewString()
	st := &fakeStore{targetLabels: map[string]string{"usuario:" + targetID: "@ana"}}
	s, pub := newTestService(st)
	aud := &fakeAuditor{}
	s.WithAudit(aud)
	pub.connected = map[string]bool{targetID: true}

	in := validInput()
	in.TargetType = TargetUser
	in.TargetID = strings.ToUpper(targetID)
	a, err := s.Send(context.Background(), "tech", in)
	if err != nil {
		t.Fatal(err)
	}
	if a.TargetType != TargetUser || a.TargetID != targetID || a.TargetLabel != "@ana" {
		t.Errorf("alvo = %+v", a)
	}
	if len(pub.events) != 0 {
		t.Fatalf("aviso pessoal vazou para BroadcastAll: %d", len(pub.events))
	}
	userEvs := pub.userEvent[targetID]
	if len(userEvs) != 1 {
		t.Fatalf("esperava 1 evento para o usuário, veio %d", len(userEvs))
	}
	if typ, list := decodeEvent(t, userEvs[0]); typ != "aviso:update" || len(list) != 1 || list[0].ID != a.ID {
		t.Errorf("evento usuário = %s %+v", typ, list)
	}
	if len(aud.entries) != 1 || aud.entries[0].TargetType != TargetUser || aud.entries[0].TargetID != targetID {
		t.Errorf("auditoria = %+v", aud.entries)
	}
}

// Usuário offline não recebe evento WS, mas o aviso fica gravado para quando entrar.
func TestSendParaUsuarioOfflineNaoEnviaWS(t *testing.T) {
	targetID := uuid.NewString()
	st := &fakeStore{targetLabels: map[string]string{"usuario:" + targetID: "@bruno"}}
	s, pub := newTestService(st)
	pub.connected = map[string]bool{}

	in := validInput()
	in.TargetType = TargetUser
	in.TargetID = targetID
	if _, err := s.Send(context.Background(), "tech", in); err != nil {
		t.Fatal(err)
	}
	if len(pub.events) != 0 || len(pub.userEvent) != 0 {
		t.Errorf("enviou WS para offline: global=%d user=%v", len(pub.events), pub.userEvent)
	}
}

// Aviso para servidor entrega só aos membros conectados daquele servidor.
func TestSendParaServidorEntregaAosMembrosConectados(t *testing.T) {
	serverID := uuid.NewString()
	m1, m2 := uuid.NewString(), uuid.NewString()
	st := &fakeStore{
		targetLabels:  map[string]string{"servidor:" + serverID: "Clube"},
		serverMembers: map[string][]string{serverID: {m1, m2}},
	}
	s, pub := newTestService(st)
	aud := &fakeAuditor{}
	s.WithAudit(aud)
	pub.connected = map[string]bool{m1: true, m2: false}

	in := validInput()
	in.TargetType = TargetServer
	in.TargetID = serverID
	a, err := s.Send(context.Background(), "tech", in)
	if err != nil {
		t.Fatal(err)
	}
	if a.TargetLabel != "Clube" {
		t.Errorf("label = %q", a.TargetLabel)
	}
	if len(pub.events) != 0 {
		t.Fatal("aviso de servidor não deve usar BroadcastAll")
	}
	if len(pub.userEvent[m1]) != 1 || len(pub.userEvent[m2]) != 0 {
		t.Errorf("entrega por membro = m1:%d m2:%d", len(pub.userEvent[m1]), len(pub.userEvent[m2]))
	}
	if len(aud.entries) != 1 || aud.entries[0].TargetType != TargetServer || aud.entries[0].TargetID != serverID {
		t.Errorf("auditoria = %+v", aud.entries)
	}
}

// Aviso global mantém os avisos direcionados de quem está online.
func TestSendGlobalPreservaAvisosDirecionados(t *testing.T) {
	targetID := uuid.NewString()
	pessoal := Announcement{ID: "p1", Title: "Pessoal", TargetType: TargetUser, TargetID: targetID}
	st := &fakeStore{active: []Announcement{pessoal}}
	s, pub := newTestService(st)
	pub.connected = map[string]bool{targetID: true}

	global, err := s.Send(context.Background(), "tech", validInput())
	if err != nil {
		t.Fatal(err)
	}
	if _, list := lastEvent(t, pub); len(list) != 1 || list[0].ID != global.ID {
		t.Errorf("BroadcastAll deve conter só globais, veio %+v", list)
	}
	if len(pub.userEvent[targetID]) != 1 {
		t.Fatalf("esperava lista mesclada para o alvo, veio %d", len(pub.userEvent[targetID]))
	}
	if _, list := decodeEvent(t, pub.userEvent[targetID][0]); len(list) != 2 {
		t.Errorf("lista mesclada = %+v", list)
	}
}

// Destinatário inexistente recusa com ErrTargetNotFound.
func TestSendDestinatarioInexistente(t *testing.T) {
	st := &fakeStore{}
	s, pub := newTestService(st)
	in := validInput()
	in.TargetType = TargetUser
	in.TargetID = uuid.NewString()
	if _, err := s.Send(context.Background(), "tech", in); !errors.Is(err, ErrTargetNotFound) {
		t.Fatalf("err = %v", err)
	}
	if len(st.saved) != 0 || len(pub.events) != 0 {
		t.Error("gravou ou avisou para destinatário inexistente")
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
		"escopo inválido":   func(in *Input) { in.TargetType = "canal" },
		"todos com alvo":    func(in *Input) { in.TargetType = TargetAll; in.TargetID = uuid.NewString() },
		"usuário sem alvo":  func(in *Input) { in.TargetType = TargetUser },
		"usuário id ruim":   func(in *Input) { in.TargetType = TargetUser; in.TargetID = "nao-uuid" },
		"servidor sem alvo": func(in *Input) { in.TargetType = TargetServer },
		"servidor id ruim":  func(in *Input) { in.TargetType = TargetServer; in.TargetID = "nao-uuid" },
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
	st := &fakeStore{active: []Announcement{{ID: "a", TargetType: TargetAll}}}
	s, pub := newTestService(st)
	aud := &fakeAuditor{}
	s.WithAudit(aud)
	if err := s.End(context.Background(), "tech", "a"); err != nil {
		t.Fatal(err)
	}
	if _, list := lastEvent(t, pub); len(list) != 0 {
		t.Errorf("lista = %+v", list)
	}
	if len(aud.entries) != 1 || aud.entries[0].Action != auditActionEnd {
		t.Errorf("auditoria = %+v", aud.entries)
	}

	st.endErr = ErrNotFound
	if err := s.End(context.Background(), "tech", "a"); !errors.Is(err, ErrNotFound) || len(pub.events) != 1 {
		t.Errorf("err = %v, eventos = %d", err, len(pub.events))
	}
}

// Encerrar aviso pessoal avisa só o alvo (sem BroadcastAll) e grava auditoria com alvo usuario.
func TestEndAvisoPessoalAvisaSoAlvo(t *testing.T) {
	targetID := uuid.NewString()
	st := &fakeStore{active: []Announcement{{ID: "p1", Title: "Atenção", TargetType: TargetUser, TargetID: targetID}}}
	s, pub := newTestService(st)
	aud := &fakeAuditor{}
	s.WithAudit(aud)
	pub.connected = map[string]bool{targetID: true}

	if err := s.End(context.Background(), "tech", "p1"); err != nil {
		t.Fatal(err)
	}
	if len(pub.events) != 0 {
		t.Fatal("encerrar aviso pessoal não deve usar BroadcastAll")
	}
	if len(pub.userEvent[targetID]) != 1 {
		t.Fatalf("esperava 1 evento para o usuário, veio %d", len(pub.userEvent[targetID]))
	}
	if _, list := decodeEvent(t, pub.userEvent[targetID][0]); len(list) != 0 {
		t.Errorf("lista após encerrar = %+v", list)
	}
	if len(aud.entries) != 1 || aud.entries[0].TargetType != TargetUser || aud.entries[0].TargetID != targetID {
		t.Errorf("auditoria = %+v", aud.entries)
	}
}

// Falha na auditoria não desfaz o envio.
func TestAuditErroNaoFalhaEnvio(t *testing.T) {
	st := &fakeStore{}
	s, _ := newTestService(st)
	s.WithAudit(&fakeAuditor{err: errors.New("audit fora")})
	if _, err := s.Send(context.Background(), "tech", validInput()); err != nil {
		t.Fatalf("erro = %v", err)
	}
}

func TestView(t *testing.T) {
	u1 := uuid.NewString()
	u2 := uuid.NewString()
	st := &fakeStore{active: []Announcement{
		{ID: "g1", TargetType: TargetAll},
		{ID: "p1", TargetType: TargetUser, TargetID: u1},
	}}
	s, _ := newTestService(st)
	v1, err := s.View(context.Background(), u1)
	if err != nil || v1.CanManage || len(v1.Announcements) != 2 {
		t.Errorf("view u1 = %+v, %v", v1, err)
	}
	v2, err := s.View(context.Background(), u2)
	if err != nil || len(v2.Announcements) != 1 || v2.Announcements[0].ID != "g1" {
		t.Errorf("view u2 = %+v, %v", v2, err)
	}
	if v, _ := s.View(context.Background(), "TECH"); !v.CanManage {
		t.Error("o time tech pode enviar (sem depender de caixa)")
	}
	falha := errors.New("banco fora")
	s, _ = newTestService(&fakeStore{err: falha})
	if _, err := s.View(context.Background(), u1); !errors.Is(err, falha) {
		t.Errorf("err = %v", err)
	}
}

func TestRepositoryTargetLabelSemBanco(t *testing.T) {
	repo := NewRepository(nil)
	if label, err := repo.TargetLabel(context.Background(), TargetAll, ""); err != nil || label != "" {
		t.Errorf("TargetAll = %q, %v", label, err)
	}
	if _, err := repo.TargetLabel(context.Background(), "canal", ""); !errors.Is(err, ErrInvalid) {
		t.Errorf("tipo inválido = %v", err)
	}
}
