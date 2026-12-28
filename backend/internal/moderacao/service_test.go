package moderacao

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"
	"time"
)

var agora = time.Date(2026, 12, 24, 12, 0, 0, 0, time.UTC)

type mundo struct {
	report     ReportInfo
	bot        bool
	team       bool
	notices    map[string]Notice
	events     []string
	active     *Punishment
	expired    []Punishment
	owned      []OwnedServer
	outcomes   []ServerOutcome
	dms        []string
	dmErr      error
	suspendErr error
	serverErr  error
	closed     int
	reopened   int
	reactive   int
	transfers  []string
	deletes    []string
	cleaned    []string
	mails      []string
	seen       int
	seenErr    error
	changed    int
}

func novoMundo() *mundo {
	return &mundo{report: ReportInfo{ID: "den", Open: true, TargetID: "ana"}, notices: map[string]Notice{}}
}

func (m *mundo) service() *Service {
	return NewService(Deps{Store: m, Reports: filaFake{m}, Accounts: contasFake{m}, Bot: m, Cleaner: m, Servers: m, Mail: m, Audit: m,
		Team: func(string) bool { return m.team }, Now: func() time.Time { return agora }})
}

func (m *mundo) IsBot(context.Context, string) (bool, error) { return m.bot, nil }
func (m *mundo) AddNotice(_ context.Context, n Notice) (string, error) {
	n.ID, n.Open, n.Latest = "aviso-1", true, true
	m.notices[n.ID] = n
	return n.ID, nil
}
func (m *mundo) DeleteNotice(_ context.Context, id string) error { delete(m.notices, id); return nil }
func (m *mundo) FindNotice(_ context.Context, id, userID string) (Notice, error) {
	if n, ok := m.notices[id]; ok && n.UserID == userID {
		return n, nil
	}
	return Notice{}, ErrNotFound
}
func (m *mundo) Explain(_ context.Context, id, text string) (bool, error) {
	n := m.notices[id]
	n.Explanation, n.ExplainedAt = text, &agora
	m.notices[id] = n
	return true, nil
}
func (m *mundo) MarkSeen(_ context.Context, id string) (bool, error) {
	m.seen++
	return m.seen == 1, m.seenErr
}
func (m *mundo) HasNotice(context.Context, string) (bool, error) { return len(m.notices) > 0, nil }
func (m *mundo) AddEvent(_ context.Context, _, _, kind string, _ any) error {
	m.events = append(m.events, kind)
	return nil
}
func (m *mundo) Events(context.Context, string) ([]Event, error)     { return []Event{}, nil }
func (m *mundo) Active(context.Context, string) (*Punishment, error) { return m.active, nil }
func (m *mundo) Punish(_ context.Context, p Punishment) (string, error) {
	p.ID = "pun-1"
	m.active = &p
	return p.ID, nil
}
func (m *mundo) SetOutcomes(_ context.Context, _ string, o []ServerOutcome) error {
	m.outcomes = o
	return nil
}
func (m *mundo) Expired(context.Context, time.Time) ([]Punishment, error) { return m.expired, nil }
func (m *mundo) OwnedServers(context.Context, string) ([]OwnedServer, error) {
	return append([]OwnedServer{}, m.owned...), nil
}
func (m *mundo) Notify(_ context.Context, _, text string) error {
	if m.dmErr == nil {
		m.dms = append(m.dms, text)
	}
	return m.dmErr
}
func (m *mundo) Clean(_ context.Context, _, _ string, items []string) error {
	m.cleaned = items
	return nil
}
func (m *mundo) Transfer(_ context.Context, id, _, to string) error {
	m.transfers = append(m.transfers, id+">"+to)
	return m.serverErr
}
func (m *mundo) Delete(_ context.Context, id string) error {
	m.deletes = append(m.deletes, id)
	return nil
}
func (m *mundo) SendBan(_, reason, servers string) { m.mails = append(m.mails, reason+"|"+servers) }
func (m *mundo) Record(context.Context, string, string, string, map[string]any) error {
	return nil
}

type filaFake struct{ m *mundo }

func (f filaFake) Find(context.Context, string) (ReportInfo, error) { return f.m.report, nil }
func (f filaFake) Close(context.Context, string, string, string) error {
	f.m.closed++
	f.m.report.Open = false
	return nil
}
func (f filaFake) Reopen(context.Context, string, string) error {
	f.m.reopened++
	f.m.report.Open = true
	return nil
}
func (f filaFake) Changed() { f.m.changed++ }

