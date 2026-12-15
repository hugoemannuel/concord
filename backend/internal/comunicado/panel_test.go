package comunicado

import (
	"context"
	"errors"
	"reflect"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/admin"
)

var t0 = time.Date(2026, 12, 14, 12, 0, 0, 0, time.UTC)

// fakeJournal: o histórico em memória, com a mesma regra de tempo do banco.
type fakeJournal struct {
	mu       sync.Mutex
	entries  []Entry
	at       []time.Time
	results  map[string]Result
	openErr  error
	searched string
	accounts []Account
	onClose  func()
}

func newFakeJournal() *fakeJournal { return &fakeJournal{results: map[string]Result{}} }

func (f *fakeJournal) Open(_ context.Context, e Entry, at time.Time) (string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.openErr != nil {
		return "", f.openErr
	}
	f.entries = append(f.entries, e)
	f.at = append(f.at, at)
	return string(rune('a' + len(f.entries) - 1)), nil
}

func (f *fakeJournal) Close(_ context.Context, id string, res Result, _ time.Time) error {
	if f.onClose != nil {
		f.onClose()
	}
	f.mu.Lock()
	defer f.mu.Unlock()
	f.results[id] = res
	return nil
}

func (f *fakeJournal) Recent(context.Context, int) ([]Envio, error) {
	out := []Envio{}
	for i, e := range f.entries {
		if !e.Test {
			out = append(out, Envio{ID: string(rune('a' + i)), Text: e.Text, All: e.All, Recipients: e.Recipients})
		}
	}
	return out, nil
}

func (f *fakeJournal) TestedSince(_ context.Context, authorID, text string, since time.Time) (bool, error) {
	for i, e := range f.entries {
		if e.Test && e.AuthorID == authorID && e.Text == text && !f.at[i].Before(since) && f.results[string(rune('a'+i))].Sent == 1 {
			return true, nil
		}
	}
	return false, nil
}

func (f *fakeJournal) SentToAllSince(_ context.Context, text string, since time.Time) (bool, error) {
	for i, e := range f.entries {
		if !e.Test && e.All && e.Text == text && !f.at[i].Before(since) {
			return true, nil
		}
	}
	return false, nil
}

func (f *fakeJournal) SearchAccounts(_ context.Context, q string, _ int) ([]Account, error) {
	f.searched = q
	return f.accounts, nil
}

// fakeAudit: a auditoria do painel (admin_audit_log) em memória.
type fakeAudit struct {
	entries []admin.Entry
	err     error
}

func (f *fakeAudit) Record(_ context.Context, e admin.Entry) error {
	f.entries = append(f.entries, e)
	return f.err
}

type panel struct {
	s     *Service
	bot   *fakeBot
	j     *fakeJournal
	audit *fakeAudit
	now   *time.Time
}

func newPanel() panel {
	b, j, a := &fakeBot{}, newFakeJournal(), &fakeAudit{}
	now := t0
	s := NewService(fakeAccounts{ids: []string{ana, bia, caio}}, b, 100).WithJournal(j).WithDirectory(j).WithAudit(a)
	s.now = func() time.Time { return now }
	return panel{s: s, bot: b, j: j, audit: a, now: &now}
}

// A rota interna (VPS) também entra no histórico, com o resultado.
func TestSendPelaVPSEntraNoHistorico(t *testing.T) {
	p := newPanel()
	p.bot.fail = map[string]bool{bia: true}
	if _, err := p.s.Send(context.Background(), Input{Text: "Oi", All: true}); err != nil {
		t.Fatal(err)
	}
	want := Entry{ViaVPS: true, Text: "Oi", All: true, Recipients: 3}
	if len(p.j.entries) != 1 || p.j.entries[0] != want {
		t.Fatalf("histórico = %+v, quer %+v", p.j.entries, want)
	}
	if got := p.j.results["a"]; got.Sent != 2 || !reflect.DeepEqual(got.Failed, []string{bia}) {
		t.Fatalf("resultado gravado = %+v", got)
	}
}

