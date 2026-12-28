package ticket

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/permission"
)

const (
	everyone = permission.ViewChannel | permission.SendMessages | permission.ReadHistory
	botPerms = permission.ManageChannels | permission.ManageRoles | permission.AttachFiles
)

// world é um servidor de mentira: o bot, a ana, a equipe e o canal do botão numa categoria.
type world struct {
	*Service
	snap    *permission.Snapshot
	created []*channel.Channel
	rules   []permission.Overwrite
	tickets map[string]Request
	log     []string
	count   int
	addErr  error
}

func newWorld() *world {
	w := &world{tickets: map[string]Request{}}
	w.snap = permission.NewSnapshot("s", "dona", everyone).
		WithRole("robo", 1, botPerms).WithRole("vip", 2, 0).WithRole("mod", 5, permission.ManageMessages).WithRole("adm", 9, permission.Administrator).WithRole("ajuda", 3, 0).
		WithMember("dona").WithMember("ana").WithMember("bia", "vip").WithMember("leo", "mod").WithMember("bot", "robo").
		WithChannel("painel", "text").WithCategory("cat").InCategory("painel", "cat").WithTopic("assunto", "painel", false)
	own := w.snap.Roles["robo"]
	id := "bot"
	own.BotID = &id
	w.snap.Roles["robo"] = own
	perms := permission.NewService(&permission.StaticStore{Snapshots: map[string]*permission.Snapshot{"s": w.snap}})
	w.Service = NewService(w, perms, chans{w}, w)
	return w
}

func (w *world) Name(_ context.Context, _, _, openerID string) (string, error) {
	for id, r := range w.tickets {
		if r.OpenerID == openerID {
			return "ticket-" + r.Username + strings.TrimPrefix(id, "c1"), nil
		}
	}
	return "", nil
}
func (w *world) Count(context.Context, string, string) (int, error) {
	return w.count + len(w.tickets), nil
}
func (w *world) Add(_ context.Context, channelID string, r Request) error {
	if w.addErr == nil {
		w.tickets[channelID] = r
	}
	return w.addErr
}
func (w *world) ServerOf(_ context.Context, botID, channelID string) (string, error) {
	if r, ok := w.tickets[channelID]; ok && r.BotID == botID {
		return r.ServerID, nil
	}
	return "", nil
}
func (w *world) Record(_ context.Context, e audit.Event) {
	w.log = append(w.log, fmt.Sprintf("%s por %s: %s", e.Action, e.ActorID, e.TargetName))
}

type chans struct{ w *world }

func (c chans) Create(_ context.Context, ch *channel.Channel, overwrites ...permission.Overwrite) error {
	ch.ID = fmt.Sprintf("c%d", len(c.w.created)+1)
	c.w.created, c.w.rules = append(c.w.created, ch), overwrites
	c.w.snap.WithChannel(ch.ID, ch.Type, overwrites...)
	return nil
}
func (c chans) Delete(_ context.Context, id string) error {
	delete(c.w.tickets, id)
	delete(c.w.snap.Channels, id)
	c.w.log = append(c.w.log, "apagou "+id)
	return nil
}
func (c chans) FindByID(_ context.Context, id string) (*channel.Channel, error) {
	for _, ch := range c.w.created {
		if ch.ID == id {
			return ch, nil
		}
	}
	return nil, channel.ErrChannelNotFound
}

func request(roles ...string) Request {
	return Request{BotID: "bot", ServerID: "s", FromChannelID: "painel", OpenerID: "ana", Username: "ana", RoleIDs: roles}
}

func (w *world) viewers(channelID string) string {
	var who []string
	for id := range w.snap.MemberRoles {
		if w.snap.CanView(channelID, id) {
			who = append(who, id)
		}
	}
	slices.Sort(who)
	return strings.Join(who, " ")
}

func names(team []permission.Role) string {
	var out []string
	for _, r := range team {
		out = append(out, r.ID)
	}
	return strings.Join(out, " ")
}