type contasFake struct{ m *mundo }

func (c contasFake) Suspend(context.Context, string) (bool, error) {
	return c.m.suspendErr == nil, c.m.suspendErr
}
func (c contasFake) Reactivate(context.Context, string) (bool, error) {
	c.m.reactive++
	c.m.active = nil
	return true, nil
}

var (
	ctx   = context.Background()
	aviso = NoticeInput{Rule: "violencia", Items: []string{ItemBio, ItemAvatar}, Days: 3, Text: " Troque a foto. "}
)

func quer(t *testing.T, got, want error) {
	t.Helper()
	if !errors.Is(got, want) {
		t.Fatalf("erro = %v, quer %v", got, want)
	}
}

func TestAvisoVaiNaDMComPrazoELink(t *testing.T) {
	m := novoMundo()
	quer(t, m.service().Notify(ctx, "time", "den", "https://x.io", aviso), nil)
	dm := m.dms[0]
	for _, want := range []string{"Troque a foto.", "Apologia à violência", "avatar, bio", "27/12/2026 às 09:00", "https://x.io/aviso/aviso-1"} {
		if !strings.Contains(dm, want) {
			t.Errorf("DM sem %q: %s", want, dm)
		}
	}
	if !slices.Equal(m.events, []string{EventNotice}) {
		t.Fatalf("histórico = %v", m.events)
	}
}

func TestAvisoSemDMNaoContaPrazo(t *testing.T) {
	m := novoMundo()
	m.dmErr = errors.New("sem DM")
	quer(t, m.service().Notify(ctx, "time", "den", "", aviso), m.dmErr)
	if len(m.notices) != 0 || len(m.events) != 0 {
		t.Fatal("aviso que não chegou ficou gravado")
	}
}

func TestAvisoInvalido(t *testing.T) {
	for _, in := range []NoticeInput{
		{Rule: "nada", Days: 3, Text: "x"}, {Rule: "odio", Days: 2, Text: "x"}, {Rule: "odio", Days: 3, Text: " "},
		{Rule: "odio", Days: 3, Text: strings.Repeat("á", 501)}, {Rule: "odio", Days: 3, Text: "x", Items: []string{"senha"}},
	} {
		quer(t, novoMundo().service().Notify(ctx, "time", "den", "", in), ErrInvalid)
	}
}

func TestAbrirOAvisoRegistraAVistaEAvisaOTimeUmaVez(t *testing.T) {
	m := novoMundo()
	m.notices["a"] = Notice{ID: "a", UserID: "ana", Open: true, Latest: true}
	s := m.service()
	_, err := s.Notice(ctx, "outra", "a")
	quer(t, err, ErrNotFound)
	if m.seen != 0 {
		t.Fatal("outra conta marcou o aviso como visto")
	}
	for range 2 {
		_, err = s.Notice(ctx, "ana", "a")
		quer(t, err, nil)
	}
	if m.changed != 1 {
		t.Fatalf("fila avisada %d vezes, quero 1", m.changed)
	}
}

func TestFalhaAoRegistrarAVistaNaoEscondeOAviso(t *testing.T) {
	m := novoMundo()
	m.notices["a"] = Notice{ID: "a", UserID: "ana"}
	m.seenErr = errors.New("banco fora")
	_, err := m.service().Notice(ctx, "ana", "a")
	quer(t, err, nil)
	if m.changed != 0 {
		t.Fatal("avisou o time de uma vista que não foi gravada")
	}
}

func TestExplicacaoUmaPorAvisoESoDaPessoa(t *testing.T) {
	m := novoMundo()
	s := m.service()
	quer(t, s.Notify(ctx, "time", "den", "", aviso), nil)
	_, err := s.Explain(ctx, "outra", "aviso-1", "oi")
	quer(t, err, ErrNotFound)
	v, err := s.Explain(ctx, "ana", "aviso-1", " era meme ")
	quer(t, err, nil)
	if v.CanExplain || v.Explanation != "era meme" {
		t.Fatalf("visão = %+v", v)
	}
	_, err = s.Explain(ctx, "ana", "aviso-1", "de novo")
	quer(t, err, ErrAnswered)
}