// "Mandar só para mim": só quem pediu recebe, e fica gravado como teste.
func TestTesteVaiSoParaQuemPediu(t *testing.T) {
	p := newPanel()
	res, err := p.s.Test(context.Background(), ana, " Oi ")
	if err != nil {
		t.Fatal(err)
	}
	if res.Sent != 1 || !reflect.DeepEqual(p.bot.sent, []string{ana}) {
		t.Fatalf("resultado = %+v, destinatários = %v", res, p.bot.sent)
	}
	want := Entry{AuthorID: ana, Test: true, Text: "Oi", Recipients: 1}
	if p.j.entries[0] != want {
		t.Fatalf("histórico = %+v, quer %+v", p.j.entries[0], want)
	}
}

// Pelo painel, ninguém recebe sem o teste do mesmo texto antes.
func TestPainelSemTesteNaoEnvia(t *testing.T) {
	p := newPanel()
	if _, err := p.s.Test(context.Background(), ana, "Outro texto"); err != nil {
		t.Fatal(err)
	}
	p.bot.sent = nil
	_, err := p.s.SendAs(context.Background(), ana, Input{Text: "Oi", All: true})
	if !errors.Is(err, ErrNotTested) {
		t.Fatalf("err = %v, quer ErrNotTested", err)
	}
	if len(p.bot.sent) != 0 {
		t.Fatalf("enviou sem teste: %v", p.bot.sent)
	}
}

// O teste de outra pessoa do time não libera, e o teste velho também não.
func TestPainelTesteDeOutroOuVelhoNaoLibera(t *testing.T) {
	p := newPanel()
	ctx := context.Background()
	if _, err := p.s.Test(ctx, bia, "Oi"); err != nil {
		t.Fatal(err)
	}
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", All: true}); !errors.Is(err, ErrNotTested) {
		t.Fatalf("teste da bia liberou a ana: err = %v", err)
	}
	if _, err := p.s.Test(ctx, ana, "Oi"); err != nil {
		t.Fatal(err)
	}
	*p.now = t0.Add(TestValidFor + time.Minute)
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", All: true}); !errors.Is(err, ErrNotTested) {
		t.Fatalf("teste vencido liberou: err = %v", err)
	}
}

// Teste que não chegou (a DM falhou) também não libera.
func TestPainelTesteQueFalhouNaoLibera(t *testing.T) {
	p := newPanel()
	ctx := context.Background()
	p.bot.fail = map[string]bool{ana: true}
	if _, err := p.s.Test(ctx, ana, "Oi"); err != nil {
		t.Fatal(err)
	}
	p.bot.fail = nil
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", All: true}); !errors.Is(err, ErrNotTested) {
		t.Fatalf("err = %v, quer ErrNotTested", err)
	}
}

func TestPainelDepoisDoTesteEnviaComAutor(t *testing.T) {
	p := newPanel()
	ctx := context.Background()
	if _, err := p.s.Test(ctx, ana, "Oi"); err != nil {
		t.Fatal(err)
	}
	p.bot.sent = nil
	res, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", To: []string{bia, caio}})
	if err != nil {
		t.Fatal(err)
	}
	if res.Sent != 2 || !reflect.DeepEqual(p.bot.sent, []string{bia, caio}) {
		t.Fatalf("resultado = %+v, destinatários = %v", res, p.bot.sent)
	}
	want := Entry{AuthorID: ana, Text: "Oi", Recipients: 2}
	if p.j.entries[1] != want {
		t.Fatalf("histórico = %+v, quer %+v", p.j.entries[1], want)
	}
}

