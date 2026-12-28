package botevent

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"sync"
	"testing"
	"testing/synctest"
	"time"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/websocket"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/server"
)

const (
	reader = "bot-que-le"
	quiet  = "bot-que-nao-le"
	ana    = "ana"
)

// world: um servidor com dois bots e os canais aberto, privado (só ana) e adulto.
type world struct {
	snap         *permission.Snapshot
	reads        map[string]bool
	mentioned    []string
	participants []string
	broken       error
}

func newWorld() *world {
	everyone := permission.ViewChannel | permission.SendMessages
	hidden := permission.Overwrite{TargetType: permission.TargetRole, TargetID: "everyone", Deny: permission.ViewChannel}
	forAna := permission.Overwrite{TargetType: permission.TargetMember, TargetID: ana, Allow: permission.ViewChannel}
	snap := permission.NewSnapshot("s1", "dono", everyone).
		WithMember(ana).WithMember(reader, "cargo-bot").WithMember(quiet).
		WithRole("cargo-bot", 1, 0).
		WithChannel("aberto", permission.ChannelText).
		WithChannel("privado", permission.ChannelText, hidden, forAna).
		WithChannel("adulto", permission.ChannelText).WithAgeRestricted("adulto").WithAdult(ana, time.Time{}).
		WithTopic("topico", "aberto", false).WithTopic("topico-privado", "privado", false)
	own := snap.Roles["cargo-bot"]
	id := reader
	own.BotID = &id
	snap.Roles["cargo-bot"] = own
	return &world{snap: snap, reads: map[string]bool{reader: true}}
}

func (w *world) Snapshot(context.Context, string) (*permission.Snapshot, error) {
	return w.snap, w.broken
}

func (w *world) ChannelPerms(_ context.Context, channelID, userID string) (int64, error) {
	return w.snap.Channel(channelID, userID), w.broken
}
func (w *world) ChannelServerID(context.Context, string) (string, error) { return "s1", w.broken }

func (w *world) ParentChannel(_ context.Context, channelID string) string {
	if ref, ok := w.snap.Topic(channelID); ok {
		return ref.ParentID
	}
	return channelID
}

func (w *world) Reads(_ context.Context, botID, _ string) (bool, error) { return w.reads[botID], nil }

func (w *world) MentionedUserIDs(context.Context, string, message.Message) ([]string, error) {
	return w.mentioned, nil
}

func (w *world) ConversationParticipantIDs(context.Context, string) ([]string, error) {
	return w.participants, nil
}

func (w *world) AllInstalls(context.Context) (map[string][]string, error) {
	return map[string][]string{"s1": {reader, quiet}}, nil
}

func (w *world) FindMemberByUserID(_ context.Context, serverID, userID string) (*server.ServerMember, error) {
	if userID == "sumiu" {
		return nil, errors.New("não achou")
	}
	return &server.ServerMember{ServerID: serverID, UserID: userID}, nil
}

func (w *world) FindByID(_ context.Context, id string) (*server.Server, error) {
	return &server.Server{ID: id, Name: "Sala"}, nil
}

// inbox é um assinante que guarda tudo ("bot tipo").
type inbox struct {
	mu     sync.Mutex
	wanted []string
	got    []string
	events map[string]Event
	block  chan struct{}
}

func (i *inbox) Wants(botID string) bool { return slices.Contains(i.wanted, botID) }

func (i *inbox) Deliver(botID string, ev Event) {
	if i.block != nil {
		<-i.block
	}
	i.mu.Lock()
	defer i.mu.Unlock()
	i.got = append(i.got, botID+" "+ev.Type)
	i.events[botID] = ev
}

func (i *inbox) take() []string {
	i.mu.Lock()
	defer i.mu.Unlock()
	got := i.got
	i.got = nil
	slices.Sort(got)
	return got
}

type rig struct {
	*Publisher
	world *world
	inbox *inbox
}