// A categoria fechada para a equipe barraria até quem tem acesso ao canal: o ticket nasce fora dela.
func TestTicketForaDaCategoriaQueAEquipeNaoVe(t *testing.T) {
	w := newWorld()
	w.snap.WithCategory("cat",
		permission.Overwrite{TargetType: permission.TargetRole, TargetID: "everyone", Deny: permission.ViewChannel},
		permission.Overwrite{TargetType: permission.TargetMember, TargetID: "ana", Allow: permission.ViewChannel},
		permission.Overwrite{TargetType: permission.TargetRole, TargetID: "ajuda", Allow: permission.ViewChannel},
	)
	if _, err := w.Open(context.Background(), request()); err != nil {
		t.Fatal(err)
	}
	if ch := w.created[0]; ch.CategoryID != nil {
		t.Errorf("a equipe não vê a categoria %s", *ch.CategoryID)
	}
	w = newWorld()
	w.snap.WithCategory("cat",
		permission.Overwrite{TargetType: permission.TargetRole, TargetID: "everyone", Deny: permission.ViewChannel},
		permission.Overwrite{TargetType: permission.TargetRole, TargetID: "ajuda", Allow: permission.ViewChannel},
	)
	if _, err := w.Open(context.Background(), request("ajuda")); err != nil {
		t.Fatal(err)
	}
	if ch := w.created[0]; ch.CategoryID == nil {
		t.Error("a equipe vê a categoria: o ticket fica nela")
	}
}

// Sem ver canais no servidor, o bot não veria o próprio ticket: melhor nem abrir.
func TestBotQueNaoVeCanaisNaoAbre(t *testing.T) {
	w := newWorld()
	w.snap.Everyone.Permissions = permission.ReadHistory
	if _, err := w.Open(context.Background(), request()); !errors.Is(err, ErrMissingPermissions) {
		t.Errorf("= %v", err)
	}
	if len(w.created) != 0 {
		t.Error("criou o canal")
	}
}

// O bot perdeu o acesso (ou saiu do servidor) antes da primeira mensagem: o canal não fica.
func TestDesfazerNaoDependeDoAcesso(t *testing.T) {
	w := newWorld()
	got, err := w.Open(context.Background(), request())
	if err != nil {
		t.Fatal(err)
	}
	delete(w.snap.MemberRoles, "bot")
	if err := w.Undo(context.Background(), "outro", got.ChannelID); !errors.Is(err, ErrNotTicket) {
		t.Errorf("de outro bot: %v", err)
	}
	if err := w.Undo(context.Background(), "bot", got.ChannelID); err != nil {
		t.Fatal(err)
	}
	if len(w.tickets) != 0 {
		t.Errorf("sobrou: %v", w.tickets)
	}
}

func TestAbrirTicketEPrivado(t *testing.T) {
	w := newWorld()
	got, err := w.Open(context.Background(), request())
	if err != nil {
		t.Fatal(err)
	}
	if got.Name != "ticket-ana" || got.ChannelID != "c1" || names(got.Team) != "adm mod" {
		t.Errorf("= %+v", got)
	}
	if who := w.viewers("c1"); who != "ana bot dona leo" {
		t.Errorf("quem vê o ticket: %s", who)
	}
	if ch := w.created[0]; ch.CategoryID == nil || *ch.CategoryID != "cat" || ch.CreatedBy != "bot" || ch.Type != channel.TypeText {
		t.Errorf("canal: %+v", ch)
	}
	for _, who := range []string{"ana", "leo", "bot"} {
		if perms := w.snap.Channel("c1", who); !permission.Has(perms, permission.SendMessages|permission.ReadHistory|permission.AttachFiles) {
			t.Errorf("%s no ticket: %b", who, perms)
		}
	}
	for _, o := range w.rules { // o bot não tem Adicionar reações: não dá a ninguém
		if o.Allow&permission.AddReactions != 0 {
			t.Errorf("deu o que o bot não tem: %+v", o)
		}
	}
	if len(w.log) != 1 || w.log[0] != "channel.create por bot: ticket-ana" {
		t.Errorf("registro: %v", w.log)
	}
}

func TestQuemAtendeOTicket(t *testing.T) {
	for _, c := range []struct {
		roles     []string
		team, who string
	}{
		{[]string{"ajuda"}, "ajuda", "ana bot dona"},
		{[]string{"vip", "de-outro-servidor"}, "vip", "ana bia bot dona"},
		{[]string{"de-outro-servidor"}, "adm mod", "ana bot dona leo"},
		{[]string{"everyone", "robo"}, "adm mod", "ana bot dona leo"},
	} {
		w := newWorld()
		got, err := w.Open(context.Background(), request(c.roles...))
		if err != nil || names(got.Team) != c.team || w.viewers("c1") != c.who {
			t.Errorf("%v: equipe %q, veem %q, %v", c.roles, names(got.Team), w.viewers("c1"), err)
		}
	}
}

func TestTicketAPartirDeUmTopicoOuDeCanalSolto(t *testing.T) {
	w := newWorld()
	r := request()
	r.FromChannelID = "assunto"
	if _, err := w.Open(context.Background(), r); err != nil || w.created[0].CategoryID == nil {
		t.Errorf("do tópico: %v, %+v", err, w.created)
	}
	w = newWorld()
	w.snap.InCategory("painel", "")
	if _, err := w.Open(context.Background(), request()); err != nil || w.created[0].CategoryID != nil {
		t.Errorf("de canal solto: %v, %+v", err, w.created)
	}
}

