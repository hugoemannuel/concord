package topic

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

func ptr[T any](v T) *T { return &v }

func TestCriarTopico(t *testing.T) {
	tests := []struct {
		name, user, parent string
		in                 CreateInput
		want               error
	}{
		{"membro cria do zero", "ana", "geral", CreateInput{Name: "  Sorvete\nde hoje "}, nil},
		{"a partir de mensagem do canal", "ana", "geral", CreateInput{Name: "x", SourceMessageID: ptr("m1")}, nil},
		{"mensagem de outro canal", "dono", "secreto", CreateInput{Name: "x", SourceMessageID: ptr("m1")}, ErrInvalidSource},
		{"sem nome", "ana", "geral", CreateInput{Name: "  "}, ErrInvalidName},
		{"nome comprido", "ana", "geral", CreateInput{Name: strings.Repeat("é", 101)}, ErrInvalidName},
		{"prazo fora da lista", "ana", "geral", CreateInput{Name: "x", AutoArchiveMinutes: 5}, ErrInvalidArchive},
		{"sem enviar mensagens", "mudo", "geral", CreateInput{Name: "x"}, permission.ErrMissingPermission},
		{"canal que não vê", "ana", "secreto", CreateInput{Name: "x"}, permission.ErrChannelNotFound},
		{"canal que não existe", "ana", "nada", CreateInput{Name: "x"}, permission.ErrChannelNotFound},
		{"canal de sistema", "ana", "musica", CreateInput{Name: "x"}, ErrInvalidParent},
		{"fórum só recebe post", "ana", "forum", CreateInput{Name: "x"}, ErrInvalidParent},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := newRig(t)
			got, err := r.Create(r.ctx, tt.user, tt.parent, tt.in)
			if !errors.Is(err, tt.want) {
				t.Fatalf("err = %v, queria %v", err, tt.want)
			}
			if tt.want != nil {
				return
			}
			if !*got.Joined || got.AutoArchiveMinutes != DefaultAutoArchive || strings.ContainsAny(got.Name, "\n") {
				t.Errorf("tópico: %+v", got)
			}
			if !reflect.DeepEqual(r.events.log, []string{"topic:create>geral"}) {
				t.Errorf("eventos: %v", r.events.log)
			}
			if perms, _ := r.perms.ChannelPerms(r.ctx, got.ID, "bia"); !permission.Has(perms, permission.SendMessages) {
				t.Error("o tópico já nasce com a permissão do canal")
			}
		})
	}
}

func TestMensagemAbreUmTopicoSo(t *testing.T) {
	r := newRig(t)
	in := CreateInput{Name: "x", SourceMessageID: ptr("m1")}
	first, err := r.Create(r.ctx, "ana", "geral", in)
	if err != nil {
		t.Fatal(err)
	}
	var exists *ExistsError
	if _, err := r.Create(r.ctx, "bia", "geral", in); !errors.As(err, &exists) || exists.Topic.ID != first.ID {
		t.Errorf("o segundo recebe o que já existe: %v", err)
	}

	r = newRig(t)
	r.store.raceSource = true
	if _, err := r.Create(r.ctx, "bia", "geral", in); !errors.As(err, &exists) || exists.Topic.ID != "outro" {
		t.Errorf("na corrida também: %v", err)
	}
	if r.slow.released != 1 {
		t.Error("tópico que não saiu devolve a vez do modo lento")
	}
}

func TestLimitesAoCriar(t *testing.T) {
	r := newRig(t)
	r.slow.err = errors.New("modo lento")
	if _, err := r.Create(r.ctx, "ana", "geral", CreateInput{Name: "x"}); err != r.slow.err {
		t.Errorf("modo lento do canal vale para abrir tópico: %v", err)
	}
	r.slow.err = nil
	var err error
	for range createLimit + 1 {
		_, err = r.Create(r.ctx, "ana", "geral", CreateInput{Name: "x"})
	}
	if !errors.Is(err, ErrTooMany) {
		t.Errorf("teto por pessoa: %v", err)
	}
	if _, err := r.Create(r.ctx, "bia", "geral", CreateInput{Name: "x"}); err != nil {
		t.Errorf("o teto é de cada um: %v", err)
	}
}