// run monta o barramento inteiro numa bolha de tempo falso.
func run(t *testing.T, fn func(t *testing.T, r *rig)) {
	t.Helper()
	synctest.Test(t, func(t *testing.T) {
		ctx, cancel := context.WithCancel(context.Background())
		defer cancel()
		w := newWorld()
		in := &inbox{wanted: []string{reader, quiet}, events: map[string]Event{}}
		bus := NewBus()
		bus.Subscribe("teste", in)
		if err := bus.Start(ctx, Deps{Installs: w, Perms: w, Reader: w, Mentions: w, Conversations: w, Members: w, Servers: w}); err != nil {
			t.Fatal(err)
		}
		fn(t, &rig{Publisher: NewPublisher(websocket.NewHub(), bus), world: w, inbox: in})
	})
}

// after publica e devolve quem recebeu o quê.
func (r *rig) after(publish func()) []string {
	publish()
	synctest.Wait()
	return r.inbox.take()
}

func ptr[T any](v T) *T { return &v }

func post(channelID, author, content string) message.CreateEvent {
	return message.CreateEvent{ServerID: "s1", ChannelID: &channelID, Message: message.Message{ID: "m1", AuthorID: author, ChannelID: &channelID, Content: content}}
}

func TestMensagemDeCanalSoAQuemVeELeOuEOAssunto(t *testing.T) {
	soon := time.Now().Add(time.Hour)
	for name, tt := range map[string]struct {
		event     func() message.CreateEvent
		mentioned []string
		want      []string
	}{
		"canal aberto":         {func() message.CreateEvent { return post("aberto", ana, "oi") }, nil, []string{reader}},
		"tópico":               {func() message.CreateEvent { return post("topico", ana, "oi") }, nil, []string{reader}},
		"canal privado":        {func() message.CreateEvent { return post("privado", ana, "@bot") }, []string{reader, quiet}, nil},
		"tópico privado":       {func() message.CreateEvent { return post("topico-privado", ana, "@bot") }, []string{reader, quiet}, nil},
		"canal 18+":            {func() message.CreateEvent { return post("adulto", ana, "@bot") }, []string{reader, quiet}, nil},
		"menciona quem não lê": {func() message.CreateEvent { return post("aberto", ana, "@bot oi") }, []string{quiet}, []string{reader, quiet}},
		"responde a quem não lê": {func() message.CreateEvent {
			ev := post("aberto", ana, "sim")
			ev.Message.ReplyTo = &message.ReplyPreview{AuthorID: quiet, Content: "quer?"}
			return ev
		}, nil, []string{reader, quiet}},
		"do próprio bot":      {func() message.CreateEvent { return post("aberto", reader, "oi") }, nil, nil},
		"temporária":          {func() message.CreateEvent { ev := post("aberto", ana, "oi"); ev.Message.ExpiresAt = &soon; return ev }, nil, nil},
		"temporária para ele": {func() message.CreateEvent { ev := post("aberto", ana, "@bot"); ev.Message.ExpiresAt = &soon; return ev }, []string{quiet}, []string{quiet}},
		"visualização única": {func() message.CreateEvent {
			ev := post("aberto", ana, "@bot")
			ev.Message.ViewOnce = &message.ViewOnceMedia{}
			return ev
		}, []string{reader, quiet}, nil},
		"cargo próprio do bot": {func() message.CreateEvent {
			ev := post("aberto", ana, "@cargo")
			ev.Message.MentionRoles = []message.RoleMention{{ID: "cargo-bot"}}
			ev.Message.ExpiresAt = &soon // só chega por ser o assunto
			return ev
		}, nil, []string{reader}},
	} {
		t.Run(name, func(t *testing.T) {
			run(t, func(t *testing.T, r *rig) {
				r.world.mentioned = tt.mentioned
				var want []string
				for _, id := range tt.want {
					want = append(want, id+" "+MessageCreate)
				}
				if got := r.after(func() { r.PublishMessageCreate(tt.event()) }); !slices.Equal(got, want) {
					t.Errorf("receberam %v; quer %v", got, want)
				}
			})
		})
	}
}