func TestExplicacaoDepoisDeFinalizadaERecusada(t *testing.T) {
	m := novoMundo()
	m.notices["a"] = Notice{ID: "a", UserID: "ana", Latest: true}
	_, err := m.service().Explain(ctx, "ana", "a", "oi")
	quer(t, err, ErrClosed)
}

func TestLimparTiraEAvisa(t *testing.T) {
	m := novoMundo()
	quer(t, m.service().Clean(ctx, "time", "den", nil), ErrInvalid)
	quer(t, m.service().Clean(ctx, "time", "den", []string{ItemStatus}), nil)
	if !slices.Equal(m.cleaned, []string{ItemStatus}) || !strings.Contains(m.dms[0], "nota") {
		t.Fatalf("limpou %v, dm %v", m.cleaned, m.dms)
	}
}

// A denúncia é do servidor: o perfil do dono não tem nada com isso.
func TestLimparNaoValeParaDenunciaDeServidor(t *testing.T) {
	m := novoMundo()
	m.report.OfServer = true
	quer(t, m.service().Clean(ctx, "time", "den", []string{ItemAvatar}), ErrInvalid)
	if len(m.cleaned) != 0 || len(m.dms) != 0 {
		t.Fatalf("mexeu no perfil do dono: %v, dm %v", m.cleaned, m.dms)
	}
}

func TestSuspenderComPrazoFechaADenuncia(t *testing.T) {
	m := novoMundo()
	quer(t, m.service().Suspend(ctx, "time", "den", SuspendInput{Days: 7, Reason: "regras"}), nil)
	if m.closed != 1 || m.active.Kind != Suspension || !m.active.EndsAt.Equal(agora.Add(7*24*time.Hour)) {
		t.Fatalf("punição = %+v", m.active)
	}
	quer(t, m.service().Suspend(ctx, "time", "den", SuspendInput{Days: 7, Reason: "regras"}), ErrClosed)
	quer(t, m.service().Suspend(ctx, "time", "den", SuspendInput{Days: 5, Reason: "regras"}), ErrInvalid)
}

func TestPunicaoQueFalhaDevolveADenunciaAFila(t *testing.T) {
	m := novoMundo()
	m.suspendErr = errors.New("banco")
	quer(t, m.service().Suspend(ctx, "time", "den", SuspendInput{Reason: "x"}), m.suspendErr)
	if m.active != nil || m.reopened != 1 || len(m.events) != 0 {
		t.Fatal("sobrou punição pela metade")
	}
}

func TestContaProtegidaNaoEPunida(t *testing.T) {
	for _, prepara := range []func(*mundo){func(m *mundo) { m.bot = true }, func(m *mundo) { m.team = true }} {
		m := novoMundo()
		prepara(m)
		quer(t, m.service().Ban(ctx, "time", "den", BanInput{Reason: "x"}), ErrProtected)
	}
	m := novoMundo()
	m.report.TargetID = ""
	quer(t, m.service().Ban(ctx, "time", "den", BanInput{Reason: "x"}), ErrNoTarget)
}

func comServidores() *mundo {
	m := novoMundo()
	m.owned = []OwnedServer{
		{ID: "a", Name: "Alfa", Candidates: []Candidate{{ID: "bia", Name: "Bia"}}},
		{ID: "b", Name: "Beta"}, {ID: "c", Name: "Gama"},
	}
	return m
}

func TestBanirDaDestinoACadaServidorEMandaEmail(t *testing.T) {
	m := comServidores()
	quer(t, m.service().Ban(ctx, "time", "den", BanInput{Reason: "violência", ConfirmDelete: true, Servers: []ServerChoice{
		{ServerID: "a", Action: ServerTransfer, NewOwnerID: "bia"}, {ServerID: "b", Action: ServerDelete},
	}}), nil)
	if !slices.Equal(m.transfers, []string{"a>bia"}) || !slices.Equal(m.deletes, []string{"b"}) || len(m.outcomes) != 3 || m.outcomes[2].Action != ServerKeep {
		t.Fatalf("passou %v, apagou %v, destino %+v", m.transfers, m.deletes, m.outcomes)
	}
	want := "violência|Servidores que você criou. Continuam no ar: Gama. Passaram para outra pessoa: Alfa. Foram apagados: Beta."
	if !slices.Equal(m.mails, []string{want}) {
		t.Fatalf("e-mail = %v", m.mails)
	}
}