func TestEditarTopico(t *testing.T) {
	tests := []struct {
		name, user string
		locked     bool
		change     Change
		want       error
		lockedNow  bool
	}{
		{"quem criou renomeia", "ana", false, Change{Name: ptr("Novo")}, nil, false},
		{"quem criou fecha sem trancar", "ana", false, Change{Closed: ptr(true)}, nil, false},
		{"moderador fecha e tranca", "mod", false, Change{Closed: ptr(true)}, nil, true},
		{"quem criou não reabre o trancado", "ana", true, Change{Closed: ptr(false)}, ErrLocked, true},
		{"nem renomeia", "ana", true, Change{Name: ptr("Novo")}, ErrLocked, true},
		{"moderador reabre", "mod", true, Change{Closed: ptr(false)}, nil, false},
		{"outro membro não edita", "bia", false, Change{Name: ptr("Novo")}, permission.ErrMissingPermission, false},
		{"nome vazio", "ana", false, Change{Name: ptr(" ")}, ErrInvalidName, false},
		{"prazo inválido", "ana", false, Change{AutoArchiveMinutes: ptr(7)}, ErrInvalidArchive, false},
		{"fixar é só no fórum", "mod", false, Change{Pinned: ptr(true)}, ErrInvalidChange, false},
		{"nada a mudar", "ana", false, Change{}, nil, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := newRig(t)
			topic := r.opened(t, "geral")
			if tt.locked {
				if _, err := r.Edit(r.ctx, "mod", topic.ID, Change{Closed: ptr(true)}); err != nil {
					t.Fatal(err)
				}
			}
			if _, err := r.Edit(r.ctx, tt.user, topic.ID, tt.change); !errors.Is(err, tt.want) {
				t.Fatalf("err = %v, queria %v", err, tt.want)
			}
			if got := r.store.topics[topic.ID].Locked; got != tt.lockedNow {
				t.Errorf("trancado = %v", got)
			}
			perms, _ := r.perms.ChannelPerms(r.ctx, topic.ID, "ana")
			if permission.Has(perms, permission.SendMessages) == tt.lockedNow {
				t.Error("a permissão de escrever segue o cadeado na hora")
			}
		})
	}
}

// Texto do nome é texto que o canal inteiro lê: quem perdeu Enviar mensagens não
// publica por ele, nem reabre.
func TestQuemCriouEPerdeuAEscritaNaoEdita(t *testing.T) {
	r := newRig(t)
	topic := r.opened(t, "geral")
	r.store.topics[topic.ID].OwnerID = "mudo"
	for _, change := range []Change{{Name: ptr("recado")}, {Closed: ptr(false)}} {
		if _, err := r.Edit(r.ctx, "mudo", topic.ID, change); !errors.Is(err, permission.ErrMissingPermission) {
			t.Errorf("err = %v", err)
		}
	}
}

func TestEdicaoNaoParaSeOPedidoCai(t *testing.T) {
	r := newRig(t)
	topic := r.opened(t, "geral")
	ctx, cancel := context.WithCancel(r.ctx)
	cancel()
	if _, err := r.Edit(ctx, "mod", topic.ID, Change{Closed: ptr(true)}); err != nil {
		t.Fatal(err)
	}
	if perms, _ := r.perms.ChannelPerms(r.ctx, topic.ID, "ana"); permission.Has(perms, permission.SendMessages) {
		t.Error("fechado no banco tem que estar fechado na memória")
	}
}

func TestPreenchimentoQueFalhaDesfazTudo(t *testing.T) {
	r := newRig(t)
	parent, _ := memChannels{}.FindByID(r.ctx, "forum")
	broken := errors.New("mensagem vazia")
	ctx, cancel := context.WithCancel(r.ctx)
	defer cancel()
	for range createLimit + 5 { // tentativa que falha não conta no teto
		_, err := r.CreateIn(ctx, parent, NewTopic{Name: "x", OwnerID: "ana"}, func(context.Context, *Topic) error {
			cancel() // a pessoa fechou o app no meio
			return broken
		})
		if !errors.Is(err, broken) {
			t.Fatalf("err = %v", err)
		}
	}
	if len(r.store.topics) != 0 || r.slow.released != createLimit+5 {
		t.Errorf("sobraram %d tópicos, vezes devolvidas %d", len(r.store.topics), r.slow.released)
	}
}

func TestPostDeForumFixaEEtiqueta(t *testing.T) {
	r := newRig(t)
	post := r.opened(t, "forum")
	if _, err := r.Edit(r.ctx, "ana", post.ID, Change{Pinned: ptr(true)}); !errors.Is(err, permission.ErrMissingPermission) {
		t.Errorf("quem criou não fixa: %v", err)
	}
	if _, err := r.Edit(r.ctx, "ana", post.ID, Change{TagIDs: &[]string{"a"}}); err != nil {
		t.Errorf("quem criou etiqueta: %v", err)
	}
	if _, err := r.Edit(r.ctx, "ana", post.ID, Change{TagIDs: &[]string{}}); !errors.Is(err, ErrTagRequired) {
		t.Errorf("as regras do fórum valem na edição: %v", err)
	}
	got, err := r.Edit(r.ctx, "mod", post.ID, Change{Pinned: ptr(true)})
	if err != nil || !got.Pinned {
		t.Errorf("moderador fixa: %+v %v", got, err)
	}
	if len(r.audit.events) != 1 {
		t.Errorf("só o que a moderação fez vai para o registro: %+v", r.audit.events)
	}
}