func TestPermissaoIlegivelNaoEntregaNada(t *testing.T) {
	run(t, func(t *testing.T, r *rig) {
		r.world.broken = errors.New("banco fora")
		got := r.after(func() {
			r.PublishMessageCreate(post("aberto", ana, "oi"))
			r.PublishChannelCreate(channel.CreateEvent{ServerID: "s1", Channel: channel.Channel{ID: "aberto"}})
			r.PublishReactionAdd(message.ReactionEvent{ChannelID: ptr("aberto"), UserID: ana})
		})
		if len(got) != 0 {
			t.Errorf("com o banco fora receberam %v", got)
		}
	})
}

// Quem não lê e foi mencionado não vê o texto que a mensagem citou.
func TestCitacaoEscondidaDeQuemNaoLe(t *testing.T) {
	run(t, func(t *testing.T, r *rig) {
		r.world.mentioned = []string{quiet}
		ev := post("aberto", ana, "@bot resume isso")
		ev.Message.ReplyTo = &message.ReplyPreview{AuthorID: "bia", Content: "segredo"}
		r.after(func() { r.PublishMessageCreate(ev) })
		blind, full := r.inbox.events[quiet], r.inbox.events[reader]
		if strings.Contains(string(blind.JSON()), "segredo") || !strings.Contains(string(blind.JSON()), "resume isso") || !blind.Addressed {
			t.Errorf("quem não lê recebeu %s", blind.JSON())
		}
		if !strings.Contains(string(full.JSON()), "segredo") || full.Addressed {
			t.Errorf("quem lê recebeu %s", full.JSON())
		}
	})
}

// A citação de uma mensagem passageira não vai nem a quem lê, nem na DM.
func TestCitacaoPassageiraNaoVaiANenhumBot(t *testing.T) {
	run(t, func(t *testing.T, r *rig) {
		quote := func(author string) *message.ReplyPreview {
			return &message.ReplyPreview{AuthorID: author, Content: "segredo", Fleeting: true}
		}
		ev := post("topico", ana, "viu?")
		ev.Message.ReplyTo = quote("bia")
		r.after(func() {
			r.PublishMessageUpdate(message.UpdateEvent{ServerID: "s1", ChannelID: ev.ChannelID, Message: ev.Message})
		})
		if data := string(r.inbox.events[reader].JSON()); strings.Contains(data, "segredo") || !strings.Contains(data, `"parent_id":"aberto"`) {
			t.Errorf("quem lê recebeu %s", data)
		}
		dm := "d1"
		direct := message.CreateEvent{ConversationID: &dm, UserIDs: []string{ana, quiet}, Message: message.Message{AuthorID: ana, ConversationID: &dm, ReplyTo: quote(ana)}}
		r.after(func() { r.PublishMessageCreate(direct) })
		if data := string(r.inbox.events[quiet].JSON()); strings.Contains(data, "segredo") {
			t.Errorf("na DM recebeu %s", data)
		}
		direct.Message.ReplyTo = quote(quiet)
		r.after(func() { r.PublishMessageCreate(direct) })
		if data := string(r.inbox.events[quiet].JSON()); !strings.Contains(data, "segredo") {
			t.Errorf("a própria mensagem citada: %s", data)
		}
	})
}

