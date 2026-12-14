package comunicado

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"sync"
	"testing"

	"gin-quickstart/backend/internal/bot"
)

const (
	ana  = "11111111-1111-4111-8111-111111111111"
	bia  = "22222222-2222-4222-8222-222222222222"
	caio = "33333333-3333-4333-8333-333333333333"
)

type fakeAccounts struct {
	ids []string
	err error
}

func (f fakeAccounts) ActiveAccountIDs(context.Context) ([]string, error) { return f.ids, f.err }

type fakeBot struct {
	sent  []string
	texts []string
	fail  map[string]bool
	ctx   context.Context
	after func(userID string)
}

func (f *fakeBot) Notify(ctx context.Context, userID, text string) error {
	f.ctx = ctx
	if f.fail[userID] {
		return errors.New("sem conversa")
	}
	f.sent = append(f.sent, userID)
	f.texts = append(f.texts, text)
	if f.after != nil {
		f.after(userID)
	}
	return nil
}

// blockingBot segura o envio até o teste liberar.
type blockingBot struct {
	entered, release chan struct{}
	once             sync.Once
}

func (b *blockingBot) Notify(context.Context, string, string) error {
	b.once.Do(func() { close(b.entered) })
	<-b.release
	return nil
}

func TestSendParaTodasAsContas(t *testing.T) {
	b := &fakeBot{}
	s := NewService(fakeAccounts{ids: []string{ana, bia, caio}}, b, 100)
	got, err := s.Send(context.Background(), Input{Text: "  Oi, gente!  ", All: true})
	if err != nil {
		t.Fatal(err)
	}
	if got.Sent != 3 || len(got.Failed) != 0 {
		t.Fatalf("resultado = %+v, quer 3 enviados e nenhuma falha", got)
	}
	if !reflect.DeepEqual(b.sent, []string{ana, bia, caio}) {
		t.Fatalf("destinatários = %v", b.sent)
	}
	if b.texts[0] != "Oi, gente!" {
		t.Fatalf("texto = %q, quer sem os espaços das pontas", b.texts[0])
	}
}

// Só para alguns: ids repetidos (ou com maiúsculas) viram um envio só.
func TestSendParaAlgunsSemRepetir(t *testing.T) {
	b := &fakeBot{}
	s := NewService(fakeAccounts{ids: []string{ana, bia, caio}}, b, 100)
	got, err := s.Send(context.Background(), Input{Text: "Oi", To: []string{ana, " " + strings.ToUpper(ana) + " ", bia}})
	if err != nil {
		t.Fatal(err)
	}
	if got.Sent != 2 || !reflect.DeepEqual(b.sent, []string{ana, bia}) {
		t.Fatalf("resultado = %+v, destinatários = %v", got, b.sent)
	}
}

// A falha de um não para o envio: os outros recebem e o id volta em Failed,
// para mandar de novo só a quem faltou.
func TestSendSegueDepoisDeUmaFalha(t *testing.T) {
	b := &fakeBot{fail: map[string]bool{bia: true}}
	s := NewService(fakeAccounts{ids: []string{ana, bia, caio}}, b, 100)
	got, err := s.Send(context.Background(), Input{Text: "Oi", All: true})
	if err != nil {
		t.Fatal(err)
	}
	if got.Sent != 2 || !reflect.DeepEqual(got.Failed, []string{bia}) {
		t.Fatalf("resultado = %+v, quer 2 enviados e a bia em Failed", got)
	}
	if !reflect.DeepEqual(b.sent, []string{ana, caio}) {
		t.Fatalf("destinatários = %v", b.sent)
	}
}

// O pedido cancelado (o curl caiu) não corta o envio no meio.
func TestSendNaoDependeDoPedido(t *testing.T) {
	b := &fakeBot{}
	s := NewService(fakeAccounts{ids: []string{ana}}, b, 100)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := s.Send(ctx, Input{Text: "Oi", All: true}); err != nil {
		t.Fatal(err)
	}
	if b.ctx == nil || b.ctx.Err() != nil {
		t.Fatal("o envio herdou o cancelamento do pedido")
	}
}

