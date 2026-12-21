package invitelink

import (
	"context"
	"errors"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/audit/audittest"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/server"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// mundo: dois servidores num Postgres de verdade (TEST_DATABASE_URL), com a
// entrada pelo server.Service, como em produção.
type mundo struct {
	t       *testing.T
	ctx     context.Context
	db      *pgxpool.Pool
	repo    *Repository
	svc     *Service
	servers *server.Service
	log     *audittest.Recorder
	turma   string // servidor do dono
	outra   string
	dono    string
}

func novoMundo(t *testing.T) *mundo {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	m := &mundo{t: t, ctx: context.Background(), db: db, repo: NewRepository(db), log: &audittest.Recorder{}}
	m.servers = server.ServerService(server.ServerRepository(db), nil, nil)
	m.servers.SetInviteLinks(m.repo)
	m.svc = NewService(m.repo, m.servers, m.log, server.NewTimedInviteCode)
	m.dono = m.pessoa()
	m.turma, m.outra = m.servidor("Turma"), m.servidor("Outra")
	return m
}

func (m *mundo) exec(sql string, args ...any) {
	m.t.Helper()
	if _, err := m.db.Exec(m.ctx, sql, args...); err != nil {
		m.t.Fatal(err)
	}
}

func (m *mundo) pessoa() string {
	id := uuid.NewString()
	m.exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, "u"+id[:8])
	m.t.Cleanup(func() { m.db.Exec(m.ctx, `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func (m *mundo) servidor(name string) string {
	id := uuid.NewString()
	m.exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, $2, '', $3)`, id, name, m.dono)
	m.exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, id, m.dono)
	m.t.Cleanup(func() { m.db.Exec(m.ctx, `DELETE FROM servers WHERE id = $1`, id) })
	return id
}

func (m *mundo) link(opts Options) *Link {
	m.t.Helper()
	l, err := m.svc.CreateLink(m.ctx, m.turma, m.dono, opts)
	if err != nil {
		m.t.Fatal(err)
	}
	return l
}

func (m *mundo) usos(l *Link) int {
	m.t.Helper()
	var n int
	if err := m.db.QueryRow(m.ctx, `SELECT uses FROM server_invite_links WHERE id = $1`, l.ID).Scan(&n); err != nil {
		m.t.Fatal(err)
	}
	return n
}

// nome único por execução: o banco de teste é compartilhado entre pacotes.
func nomeLivre(prefix string) string { return prefix + "-" + uuid.NewString()[:8] }

func TestLinkProprioAbreOServidorDB(t *testing.T) {
	m := novoMundo(t)
	name := nomeLivre("turma-da-bia")
	if _, err := m.svc.SetName(m.ctx, m.turma, m.dono, strings.ToUpper(name)); err != nil {
		t.Fatal(err)
	}
	// Como escrito, sem hífen e em maiúsculas (o que o app antigo manda).
	for _, typed := range []string{name, strings.ToUpper(name), CodeOf(name), strings.ToLower(CodeOf(name))} {
		if p, err := m.servers.InvitePreview(m.ctx, typed); err != nil || p.ServerID != m.turma {
			t.Errorf("prévia de %q = %+v, %v", typed, p, err)
		}
	}
	ana := m.pessoa()
	if srv, err := m.servers.JoinByCode(m.ctx, name, ana); err != nil || srv.ID != m.turma {
		t.Fatalf("entrar pelo nome: %+v, %v", srv, err)
	}
	// Banido não entra, igual ao convite de hoje.
	bia := m.pessoa()
	m.exec(`INSERT INTO server_bans (server_id, user_id, banned_by) VALUES ($1, $2, $3)`, m.turma, bia, m.dono)
	if _, err := m.servers.JoinByCode(m.ctx, name, bia); !errors.Is(err, server.ErrBanned) {
		t.Errorf("banido pelo nome: %v", err)
	}
	// O código permanente continua valendo junto.
	code, err := m.servers.InviteCode(m.ctx, m.turma, m.dono)
	if err != nil {
		t.Fatal(err)
	}
	if p, err := m.servers.InvitePreview(m.ctx, code); err != nil || p.ServerID != m.turma {
		t.Errorf("código permanente: %+v, %v", p, err)
	}
}

func TestTrocarONomeSoltaOAntigoNaHoraDB(t *testing.T) {
	m := novoMundo(t)
	antigo, novo := nomeLivre("antigo"), nomeLivre("novo")
	set := func(serverID, name string) {
		t.Helper()
		if _, err := m.svc.SetName(m.ctx, serverID, m.dono, name); err != nil {
			t.Fatal(err)
		}
	}
	set(m.turma, antigo)
	if _, err := m.servers.InvitePreview(m.ctx, antigo); err != nil { // põe na memória
		t.Fatal(err)
	}
	set(m.turma, novo)
	if _, err := m.servers.InvitePreview(m.ctx, antigo); !errors.Is(err, server.ErrInvalidCode) {
		t.Errorf("nome antigo depois da troca: %v", err)
	}
	set(m.outra, antigo)
	if p, err := m.servers.InvitePreview(m.ctx, antigo); err != nil || p.ServerID != m.outra {
		t.Errorf("o nome solto é de quem pegou: %+v, %v", p, err)
	}
	if _, err := m.svc.ClearName(m.ctx, m.turma, m.dono); err != nil {
		t.Fatal(err)
	}
	if _, err := m.servers.InvitePreview(m.ctx, novo); !errors.Is(err, server.ErrInvalidCode) {
		t.Errorf("nome tirado: %v", err)
	}
	last, _ := m.log.Last()
	if last.Action != audit.InviteName || len(last.Changes) != 1 || last.Changes[0].Before != novo {
		t.Errorf("auditoria = %+v", last)
	}
	// Tirar de novo não faz nada (nem no registro).
	n := len(m.log.Events())
	if _, err := m.svc.ClearName(m.ctx, m.turma, m.dono); err != nil || len(m.log.Events()) != n {
		t.Errorf("tirar o que não há: %v, %d eventos", err, len(m.log.Events())-n)
	}
}

// O nome "abcd1234" e o código "ABCD1234" são a mesma coisa para quem digita:
// nunca apontam para servidores diferentes.
func TestNomeECodigoNaoColidemDB(t *testing.T) {
	m := novoMundo(t)
	code, err := m.servers.InviteCode(m.ctx, m.outra, m.dono)
	if err != nil {
		t.Fatal(err)
	}
	timed, err := m.svc.CreateLink(m.ctx, m.outra, m.dono, Options{ExpiresIn: 3600})
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{strings.ToLower(code), strings.ToLower(code[:4] + "-" + code[4:]), strings.ToLower(timed.Code)} {
		if _, err := m.svc.SetName(m.ctx, m.turma, m.dono, name); !errors.Is(err, ErrNameTaken) {
			t.Errorf("nome %q igual a um código: %v", name, err)
		}
		if c, err := m.svc.CheckName(m.ctx, m.turma, name); err != nil || c.Available || c.Reason != "taken" {
			t.Errorf("conferir %q: %+v, %v", name, c, err)
		}
	}
	// E um código novo não sai igual a um nome que já existe.
	name := nomeLivre("x")
	if _, err := m.svc.SetName(m.ctx, m.turma, m.dono, name); err != nil {
		t.Fatal(err)
	}
	draws := []string{CodeOf(name), "ZZ" + strings.ToUpper(uuid.NewString()[:8])}
	want := draws[1]
	m.svc.newCode = func() string { c := draws[0]; draws = draws[1:]; return c }
	if l := m.link(Options{}); l.Code != want {
		t.Errorf("código = %q, quer pular o que já é nome (%q)", l.Code, want)
	}
	// Se nascessem juntos, o código permanente ganha sempre.
	m.exec(`UPDATE servers SET invite_code = $2 WHERE id = $1`, m.outra, CodeOf(name))
	if p, err := m.servers.InvitePreview(m.ctx, name); err != nil || p.ServerID != m.outra {
		t.Errorf("colisão forçada: %+v, %v", p, err)
	}
}

// O código que já foi link de alguém não vira nome de outro servidor: os links
// antigos já postados passariam a abrir o servidor de quem pegou.
func TestCodigoAposentadoNaoViraNomeDB(t *testing.T) {
	m := novoMundo(t)
	velhos := map[string]string{}
	// Só letras: o formato "parece um código" não pega, tem que ser a tabela.
	letras := func(prefix string) string {
		return prefix + strings.Map(func(r rune) rune { return 'A' + (r-'0')%7 }, uuid.NewString()[:6])
	}
	trocado, apagado := letras("QA"), letras("QB")
	m.exec(`UPDATE servers SET invite_code = $2 WHERE id = $1`, m.outra, trocado)
	if _, err := m.servers.RotateInviteCode(m.ctx, m.outra); err != nil {
		t.Fatal(err)
	}
	velhos["trocado"] = trocado
	some := m.servidor("Some")
	m.exec(`UPDATE servers SET invite_code = $2 WHERE id = $1`, some, apagado)
	doApagado, err := m.svc.CreateLink(m.ctx, some, m.dono, Options{})
	if err != nil {
		t.Fatal(err)
	}
	m.exec(`DELETE FROM servers WHERE id = $1`, some)
	velhos["de servidor apagado"], velhos["convite de servidor apagado"] = apagado, doApagado.Code
	revogado := m.link(Options{})
	if err := m.svc.DeleteLink(m.ctx, m.turma, revogado.ID, m.dono, ""); err != nil {
		t.Fatal(err)
	}
	velhos["revogado"] = revogado.Code
	for motivo, code := range velhos {
		if _, err := m.svc.SetName(m.ctx, m.turma, m.dono, strings.ToLower(code)); !errors.Is(err, ErrNameTaken) {
			t.Errorf("%s (%s) virou nome: %v", motivo, code, err)
		}
	}
	// Um nome solto não é um código: outro servidor pode ficar com ele.
	if used, err := m.repo.CodeInUse(m.ctx, CodeOf(nomeLivre("solto"))); err != nil || used {
		t.Errorf("nome livre: %v, %v", used, err)
	}
}

func TestNomeEUnicoSemOHifenDB(t *testing.T) {
	m := novoMundo(t)
	name := nomeLivre("galera")
	if _, err := m.svc.SetName(m.ctx, m.turma, m.dono, name); err != nil {
		t.Fatal(err)
	}
	if _, err := m.svc.SetName(m.ctx, m.outra, m.dono, strings.ReplaceAll(name, "-", "")); !errors.Is(err, ErrNameTaken) {
		t.Errorf("mesmo nome sem hífen: %v", err)
	}
	// O próprio servidor pode mudar só o hífen, e o dele aparece livre para ele.
	if c, err := m.svc.CheckName(m.ctx, m.turma, name); err != nil || !c.Available {
		t.Errorf("o meu nome: %+v, %v", c, err)
	}
	if n, err := m.svc.SetName(m.ctx, m.turma, m.dono, strings.ReplaceAll(name, "-", "")); err != nil || n.Name != strings.ReplaceAll(name, "-", "") {
		t.Errorf("mudar o hífen: %+v, %v", n, err)
	}
}

// Dois servidores pedindo o mesmo nome juntos: um leva, o outro lê "em uso".
func TestNomeDisputadoDB(t *testing.T) {
	m := novoMundo(t)
	name := nomeLivre("disputa")
	errs := make([]error, 2)
	var wg sync.WaitGroup
	for i, id := range []string{m.turma, m.outra} {
		wg.Go(func() { _, errs[i] = m.svc.SetName(m.ctx, id, m.dono, name) })
	}
	wg.Wait()
	won, lost := 0, 0
	for _, err := range errs {
		if err == nil {
			won++
		} else if errors.Is(err, ErrNameTaken) {
			lost++
		}
	}
	if won != 1 || lost != 1 {
		t.Errorf("resultados = %v, quer um dono e um em uso", errs)
	}
}

func TestLimiteDeTrocasDB(t *testing.T) {
	m := novoMundo(t)
	now := time.Now()
	m.svc.now = func() time.Time { return now }
	for i := range MaxNameChanges {
		n, err := m.svc.SetName(m.ctx, m.turma, m.dono, nomeLivre("troca"))
		if err != nil || n.ChangesLeft != MaxNameChanges-1-i {
			t.Fatalf("troca %d: %+v, %v", i+1, n, err)
		}
	}
	current, err := m.svc.Name(m.ctx, m.turma)
	if err != nil {
		t.Fatal(err)
	}
	// Salvar o mesmo nome não é troca; outro nome é recusado com a hora de voltar.
	if _, err := m.svc.SetName(m.ctx, m.turma, m.dono, current.Name); err != nil {
		t.Errorf("mesmo nome: %v", err)
	}
	n, err := m.svc.SetName(m.ctx, m.turma, m.dono, nomeLivre("demais"))
	if !errors.Is(err, ErrTooManyChanges) || n.RetryAt == nil || n.Name != current.Name {
		t.Fatalf("além do limite: %+v, %v", n, err)
	}
	// Tirar sempre pode, e não zera a contagem.
	if n, err := m.svc.ClearName(m.ctx, m.turma, m.dono); err != nil || n.Name != "" || n.ChangesLeft != 0 {
		t.Errorf("tirar no limite: %+v, %v", n, err)
	}
	now = now.Add(NameWindow + time.Second)
	if n, err := m.svc.SetName(m.ctx, m.turma, m.dono, nomeLivre("amanha")); err != nil || n.ChangesLeft != MaxNameChanges-1 {
		t.Errorf("no dia seguinte: %+v, %v", n, err)
	}
}

// Limite 1, muita gente junta: entra uma pessoa só.
func TestLimiteDeUsosSemCorridaDB(t *testing.T) {
	m := novoMundo(t)
	l := m.link(Options{MaxUses: 1})
	const n = 8
	people := make([]string, n)
	for i := range people {
		people[i] = m.pessoa()
	}
	errs := make([]error, n)
	var wg sync.WaitGroup
	for i, id := range people {
		wg.Go(func() { _, errs[i] = m.servers.JoinByCode(m.ctx, l.Code, id) })
	}
	wg.Wait()
	in := 0
	for _, err := range errs {
		if err == nil {
			in++
		} else if !errors.Is(err, server.ErrInviteExhausted) {
			t.Errorf("recusa = %v, quer esgotado", err)
		}
	}
	var members int
	if err := m.db.QueryRow(m.ctx, `SELECT COUNT(*) FROM server_members WHERE server_id = $1`, m.turma).Scan(&members); err != nil {
		t.Fatal(err)
	}
	if in != 1 || members != 2 || m.usos(l) != 1 {
		t.Errorf("entraram %d, membros %d, usos %d; quer 1, 2 e 1", in, members, m.usos(l))
	}
}

// A mesma pessoa clicando várias vezes gasta um uso e nunca lê erro.
func TestCliqueDobradoGastaUmUsoDB(t *testing.T) {
	m := novoMundo(t)
	for _, max := range []int{1, 5} {
		l := m.link(Options{MaxUses: max})
		ana := m.pessoa()
		errs := make([]error, 5)
		var wg sync.WaitGroup
		for i := range errs {
			wg.Go(func() { _, errs[i] = m.servers.JoinByCode(m.ctx, l.Code, ana) })
		}
		wg.Wait()
		if err := errors.Join(errs...); err != nil || m.usos(l) != 1 {
			t.Errorf("limite %d: erro %v, usos %d; quer nenhum e 1", max, err, m.usos(l))
		}
	}
}

func TestSoQuemEntraGastaUsoDB(t *testing.T) {
	m := novoMundo(t)
	l := m.link(Options{MaxUses: 5})
	banida := m.pessoa()
	m.exec(`INSERT INTO server_bans (server_id, user_id, banned_by) VALUES ($1, $2, $3)`, m.turma, banida, m.dono)
	if _, err := m.servers.JoinByCode(m.ctx, l.Code, banida); !errors.Is(err, server.ErrBanned) {
		t.Errorf("banida: %v", err)
	}
	if _, err := m.servers.JoinByCode(m.ctx, l.Code, m.dono); err != nil {
		t.Errorf("já membro: %v", err)
	}
	if m.usos(l) != 0 {
		t.Errorf("usos = %d, quer 0", m.usos(l))
	}
	ana := m.pessoa()
	if _, err := m.servers.JoinByCode(m.ctx, l.Code, ana); err != nil || m.usos(l) != 1 {
		t.Errorf("entrar: %v, usos %d", err, m.usos(l))
	}
}

func TestVencidoEEsgotadoDizemPorQueDB(t *testing.T) {
	m := novoMundo(t)
	ana := m.pessoa()
	vencido, esgotado := m.link(Options{ExpiresIn: 1800}), m.link(Options{MaxUses: 1})
	m.exec(`UPDATE server_invite_links SET expires_at = NOW() - INTERVAL '1 second' WHERE id = $1`, vencido.ID)
	m.exec(`UPDATE server_invite_links SET uses = 1, last_used_at = NOW() WHERE id = $1`, esgotado.ID)
	for code, want := range map[string]error{vencido.Code: server.ErrInviteExpired, esgotado.Code: server.ErrInviteExhausted} {
		if _, err := m.servers.InvitePreview(m.ctx, code); !errors.Is(err, want) || !errors.Is(err, server.ErrInvalidCode) {
			t.Errorf("prévia: %v, quer %v", err, want)
		}
		if _, err := m.servers.JoinByCode(m.ctx, code, ana); !errors.Is(err, want) {
			t.Errorf("entrar: %v, quer %v", err, want)
		}
	}
	// Nenhum dos dois aparece na lista.
	if links, err := m.svc.ActiveLinks(m.ctx, m.turma, ""); err != nil || len(links) != 0 {
		t.Errorf("ativos = %+v, %v", links, err)
	}
	// A faxina respeita o prazo da mensagem.
	if _, err := m.repo.DeleteStale(m.ctx, time.Now().Add(-StaleGrace)); err != nil {
		t.Fatal(err)
	}
	if _, err := m.servers.InvitePreview(m.ctx, vencido.Code); !errors.Is(err, server.ErrInviteExpired) {
		t.Errorf("apagou antes da hora: %v", err)
	}
	m.exec(`UPDATE server_invite_links SET expires_at = expires_at - INTERVAL '8 days', last_used_at = last_used_at - INTERVAL '8 days'`)
	vivo := m.link(Options{})
	m.svc.sweep(m.ctx)
	for _, code := range []string{vencido.Code, esgotado.Code} {
		_, err := m.repo.Resolve(m.ctx, code)
		if server.ErrInviteExpired == err || server.ErrInviteExhausted == err || !errors.Is(err, server.ErrInvalidCode) {
			t.Errorf("%s ficou no banco (%v)", code, err)
		}
	}
	if used, _ := m.repo.CodeInUse(m.ctx, vivo.Code); !used {
		t.Error("a faxina levou um convite que vale")
	}
}

// O desligamento do servidor encerra a faxina.
func TestFaxinaParaComOContextoDB(t *testing.T) {
	m := novoMundo(t)
	ctx, cancel := context.WithCancel(m.ctx)
	cancel()
	done := make(chan struct{})
	go func() { m.svc.Run(ctx); close(done) }()
	select {
	case <-done:
	case <-time.After(10 * time.Second):
		t.Fatal("a faxina não parou")
	}
}

func TestListarERevogarDB(t *testing.T) {
	m := novoMundo(t)
	ana := m.pessoa()
	deAna, err := m.svc.CreateLink(m.ctx, m.turma, ana, Options{ExpiresIn: 86400, MaxUses: 10})
	if err != nil {
		t.Fatal(err)
	}
	doDono := m.link(Options{})
	all, err := m.svc.ActiveLinks(m.ctx, m.turma, "")
	if err != nil || len(all) != 2 || all[0].CreatorName == "" {
		t.Fatalf("todos = %+v, %v", all, err)
	}
	mine, err := m.svc.ActiveLinks(m.ctx, m.turma, ana)
	if err != nil || len(mine) != 1 || mine[0].ID != deAna.ID || mine[0].ExpiresAt == nil {
		t.Fatalf("da ana = %+v, %v", mine, err)
	}
	// Ana não apaga o do dono, nem ninguém apaga por outro servidor.
	if err := m.svc.DeleteLink(m.ctx, m.turma, doDono.ID, ana, ana); !errors.Is(err, ErrLinkNotFound) {
		t.Errorf("revogar o de outra pessoa: %v", err)
	}
	if err := m.svc.DeleteLink(m.ctx, m.outra, doDono.ID, m.dono, ""); !errors.Is(err, ErrLinkNotFound) {
		t.Errorf("revogar por outro servidor: %v", err)
	}
	if _, err := m.servers.InvitePreview(m.ctx, deAna.Code); err != nil {
		t.Fatal(err)
	}
	if err := m.svc.DeleteLink(m.ctx, m.turma, deAna.ID, m.dono, ""); err != nil {
		t.Fatal(err)
	}
	if _, err := m.servers.InvitePreview(m.ctx, deAna.Code); !errors.Is(err, server.ErrInvalidCode) {
		t.Errorf("revogado continua na prévia: %v", err)
	}
	for _, e := range m.log.Events() {
		for _, c := range e.Changes {
			if c.After == deAna.Code || c.After == doDono.Code {
				t.Errorf("o código foi para a auditoria: %+v", e)
			}
		}
	}
	last, _ := m.log.Last()
	if last.Action != audit.InviteLinkDelete || last.TargetID != deAna.ID {
		t.Errorf("auditoria = %+v", last)
	}
}

func TestTetoDeConvitesAtivosDB(t *testing.T) {
	m := novoMundo(t)
	m.exec(`INSERT INTO server_invite_links (id, code, server_id, created_by)
		SELECT gen_random_uuid(), upper(substr(md5(random()::text), 1, 12)), $1, $2 FROM generate_series(1, $3::int)`, m.turma, m.dono, MaxActiveLinks-1)
	errs := make([]error, 4)
	var wg sync.WaitGroup
	for i := range errs {
		wg.Go(func() { _, errs[i] = m.svc.CreateLink(m.ctx, m.turma, m.dono, Options{}) })
	}
	wg.Wait()
	created := 0
	for _, err := range errs {
		if err == nil {
			created++
		} else if !errors.Is(err, ErrTooManyLinks) {
			t.Errorf("recusa = %v", err)
		}
	}
	if created != 1 {
		t.Errorf("criou %d com uma vaga só", created)
	}
	// Um vencido abre vaga.
	m.exec(`UPDATE server_invite_links SET expires_at = NOW() WHERE id = (SELECT id FROM server_invite_links WHERE server_id = $1 LIMIT 1)`, m.turma)
	if _, err := m.svc.CreateLink(m.ctx, m.turma, m.dono, Options{}); err != nil {
		t.Errorf("com vaga: %v", err)
	}
}

func TestOpcoesDoConvite(t *testing.T) {
	for _, o := range []Options{{ExpiresIn: 1}, {ExpiresIn: -1800}, {MaxUses: 2}, {MaxUses: -1}, {MaxUses: 1000}} {
		if _, err := (&Service{}).CreateLink(context.Background(), "s", "u", o); !errors.Is(err, ErrInvalidOptions) {
			t.Errorf("%+v: %v", o, err)
		}
	}
}