func TestDMSoAosParticipantes(t *testing.T) {
	run(t, func(t *testing.T, r *rig) {
		dm := "d1"
		create := message.CreateEvent{ConversationID: &dm, UserIDs: []string{ana, quiet}, Message: message.Message{ID: "m1", AuthorID: ana, ConversationID: &dm, Content: "oi"}}
		if got := r.after(func() { r.PublishMessageCreate(create) }); !slices.Equal(got, []string{quiet + " " + MessageCreate}) {
			t.Errorf("DM: %v", got)
		}
		if ev := r.inbox.events[quiet]; !ev.Addressed || ev.ConversationID != dm {
			t.Errorf("evento = %+v", ev)
		}
		create.UserIDs = []string{ana, "bia"}
		r.world.participants = []string{ana, "bia"}
		got := r.after(func() {
			r.PublishMessageCreate(create)
			r.PublishMessageUpdate(message.UpdateEvent{ConversationID: &dm, UserIDs: create.UserIDs, Message: create.Message})
			r.PublishMessageDelete(message.DeleteEvent{ConversationID: &dm, UserIDs: create.UserIDs, MessageID: "m1"})
			r.PublishReactionAdd(message.ReactionEvent{ConversationID: &dm, UserID: ana})
		})
		if len(got) != 0 {
			t.Errorf("DM de outros: %v", got)
		}
		r.world.participants = []string{ana, quiet}
		got = r.after(func() {
			r.PublishMessageDelete(message.DeleteEvent{ConversationID: &dm, UserIDs: []string{ana, quiet}, MessageID: "m1"})
			r.PublishReactionRemove(message.ReactionEvent{ConversationID: &dm, UserID: ana})
			r.PublishReactionAdd(message.ReactionEvent{ConversationID: &dm, UserID: quiet})
		})
		if want := []string{quiet + " " + MessageDelete, quiet + " " + ReactionRemove}; !slices.Equal(got, want) {
			t.Errorf("DM do bot: %v; quer %v", got, want)
		}
	})
}

func TestApagarEReagir(t *testing.T) {
	run(t, func(t *testing.T, r *rig) {
		remove := func(channelID string) func() {
			return func() {
				r.PublishMessageDelete(message.DeleteEvent{ServerID: "s1", ChannelID: &channelID, MessageID: "m1"})
			}
		}
		if got := r.after(remove("aberto")); !slices.Equal(got, []string{reader + " " + MessageDelete}) {
			t.Errorf("apagar: %v", got)
		}
		react := func(channelID, who string) func() {
			return func() {
				r.PublishReactionAdd(message.ReactionEvent{ChannelID: &channelID, MessageID: "m1", UserID: who, Emoji: "👍"})
			}
		}
		if got := r.after(react("aberto", ana)); !slices.Equal(got, []string{reader + " " + ReactionAdd, quiet + " " + ReactionAdd}) {
			t.Errorf("reagir: %v", got)
		}
		if got := r.after(react("aberto", reader)); !slices.Equal(got, []string{quiet + " " + ReactionAdd}) {
			t.Errorf("a própria reação: %v", got)
		}
		if got := append(r.after(remove("privado")), r.after(react("privado", ana))...); len(got) != 0 {
			t.Errorf("no privado: %v", got)
		}
	})
}