func TestSendRecusaPedidoInvalido(t *testing.T) {
	tests := []struct {
		name string
		in   Input
		want error
	}{
		{"texto vazio", Input{Text: "  \n ", All: true}, ErrEmptyText},
		{"texto maior que uma mensagem", Input{Text: strings.Repeat("é", 11), All: true}, ErrTextTooLong},
		{"sem destinatário", Input{Text: "Oi"}, ErrAudience},
		{"all e to juntos", Input{Text: "Oi", All: true, To: []string{ana}}, ErrAudience},
		{"id que não é uuid", Input{Text: "Oi", To: []string{ana, "nicccls"}}, ErrInvalidRecipient},
		{"texto com byte nulo (o banco recusa)", Input{Text: "Oi\x00", All: true}, ErrInvalidText},
		{"conta que não está ativa (visitante, desativada ou que não existe)", Input{Text: "Oi", To: []string{ana, bia}}, ErrInvalidRecipient},
		{"o próprio Salinha Bot", Input{Text: "Oi", To: []string{bot.SalinhaBotID}}, ErrInvalidRecipient},
		{"o Maestro", Input{Text: "Oi", To: []string{bot.UserID}}, ErrInvalidRecipient},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			b := &fakeBot{}
			s := NewService(fakeAccounts{ids: []string{ana}}, b, 10)
			if _, err := s.Send(context.Background(), tt.in); !errors.Is(err, tt.want) {
				t.Fatalf("erro = %v, quer %v", err, tt.want)
			}
			if len(b.sent) != 0 {
				t.Fatalf("enviou a %v com o pedido inválido", b.sent)
			}
		})
	}
}

// Um envio por vez: o primeiro segue mesmo se quem chamou desistir, então o
// segundo pedido (o "mandar de novo") é recusado em vez de duplicar.
func TestSendRecusaEnvioSimultaneo(t *testing.T) {
	entered, release := make(chan struct{}), make(chan struct{})
	b := &blockingBot{entered: entered, release: release}
	s := NewService(fakeAccounts{ids: []string{ana}}, b, 100)
	done := make(chan error, 1)
	go func() {
		_, err := s.Send(context.Background(), Input{Text: "Oi", All: true})
		done <- err
	}()
	<-entered
	if _, err := s.Send(context.Background(), Input{Text: "Oi", All: true}); !errors.Is(err, ErrBusy) {
		t.Fatalf("erro = %v, quer ErrBusy", err)
	}
	close(release)
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	if _, err := s.Send(context.Background(), Input{Text: "Oi", All: true}); err != nil {
		t.Fatalf("depois de terminar devia aceitar de novo: %v", err)
	}
}

// O backend desligando (deploy) no meio do envio: para na hora e devolve em
// Failed quem ficou sem receber, para repetir só com eles.
func TestSendParaNoDesligamento(t *testing.T) {
	stop := make(chan struct{})
	b := &fakeBot{}
	b.after = func(userID string) {
		if userID == ana {
			close(stop)
		}
	}
	s := NewService(fakeAccounts{ids: []string{ana, bia, caio}}, b, 100).StopOn(stop)
	got, err := s.Send(context.Background(), Input{Text: "Oi", All: true})
	if err != nil {
		t.Fatal(err)
	}
	if got.Sent != 1 || !reflect.DeepEqual(got.Failed, []string{bia, caio}) {
		t.Fatalf("resultado = %+v, quer só a ana enviada e bia e caio em Failed", got)
	}
	if !reflect.DeepEqual(b.sent, []string{ana}) {
		t.Fatalf("destinatários = %v", b.sent)
	}
}

// O limite é em letras, não em bytes: 10 "é" cabem em 10.
func TestSendAceitaTextoNoLimite(t *testing.T) {
	b := &fakeBot{}
	s := NewService(fakeAccounts{ids: []string{ana}}, b, 10)
	if _, err := s.Send(context.Background(), Input{Text: strings.Repeat("é", 10), All: true}); err != nil {
		t.Fatal(err)
	}
}

func TestSendFalhaSeNaoListaAsContas(t *testing.T) {
	b := &fakeBot{}
	boom := errors.New("banco fora")
	s := NewService(fakeAccounts{err: boom}, b, 100)
	if _, err := s.Send(context.Background(), Input{Text: "Oi", All: true}); !errors.Is(err, boom) {
		t.Fatalf("erro = %v, quer o do banco", err)
	}
}

func TestParseToken(t *testing.T) {
	strong := strings.Repeat("a", MinTokenLength)
	tests := []struct {
		name    string
		in      string
		want    string
		wantErr error
	}{
		{"vazio: rota desligada", "  ", "", nil},
		{"curto demais", strings.Repeat("a", MinTokenLength-1), "", ErrWeakToken},
		{"no tamanho mínimo", " " + strong + "\n", strong, nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := ParseToken(tt.in)
			if got != tt.want || !errors.Is(err, tt.wantErr) {
				t.Fatalf("ParseToken = %q, %v; quer %q, %v", got, err, tt.want, tt.wantErr)
			}
		})
	}
}