func TestApagarTopicoESoDaModeracao(t *testing.T) {
	r := newRig(t)
	topic := r.opened(t, "geral")
	if err := r.Delete(r.ctx, "ana", topic.ID); !errors.Is(err, permission.ErrMissingPermission) {
		t.Errorf("quem criou não apaga: %v", err)
	}
	if err := r.Delete(r.ctx, "mod", topic.ID); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(r.events.log, []string{"topic:delete>geral"}) || len(r.audit.events) != 1 {
		t.Errorf("eventos %v, registro %v", r.events.log, r.audit.events)
	}
	if err := r.Delete(r.ctx, "mod", topic.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("de novo: %v", err)
	}
}

func TestSeguirSairEVerParticipantes(t *testing.T) {
	r := newRig(t)
	topic := r.opened(t, "geral")
	if got, err := r.Follow(r.ctx, "bia", topic.ID); err != nil || !*got.Joined {
		t.Fatalf("seguir: %+v %v", got, err)
	}
	if ids, err := r.Members(r.ctx, "ana", topic.ID); err != nil || !reflect.DeepEqual(ids, []string{"ana", "bia"}) {
		t.Errorf("participantes: %v %v", ids, err)
	}
	if got, err := r.Leave(r.ctx, "bia", topic.ID); err != nil || *got.Joined {
		t.Fatalf("sair: %+v %v", got, err)
	}
	if want := []string{"topic:joined>bia", "topic:left>bia"}; !reflect.DeepEqual(r.events.log, want) {
		t.Errorf("eventos %v", r.events.log)
	}

	secret := r.opened(t, "secreto")
	for name, do := range map[string]func() error{
		"seguir":        func() error { _, err := r.Follow(r.ctx, "bia", secret.ID); return err },
		"sair":          func() error { _, err := r.Leave(r.ctx, "bia", secret.ID); return err },
		"participantes": func() error { _, err := r.Members(r.ctx, "bia", secret.ID); return err },
		"ver":           func() error { _, err := r.Get(r.ctx, "bia", secret.ID); return err },
		"editar":        func() error { _, err := r.Edit(r.ctx, "bia", secret.ID, Change{}); return err },
	} {
		if err := do(); !errors.Is(err, ErrNotFound) {
			t.Errorf("%s em canal que não vê: %v", name, err)
		}
	}
}

func TestListas(t *testing.T) {
	r := newRig(t)
	for range 3 {
		r.opened(t, "geral")
	}
	page, err := r.List(r.ctx, "bia", "geral", false, nil, 2)
	if err != nil || len(page.Topics) != 2 || !strings.HasSuffix(page.NextCursor, "_t2") {
		t.Errorf("primeira página: %+v %v", page, err)
	}
	if page, err := r.List(r.ctx, "bia", "geral", false, nil, 5); err != nil || page.NextCursor != "" {
		t.Errorf("última página não tem cursor: %+v %v", page, err)
	}
	r.store.topics["t1"].Archived = true
	if page, err := r.List(r.ctx, "mudo", "geral", true, nil, 5); err != nil || len(page.Topics) != 0 {
		t.Errorf("arquivado pede o histórico: %+v %v", page, err)
	}
	if _, err := r.List(r.ctx, "bia", "secreto", false, nil, 5); !errors.Is(err, permission.ErrChannelNotFound) {
		t.Errorf("canal que não vê: %v", err)
	}
	if _, err := r.List(r.ctx, "bia", "nada", false, nil, 5); !errors.Is(err, permission.ErrChannelNotFound) {
		t.Errorf("canal que não existe: %v", err)
	}
	active, err := r.Active(r.ctx, "bia", "s1")
	if err != nil || active[0].Name != "[geral musica] [forum]" {
		t.Errorf("ativos só dos canais que vê: %+v %v", active, err)
	}
	if _, err := r.Active(r.ctx, "estranho", "s1"); !errors.Is(err, permission.ErrNotMember) {
		t.Errorf("quem não é membro: %v", err)
	}
}

func TestCursor(t *testing.T) {
	const id = "7f1c7d2e-7c93-4f0a-9f5e-0a4b7f3f0001"
	c, err := ParseCursor("1700000000123456_" + id)
	if err != nil || c.Encode() != "1700000000123456_"+id {
		t.Errorf("ida e volta: %+v %v", c, err)
	}
	if c, err := ParseCursor(""); c != nil || err != nil {
		t.Errorf("vazio é a primeira página: %v %v", c, err)
	}
	for _, bad := range []string{"x", "12_x", "x_" + id, "12"} {
		if _, err := ParseCursor(bad); !errors.Is(err, ErrInvalidCursor) {
			t.Errorf("%q: %v", bad, err)
		}
	}
	for raw, want := range map[string]int{"": PageSize, "0": PageSize, "10": 10, "9999": PageSize} {
		if got := PageLimit(raw); got != want {
			t.Errorf("limite %q = %d", raw, got)
		}
	}
}