// O mesmo texto para todas as contas de novo, em poucos minutos, pede
// confirm_repeat (vale também quando o primeiro saiu pela VPS).
func TestPainelRepetidoParaTodosPedeConfirmacao(t *testing.T) {
	p := newPanel()
	ctx := context.Background()
	if _, err := p.s.Send(ctx, Input{Text: "Oi", All: true}); err != nil {
		t.Fatal(err)
	}
	if _, err := p.s.Test(ctx, ana, "Oi"); err != nil {
		t.Fatal(err)
	}
	p.bot.sent = nil
	*p.now = t0.Add(RepeatWindow - time.Minute)
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", All: true}); !errors.Is(err, ErrRepeated) {
		t.Fatalf("err = %v, quer ErrRepeated", err)
	}
	if len(p.bot.sent) != 0 {
		t.Fatalf("repetiu sem confirmar: %v", p.bot.sent)
	}
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", All: true, ConfirmRepeat: true}); err != nil {
		t.Fatalf("com confirm_repeat: %v", err)
	}
	if len(p.bot.sent) != 3 {
		t.Fatalf("destinatários = %v", p.bot.sent)
	}
}

// Passada a janela, o mesmo texto vai sem confirmação a mais; para uma lista
// (ex.: repetir com quem faltou) a trava não vale.
func TestPainelRepetidoForaDaJanelaOuParaLista(t *testing.T) {
	p := newPanel()
	ctx := context.Background()
	if _, err := p.s.Test(ctx, ana, "Oi"); err != nil {
		t.Fatal(err)
	}
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", All: true}); err != nil {
		t.Fatal(err)
	}
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", To: []string{bia}}); err != nil {
		t.Fatalf("lista depois de todos: %v", err)
	}
	*p.now = t0.Add(RepeatWindow + time.Minute)
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", All: true}); err != nil {
		t.Fatalf("fora da janela: %v", err)
	}
}

// Sem conseguir abrir o histórico, nada sai: todo envio deixa rastro.
func TestSemHistoricoNadaSai(t *testing.T) {
	p := newPanel()
	p.j.openErr = errors.New("banco fora")
	if _, err := p.s.Send(context.Background(), Input{Text: "Oi", All: true}); err == nil {
		t.Fatal("quer erro")
	}
	if len(p.bot.sent) != 0 {
		t.Fatalf("enviou sem histórico: %v", p.bot.sent)
	}
}

// Enquanto envia, Progress diz para quantas contas vai e quantas já foram;
// no fim, volta a nil.
func TestProgressDuranteOEnvio(t *testing.T) {
	p := newPanel()
	var seen []Progress
	p.bot.after = func(string) {
		if pr := p.s.Progress(); pr != nil {
			seen = append(seen, *pr)
		}
	}
	p.bot.fail = map[string]bool{bia: true}
	if p.s.Progress() != nil {
		t.Fatal("andamento antes de enviar")
	}
	if _, err := p.s.Send(context.Background(), Input{Text: "Oi", All: true}); err != nil {
		t.Fatal(err)
	}
	if len(seen) != 2 {
		t.Fatalf("andamentos = %+v", seen)
	}
	last := seen[1]
	// O fakeBot chama after antes de o serviço contar o envio atual.
	if !last.All || last.Recipients != 3 || last.Sent != 1 || last.Failed != 1 || !last.StartedAt.Equal(t0) {
		t.Fatalf("andamento = %+v", last)
	}
	if p.s.Progress() != nil {
		t.Fatal("andamento depois de terminar")
	}
}

func TestOverview(t *testing.T) {
	p := newPanel()
	ctx := context.Background()
	if _, err := p.s.Test(ctx, ana, "Oi"); err != nil {
		t.Fatal(err)
	}
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", All: true}); err != nil {
		t.Fatal(err)
	}
	o, err := p.s.Overview(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if o.Accounts != 3 || o.Sending != nil || len(o.History) != 1 || !o.History[0].All {
		t.Fatalf("visão = %+v", o)
	}
}