func TestEventosDoServidor(t *testing.T) {
	both := func(typ string) []string { return []string{reader + " " + typ, quiet + " " + typ} }
	for name, tt := range map[string]struct {
		publish func(r *rig)
		want    []string
	}{
		"entrou gente": {func(r *rig) {
			r.PublishMemberJoin(server.MemberJoinEvent{ServerID: "s1", Member: server.ServerMember{UserID: "bia"}})
		}, both(MemberJoin)},
		"entrou calado": {func(r *rig) {
			r.PublishMemberJoin(server.MemberJoinEvent{ServerID: "s1", Member: server.ServerMember{UserID: "bia"}, Quiet: true})
		}, nil},
		"quem entrou calado decidiu ficar": {func(r *rig) {
			r.PublishMemberArrived(server.MemberJoinEvent{ServerID: "s1", Member: server.ServerMember{UserID: "bia"}})
		}, both(MemberJoin)},
		"saiu":    {func(r *rig) { r.PublishMemberLeave(server.MemberLeaveEvent{ServerID: "s1", UserID: ana}) }, both(MemberLeave)},
		"expulso": {func(r *rig) { r.PublishMemberRemoved(server.MemberRemovedEvent{ServerID: "s1", UserID: ana}) }, both(MemberLeave)},
		"apelido": {func(r *rig) { r.PublishMemberNickname(server.NicknameEvent{ServerID: "s1", UserID: ana}) }, both(MemberUpdate)},
		"cargos":  {func(r *rig) { r.PublishMemberRoles(role.MemberRolesEvent{ServerID: "s1", UserID: ana}) }, both(MemberUpdate)},
		"perfil": {func(r *rig) {
			r.PublishMemberUpdate(server.MemberJoinEvent{ServerID: "s1", Member: server.ServerMember{UserID: ana}})
		}, both(MemberUpdate)},
		"já não está": {func(r *rig) { r.PublishMemberNickname(server.NicknameEvent{ServerID: "s1", UserID: "sumiu"}) }, nil},
		"canal": {func(r *rig) {
			r.PublishChannelCreate(channel.CreateEvent{ServerID: "s1", Channel: channel.Channel{ID: "aberto"}})
		}, both(ChannelCreate)},
		"canal privado": {func(r *rig) {
			r.PublishChannelUpdate(channel.CreateEvent{ServerID: "s1", Channel: channel.Channel{ID: "privado", Name: "segredo"}})
		}, nil},
		"canal apagado":  {func(r *rig) { r.PublishChannelDelete(channel.DeleteEvent{ServerID: "s1", ChannelID: "x"}) }, both(ChannelDelete)},
		"cargo":          {func(r *rig) { r.PublishRoleCreate(role.RoleEvent{ServerID: "s1"}) }, both(RoleCreate)},
		"cargo mudou":    {func(r *rig) { r.PublishRoleUpdate(role.RoleEvent{ServerID: "s1"}) }, both(RoleUpdate)},
		"cargo apagado":  {func(r *rig) { r.PublishRoleDelete(role.DeleteEvent{ServerID: "s1"}) }, both(RoleDelete)},
		"servidor mudou": {func(r *rig) { r.PublishServerUpdate(server.UpdateEvent{ServerID: "s1"}) }, both(ServerUpdate)},
		"acabou":         {func(r *rig) { r.PublishServerDelete(server.DeleteEvent{ServerID: "s1"}) }, both(ServerLeave)},
		"outro servidor": {func(r *rig) { r.PublishRoleCreate(role.RoleEvent{ServerID: "s2"}) }, nil},
	} {
		t.Run(name, func(t *testing.T) {
			run(t, func(t *testing.T, r *rig) {
				if got := r.after(func() { tt.publish(r) }); !slices.Equal(got, tt.want) {
					t.Errorf("receberam %v; quer %v", got, tt.want)
				}
			})
		})
	}
}

// Entrar e sair muda na hora quem recebe os próximos eventos.
func TestBotEntraESaiDoServidor(t *testing.T) {
	run(t, func(t *testing.T, r *rig) {
		join := server.MemberJoinEvent{ServerID: "s2", Member: server.ServerMember{UserID: reader, IsBot: true}}
		if got := r.after(func() { r.PublishMemberJoin(join) }); !slices.Equal(got, []string{reader + " " + ServerJoin}) {
			t.Errorf("entrou: %v", got)
		}
		if data := string(r.inbox.events[reader].JSON()); !strings.Contains(data, `"name":"Sala"`) {
			t.Errorf("server.join = %s", data)
		}
		update := func() { r.PublishServerUpdate(server.UpdateEvent{ServerID: "s2"}) }
		if got := r.after(update); len(got) != 1 {
			t.Errorf("depois de entrar: %v", got)
		}
		if got := r.after(func() { r.PublishMemberRemoved(server.MemberRemovedEvent{ServerID: "s2", UserID: reader}) }); !slices.Equal(got, []string{reader + " " + ServerLeave}) {
			t.Errorf("saiu: %v", got)
		}
		if got := r.after(update); len(got) != 0 {
			t.Errorf("depois de sair: %v", got)
		}
		// O Maestro entrar não o torna um bot da comunidade.
		r.after(func() {
			r.PublishMemberJoin(server.MemberJoinEvent{ServerID: "s2", Member: server.ServerMember{UserID: bot.UserID, IsBot: true}})
		})
		if ids := r.bus.router.Load().installs.In("s2"); len(ids) != 0 {
			t.Errorf("instalados = %v", ids)
		}
	})
}