func TestUmTicketPorPessoa(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	if _, err := w.Open(ctx, request()); err != nil {
		t.Fatal(err)
	}
	var open *AlreadyOpenError
	if _, err := w.Open(ctx, request()); !errors.As(err, &open) || open.Channel != "ticket-ana" || !strings.Contains(open.Error(), "ticket-ana") {
		t.Errorf("segundo ticket: %v", err)
	}
	if err := w.Close(ctx, "bot", "c1"); err != nil {
		t.Fatal(err)
	}
	if _, err := w.Open(ctx, request()); err != nil {
		t.Errorf("depois de fechar: %v", err)
	}
	if len(w.created) != 2 {
		t.Errorf("canais criados: %d", len(w.created))
	}
}

func TestPoucosTicketsPorHora(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	for i := range perHour {
		if _, err := w.Open(ctx, request()); err != nil {
			t.Fatalf("ticket %d: %v", i+1, err)
		}
		if err := w.Close(ctx, "bot", w.created[i].ID); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := w.Open(ctx, request()); !errors.Is(err, ErrTooFast) || len(w.created) != perHour {
		t.Errorf("mais um: %v", err)
	}
	other := request()
	other.OpenerID, other.Username = "bia", "bia"
	if _, err := w.Open(ctx, other); err != nil {
		t.Errorf("outra pessoa: %v", err)
	}
}

func TestTicketRecusado(t *testing.T) {
	ctx := context.Background()
	w := newWorld()
	w.opening.Store("bot|s|ana", true)
	if _, err := w.Open(ctx, request()); !errors.Is(err, ErrBusy) {
		t.Errorf("clique dobrado: %v", err)
	}
	w = newWorld()
	w.count = MaxOpen
	if _, err := w.Open(ctx, request()); !errors.Is(err, ErrTooMany) {
		t.Errorf("servidor cheio: %v", err)
	}
	for _, missing := range []int64{permission.ManageChannels, permission.ManageRoles} {
		w = newWorld()
		w.snap.Roles["robo"] = permission.Role{ID: "robo", Permissions: botPerms &^ missing}
		if _, err := w.Open(ctx, request()); !errors.Is(err, ErrMissingPermissions) || len(w.created) > 0 {
			t.Errorf("sem a permissão %d: %v", missing, err)
		}
	}
	r := request()
	r.ServerID = "outro"
	if _, err := newWorld().Open(ctx, r); err == nil {
		t.Error("abriu num servidor que não existe")
	}
}

// Sem a anotação, ninguém conseguiria fechar: o canal que acabou de nascer sai.
func TestTicketQueNaoFoiAnotadoNaoDeixaCanal(t *testing.T) {
	for _, c := range []struct{ fail, want error }{{errTaken, ErrBusy}, {context.DeadlineExceeded, context.DeadlineExceeded}} {
		w := newWorld()
		w.addErr = c.fail
		if _, err := w.Open(context.Background(), request()); !errors.Is(err, c.want) {
			t.Errorf("= %v; quer %v", err, c.want)
		}
		if len(w.log) != 1 || w.log[0] != "apagou c1" {
			t.Errorf("sobrou canal: %v", w.log)
		}
	}
}

func TestFecharSoOQueETicketDesteBot(t *testing.T) {
	ctx := context.Background()
	w := newWorld()
	if _, err := w.Open(ctx, request()); err != nil {
		t.Fatal(err)
	}
	w.log = nil
	for _, c := range [][2]string{{"bot", "painel"}, {"outro", "c1"}, {"bot", ""}} {
		if err := w.Close(ctx, c[0], c[1]); !errors.Is(err, ErrNotTicket) {
			t.Errorf("%s fechando %s: %v", c[0], c[1], err)
		}
	}
	perms := w.snap.Roles["robo"]
	w.snap.Roles["robo"] = permission.Role{ID: "robo"}
	if err := w.Close(ctx, "bot", "c1"); !errors.Is(err, ErrMissingPermissions) {
		t.Errorf("sem Gerenciar canais: %v", err)
	}
	if len(w.log) > 0 {
		t.Errorf("apagou o que não devia: %v", w.log)
	}
	w.snap.Roles["robo"] = perms
	if err := w.Close(ctx, "bot", "c1"); err != nil || strings.Join(w.log, "; ") != "apagou c1; channel.delete por bot: ticket-ana" {
		t.Errorf("fechar: %v, %v", err, w.log)
	}
}