// A busca de contas: termo vazio não consulta; o resto vai aparado.
func TestFindAccounts(t *testing.T) {
	p := newPanel()
	p.j.accounts = []Account{{ID: bia, Username: "bia"}}
	got, err := p.s.FindAccounts(context.Background(), "   ")
	if err != nil || len(got) != 0 || p.j.searched != "" {
		t.Fatalf("vazio: %v %v %q", got, err, p.j.searched)
	}
	got, err = p.s.FindAccounts(context.Background(), " bi ")
	if err != nil || len(got) != 1 || p.j.searched != "bi" {
		t.Fatalf("busca: %v %v %q", got, err, p.j.searched)
	}
}

// Cada envio pelo painel (teste ou de verdade) entra na auditoria do painel,
// com o resultado e sem o texto; o da VPS fica só no histórico.
func TestEnvioDoPainelEntraNaAuditoria(t *testing.T) {
	p := newPanel()
	ctx := context.Background()
	if _, err := p.s.Send(ctx, Input{Text: "Pela VPS", All: true}); err != nil {
		t.Fatal(err)
	}
	if _, err := p.s.Test(ctx, ana, "Oi"); err != nil {
		t.Fatal(err)
	}
	p.bot.fail = map[string]bool{caio: true}
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", All: true, ConfirmRepeat: true}); err != nil {
		t.Fatal(err)
	}
	want := []admin.Entry{
		{ActorID: ana, Action: "comunicado.testar", TargetType: "comunicado", TargetID: "b",
			Detail: map[string]any{"todas": false, "destinatarios": 1, "enviados": 1, "sem_receber": 0}},
		{ActorID: ana, Action: "comunicado.enviar", TargetType: "comunicado", TargetID: "c",
			Detail: map[string]any{"todas": true, "destinatarios": 3, "enviados": 2, "sem_receber": 1}},
	}
	if !reflect.DeepEqual(p.audit.entries, want) {
		t.Fatalf("auditoria = %+v\nquer %+v", p.audit.entries, want)
	}
}

// A auditoria fora do ar não desfaz nem esconde o envio (as DMs já saíram).
func TestAuditoriaComErroNaoQuebraOEnvio(t *testing.T) {
	p := newPanel()
	p.audit.err = errors.New("banco fora")
	res, err := p.s.Test(context.Background(), ana, "Oi")
	if err != nil || res.Sent != 1 {
		t.Fatalf("res = %+v, err = %v", res, err)
	}
}

// O número que a pessoa confirmou na tela (expected) precisa ser o de agora:
// se mudou desde que a aba abriu, nada sai. Sem expected (0), como antes.
func TestPainelNumeroDeContasMudou(t *testing.T) {
	p := newPanel()
	ctx := context.Background()
	if _, err := p.s.Test(ctx, ana, "Oi"); err != nil {
		t.Fatal(err)
	}
	p.bot.sent = nil
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", All: true, Expected: 2}); !errors.Is(err, ErrCountChanged) {
		t.Fatalf("err = %v, quer ErrCountChanged", err)
	}
	if len(p.bot.sent) != 0 {
		t.Fatalf("enviou com o número errado: %v", p.bot.sent)
	}
	if _, err := p.s.SendAs(ctx, ana, Input{Text: "Oi", All: true, Expected: 3}); err != nil {
		t.Fatalf("número certo: %v", err)
	}
}

// Quem olha a aba não vê o envio "sem resultado": o andamento só some depois
// de o resultado estar gravado.
func TestAndamentoSoSomeDepoisDoResultado(t *testing.T) {
	p := newPanel()
	during := false
	p.j.onClose = func() { during = p.s.Progress() != nil }
	if _, err := p.s.Send(context.Background(), Input{Text: "Oi", All: true}); err != nil {
		t.Fatal(err)
	}
	if !during || p.s.Progress() != nil {
		t.Fatalf("andamento ao gravar = %v, depois = %v", during, p.s.Progress())
	}
}