func TestBanirConfereOsServidoresAntesDePunir(t *testing.T) {
	for _, c := range []struct {
		escolha ServerChoice
		want    error
	}{
		{ServerChoice{ServerID: "b", Action: ServerDelete}, ErrDeleteConfirm},
		{ServerChoice{ServerID: "a", Action: ServerTransfer, NewOwnerID: "estranho"}, ErrServerChoice},
		{ServerChoice{ServerID: "de-outro", Action: ServerDelete}, ErrServerChoice},
		{ServerChoice{ServerID: "a", Action: "vender"}, ErrServerChoice},
	} {
		m := comServidores()
		quer(t, m.service().Ban(ctx, "time", "den", BanInput{Reason: "x", Servers: []ServerChoice{c.escolha}}), c.want)
		if m.active != nil || m.closed != 0 || len(m.deletes) != 0 || len(m.mails) != 0 {
			t.Fatalf("%+v: agiu antes de conferir", c.escolha)
		}
	}
}

func TestServidorQueFalhaApareceNoHistorico(t *testing.T) {
	m := comServidores()
	m.serverErr = errors.New("saiu do servidor")
	quer(t, m.service().Ban(ctx, "time", "den", BanInput{Reason: "x", Servers: []ServerChoice{{ServerID: "a", Action: ServerTransfer, NewOwnerID: "bia"}}}), nil)
	if !m.outcomes[0].Failed || strings.Contains(m.mails[0], "Passaram") {
		t.Fatalf("destino = %+v, e-mail = %v", m.outcomes, m.mails)
	}
}

func TestReativarSoPelaDenunciaQuePuniu(t *testing.T) {
	m := novoMundo()
	outra := "outra"
	m.active = &Punishment{ID: "p", ReportID: &outra}
	quer(t, m.service().Reactivate(ctx, "time", "den"), ErrNotPunished)
	den := "den"
	m.active = &Punishment{ID: "p", ReportID: &den}
	quer(t, m.service().Reactivate(ctx, "time", "den"), nil)
	if m.reactive != 1 || m.reopened != 1 {
		t.Fatal("não reativou ou não reabriu")
	}
}

func TestSuspensaoVencidaVoltaMasBanimentoNovoNao(t *testing.T) {
	den := "den"
	vencida := Punishment{ID: "p", UserID: "ana", ReportID: &den}
	m := novoMundo()
	m.expired, m.active = []Punishment{vencida}, &vencida
	m.service().ReleaseExpired(ctx)
	if m.reactive != 1 || !slices.Equal(m.events, []string{EventReactivate}) {
		t.Fatal("suspensão vencida não voltou")
	}
	m = novoMundo()
	m.expired, m.active = []Punishment{vencida}, &Punishment{ID: "ban", Kind: Ban}
	m.service().ReleaseExpired(ctx)
	if m.reactive != 0 {
		t.Fatal("soltou quem acabou de ser banido")
	}
}

func TestFinalizarSemPunirSoAvisaQuemFoiAvisado(t *testing.T) {
	m := novoMundo()
	m.service().ReportClosed(ctx, "den", "ana")
	if len(m.dms) != 0 {
		t.Fatal("contou a denúncia a quem não sabia dela")
	}
	m.notices["a"] = Notice{}
	m.service().ReportClosed(ctx, "den", "ana")
	if len(m.dms) != 1 {
		t.Fatal("não avisou")
	}
}

func TestCasoDaDenuncia(t *testing.T) {
	m := comServidores()
	c, err := m.service().Case(ctx, "den")
	quer(t, err, nil)
	if len(c.Servers) != 3 || c.Protected || c.Punishment != nil {
		t.Fatalf("caso = %+v", c)
	}
	m.report.TargetID = ""
	c, err = m.service().Case(ctx, "den")
	quer(t, err, nil)
	if c.Servers == nil || len(c.Servers) != 0 {
		t.Fatal("conta apagada: lista vazia, não nula")
	}
}

func TestReabrir(t *testing.T) {
	m := novoMundo()
	quer(t, m.service().Reopen(ctx, "time", "den"), nil)
	if m.reopened != 1 || !slices.Equal(m.events, []string{EventReopened}) {
		t.Fatal("não reabriu")
	}
}