// Assinante travado: quem publica não espera, os perdidos são contados e os outros recebem.
func TestAssinanteLentoPerdeSemTravar(t *testing.T) {
	run(t, func(t *testing.T, r *rig) {
		slow := &inbox{wanted: []string{reader}, events: map[string]Event{}, block: make(chan struct{})}
		r.bus.Subscribe("lento", slow)
		s := r.bus.subscriptions()[1]
		ctx, cancel := context.WithCancel(context.Background())
		defer cancel()
		go s.run(ctx)
		total := subscriberQueue + 50
		for range total {
			r.after(func() { r.PublishRoleCreate(role.RoleEvent{ServerID: "s1"}) })
		}
		// Um está preso na entrega e a fila guarda o resto.
		if dropped := r.bus.Dropped()["lento"]; dropped != int64(total-subscriberQueue-1) {
			t.Errorf("perdeu %d; quer %d", dropped, total-subscriberQueue-1)
		}
		if dropped := r.bus.Dropped()["teste"]; dropped != 0 {
			t.Errorf("o assinante em dia perdeu %d", dropped)
		}
		close(slow.block)
	})
}

func TestBarramentoParadoOuCheioNaoTrava(t *testing.T) {
	bus := NewBus()
	NewPublisher(websocket.NewHub(), bus).PublishRoleCreate(role.RoleEvent{ServerID: "s1"}) // antes do Start
	if len(bus.jobs) != 0 {
		t.Error("enfileirou antes de começar")
	}
	bus.router.Store(&router{})
	for range jobQueue + 3 {
		bus.post(func(context.Context, *router) {})
	}
	if bus.Dropped()["bus"] != 3 {
		t.Errorf("perdidos = %d; quer 3", bus.Dropped()["bus"])
	}
}

type panicky struct{ inbox }

func (p *panicky) Deliver(string, Event) { panic("quebrou") }

func TestPanicDeUmAssinanteNaoDerrubaOBarramento(t *testing.T) {
	s := &subscription{name: "ruim", sub: &panicky{}}
	s.deliver(delivery{"b", NewEvent("x", nil)})
	NewBus().runJob(context.Background(), nil, func(context.Context, *router) { panic("quebrou") })
}

func TestEventoAvulso(t *testing.T) {
	ev := NewEvent(Interaction, map[string]string{"id": "i1"})
	var data map[string]string
	if err := json.Unmarshal(ev.JSON(), &data); err != nil || data["id"] != "i1" {
		t.Errorf("JSON = %s", ev.JSON())
	}
	if string(Event{Type: "x", Payload: 1}.JSON()) != "1" || string(NewEvent("x", make(chan int)).JSON()) != "null" {
		t.Error("evento montado à mão ou que não codifica")
	}
	if NewBus().SendTo("b", ev) {
		t.Error("ninguém atende e disse que entregou")
	}
}

type racingStore struct{ during func() }

func (s racingStore) AllInstalls(context.Context) (map[string][]string, error) {
	if s.during == nil {
		return nil, errors.New("banco fora")
	}
	s.during()
	return map[string][]string{"s1": {"velho"}}, nil
}

func TestReleituraNaoDesfazEntradaNova(t *testing.T) {
	i := newInstalls(nil)
	i.store = racingStore{during: func() { i.add("s1", "novo"); i.add("s1", "novo") }}
	if err := i.Reload(context.Background()); err != nil || !slices.Equal(i.In("s1"), []string{"novo"}) {
		t.Errorf("instalados = %v, %v", i.In("s1"), err)
	}
	i.store = racingStore{during: func() {}}
	i.Reload(context.Background())
	if !slices.Equal(i.In("s1"), []string{"velho"}) || i.remove("s1", "outro") || !i.remove("s1", "velho") || len(i.In("s1")) != 0 {
		t.Errorf("releitura = %v", i.In("s1"))
	}
	i.store = racingStore{}
	synctest.Test(t, func(t *testing.T) {
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Minute)
		defer cancel()
		i.run(ctx, time.Minute) // erro só vai para o log
	})
}
