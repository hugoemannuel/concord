package report

import (
	"context"
	"encoding/json"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/permission"
)

type fakeStore struct {
	byID       map[string]*Report
	createErr  error
	resolveErr error
	lastCreate Report
	lastStatus Status
	lastNote   string
	openServer int
	openSal    int
}

func newFakeStore() *fakeStore {
	return &fakeStore{byID: make(map[string]*Report)}
}

func (f *fakeStore) Create(_ context.Context, in Report) (*Report, error) {
	if f.createErr != nil {
		return nil, f.createErr
	}
	f.lastCreate = in
	cp := in
	cp.ID = "rep-1"
	cp.Status = StatusOpen
	cp.CreatedAt = time.Now()
	f.byID[cp.ID] = &cp
	return &cp, nil
}

func (f *fakeStore) FindByID(_ context.Context, id string) (*Report, error) {
	rep, ok := f.byID[id]
	if !ok {
		return nil, ErrNotFound
	}
	return rep, nil
}

func (f *fakeStore) ListByServer(_ context.Context, serverID string, _ ListFilter) ([]Report, error) {
	var out []Report
	for _, r := range f.byID {
		if r.Destination == DestServer && r.ServerID != nil && *r.ServerID == serverID {
			out = append(out, *r)
		}
	}
	return out, nil
}

func (f *fakeStore) ListSalinha(_ context.Context, _ ListFilter) ([]Report, error) {
	var out []Report
	for _, r := range f.byID {
		if r.Destination == DestSalinha {
			out = append(out, *r)
		}
	}
	return out, nil
}

func (f *fakeStore) CountOpenByServer(_ context.Context, _ string) (int, error) {
	return f.openServer, nil
}

func (f *fakeStore) CountOpenSalinha(_ context.Context) (int, error) {
	return f.openSal, nil
}

func (f *fakeStore) Reopen(_ context.Context, id string) error {
	f.byID[id].Status = StatusOpen
	return nil
}

func (f *fakeStore) Resolve(_ context.Context, id string, status Status, actorID, note string) (*Report, error) {
	if f.resolveErr != nil {
		return nil, f.resolveErr
	}
	rep, ok := f.byID[id]
	if !ok {
		return nil, ErrNotFound
	}
	if rep.Status != StatusOpen {
		return nil, ErrAlreadyResolved
	}
	rep.Status = status
	rep.ResolvedBy = &actorID
	rep.ResolutionNote = note
	f.lastStatus = status
	f.lastNote = note
	return rep, nil
}

type fakeMessages struct{ msgs map[string]*MessageData }

func (f *fakeMessages) FindByID(_ context.Context, id string) (*MessageData, error) {
	m, ok := f.msgs[id]
	if !ok {
		return nil, ErrNotFound
	}
	return m, nil
}

type fakeChannels struct {
	chans map[string]struct{ serverID, name string }
}

func (f *fakeChannels) FindChannelInfo(_ context.Context, channelID string) (string, string, error) {
	c, ok := f.chans[channelID]
	if !ok {
		return "", "", ErrNotFound
	}
	return c.serverID, c.name, nil
}

type fakeConvs struct{ members map[string]bool }

func (f *fakeConvs) IsMember(_ context.Context, convID, userID string) (bool, error) {
	return f.members[convID+":"+userID], nil
}

type fakeUsers struct{ users map[string]*UserData }

func (f *fakeUsers) FindActivePublic(_ context.Context, userID string) (*UserData, error) {
	u, ok := f.users[userID]
	if !ok {
		return nil, ErrNotFound
	}
	return u, nil
}

type fakeMemberProfiles struct {
	members     map[string]bool
	serverNames map[string]string
	profiles    map[string]*MemberSnapshotData
}

func (f *fakeMemberProfiles) IsMember(_ context.Context, serverID, userID string) (bool, error) {
	return f.members[serverID+":"+userID], nil
}

func (f *fakeMemberProfiles) ServerName(_ context.Context, serverID string) (string, error) {
	return f.serverNames[serverID], nil
}

func (f *fakeMemberProfiles) FindMemberSnapshot(_ context.Context, serverID, userID string) (*MemberSnapshotData, error) {
	return f.profiles[serverID+":"+userID], nil
}

type fakePerms struct {
	channelOK bool
	adminOK   bool
	// ageBlocked: quem não confirmou a idade (canal 18+).
	ageBlocked map[string]bool
}

func (f *fakePerms) AgeBlocked(_ context.Context, _, userID string) bool { return f.ageBlocked[userID] }

func (f *fakePerms) CanInChannel(_ context.Context, _, _, _ string, _ int64) (bool, error) {
	return f.channelOK, nil
}

func (f *fakePerms) HasServerPerm(_ context.Context, _, _ string, want int64) (bool, error) {
	if want == permission.Administrator {
		return f.adminOK, nil
	}
	return false, nil
}

type fakeAudit struct{ events []audit.Event }

func (f *fakeAudit) Record(_ context.Context, e audit.Event) {
	f.events = append(f.events, e)
}

type fakePub struct {
	serverCalls  []string
	salinhaCalls [][]string
}

func (f *fakePub) PublishServerReportsChanged(serverID string) {
	f.serverCalls = append(f.serverCalls, serverID)
}

func (f *fakePub) PublishSalinhaReportsChanged(userIDs []string) {
	f.salinhaCalls = append(f.salinhaCalls, userIDs)
}

func testHarness() (*Service, *fakeStore, *fakeMessages, *fakeChannels, *fakeConvs, *fakeUsers, *fakeMemberProfiles, *fakePerms, *fakeAudit, *fakePub) {
	st := newFakeStore()
	chID, convID, srvID := "ch-1", "conv-1", "srv-1"
	sys := "birthday"
	msgs := &fakeMessages{msgs: map[string]*MessageData{
		"m-chan": {
			ID:         "m-chan",
			AuthorID:   "u-bad",
			AuthorName: "Bad",
			AuthorUser: "bad",
			ChannelID:  &chID,
			Content:    "ataque https://golpe.example",
			Attachments: []AttachmentSnapshot{
				{ID: "att-1", Kind: "image", ContentType: "image/png", Filename: "x.png", SizeBytes: 42},
			},
			CreatedAt: time.Now(),
		},
		"m-dm": {
			ID:             "m-dm",
			AuthorID:       "u-bad",
			AuthorName:     "Bad",
			AuthorUser:     "bad",
			ConversationID: &convID,
			Content:        "dm ruim",
			CreatedAt:      time.Now(),
		},
		"m-sys": {
			ID:         "m-sys",
			AuthorID:   "u-bad",
			ChannelID:  &chID,
			SystemKind: &sys,
			CreatedAt:  time.Now(),
		},
		"m-bot": {
			ID:        "m-bot",
			AuthorID:  bot.UserID,
			ChannelID: &chID,
			Content:   "tocando",
			CreatedAt: time.Now(),
		},
	}}
	chans := &fakeChannels{chans: map[string]struct{ serverID, name string }{
		"ch-1": {serverID: srvID, name: "geral"},
	}}
	convs := &fakeConvs{members: map[string]bool{"conv-1:u-rep": true}}
	avatar := "/uploads/av.png"
	users := &fakeUsers{users: map[string]*UserData{
		"u-bad": {
			ID:          "u-bad",
			Username:    "bad",
			DisplayName: "Bad",
			AvatarURL:   &avatar,
			Bio:         "bio ruim",
			TypingText:  "frase ruim",
			Links:       []string{"https://phish.example"},
		},
	}}
	nick := "Apelido"
	mp := &fakeMemberProfiles{
		members:     map[string]bool{"srv-1:u-rep": true, "srv-1:u-bad": true},
		serverNames: map[string]string{"srv-1": "Turma"},
		profiles: map[string]*MemberSnapshotData{
			"srv-1:u-bad": {Nickname: &nick, Links: []string{"https://srv-link.example"}},
		},
	}
	perms := &fakePerms{channelOK: true, adminOK: true}
	aud := &fakeAudit{}
	pub := &fakePub{}
	svc := NewService(st, msgs, chans, convs, users, mp, perms, aud, pub, []string{"tech-1"})
	return svc, st, msgs, chans, convs, users, mp, perms, aud, pub
}

func TestServiceCreateMessage(t *testing.T) {
	ctx := context.Background()

	t.Run("canal privado sem acesso nega", func(t *testing.T) {
		svc, _, _, _, _, _, _, perms, _, _ := testHarness()
		perms.channelOK = false
		id := "m-chan"
		_, err := svc.Create(ctx, "u-rep", CreateInput{
			TargetType:  TargetMessage,
			Destination: DestServer,
			Category:    "harassment",
			MessageID:   &id,
		})
		if !errors.Is(err, ErrForbidden) {
			t.Fatalf("esperava ErrForbidden, veio %v", err)
		}
	})

	t.Run("canal válido cria snapshot com anexos e notifica servidor", func(t *testing.T) {
		svc, st, _, _, _, _, _, _, _, pub := testHarness()
		id := "m-chan"
		rep, err := svc.Create(ctx, "u-rep", CreateInput{
			TargetType:  TargetMessage,
			Destination: DestServer,
			Category:    "explicit_content",
			MessageID:   &id,
		})
		if err != nil {
			t.Fatal(err)
		}
		if rep.ServerID == nil || *rep.ServerID != "srv-1" || rep.ReportedUserID == nil || *rep.ReportedUserID != "u-bad" {
			t.Fatalf("metadados incorretos: %+v", rep)
		}
		var snap Snapshot
		if err := json.Unmarshal(st.lastCreate.EvidenceSnapshot, &snap); err != nil {
			t.Fatal(err)
		}
		if snap.Message == nil || snap.Message.Content != "ataque https://golpe.example" || len(snap.Message.Attachments) != 1 {
			t.Fatalf("snapshot de mensagem inesperado: %+v", snap.Message)
		}
		if len(pub.serverCalls) != 1 || pub.serverCalls[0] != "srv-1" {
			t.Fatalf("esperava notificação para srv-1, veio %v", pub.serverCalls)
		}
	})

	t.Run("DM com destino server falha e com salinha funciona", func(t *testing.T) {
		svc, _, _, _, _, _, _, _, _, pub := testHarness()
		id := "m-dm"
		_, err := svc.Create(ctx, "u-rep", CreateInput{
			TargetType:  TargetMessage,
			Destination: DestServer,
			Category:    "harassment",
			MessageID:   &id,
		})
		if !errors.Is(err, ErrInvalidDestination) {
			t.Fatalf("esperava ErrInvalidDestination, veio %v", err)
		}
		if _, err := svc.Create(ctx, "u-rep", CreateInput{
			TargetType:  TargetMessage,
			Destination: DestSalinha,
			Category:    "harassment",
			MessageID:   &id,
		}); err != nil {
			t.Fatal(err)
		}
		if len(pub.salinhaCalls) != 1 || pub.salinhaCalls[0][0] != "tech-1" {
			t.Fatalf("esperava notificação para tech-1, veio %v", pub.salinhaCalls)
		}
	})

	t.Run("auto-denúncia, bot e sistema são bloqueados", func(t *testing.T) {
		svc, _, _, _, _, _, _, _, _, _ := testHarness()
		mChan, mSys, mBot := "m-chan", "m-sys", "m-bot"
		if _, err := svc.Create(ctx, "u-bad", CreateInput{TargetType: TargetMessage, Destination: DestSalinha, Category: "harassment", MessageID: &mChan}); !errors.Is(err, ErrCannotReportSelf) {
			t.Fatalf("auto-denúncia = %v", err)
		}
		if _, err := svc.Create(ctx, "u-rep", CreateInput{TargetType: TargetMessage, Destination: DestSalinha, Category: "harassment", MessageID: &mSys}); !errors.Is(err, ErrCannotReportTarget) {
			t.Fatalf("sistema = %v", err)
		}
		if _, err := svc.Create(ctx, "u-rep", CreateInput{TargetType: TargetMessage, Destination: DestSalinha, Category: "harassment", MessageID: &mBot}); !errors.Is(err, ErrCannotReportTarget) {
			t.Fatalf("bot = %v", err)
		}
	})
}

func TestServiceCreateProfile(t *testing.T) {
	ctx := context.Background()

	t.Run("perfil em servidor captura overrides do servidor", func(t *testing.T) {
		svc, st, _, _, _, _, _, _, _, pub := testHarness()
		u, srv := "u-bad", "srv-1"
		_, err := svc.Create(ctx, "u-rep", CreateInput{
			TargetType:     TargetProfile,
			Destination:    DestServer,
			Category:       "suspicious_links",
			ReportedUserID: &u,
			ServerID:       &srv,
		})
		if err != nil {
			t.Fatal(err)
		}
		var snap Snapshot
		if err := json.Unmarshal(st.lastCreate.EvidenceSnapshot, &snap); err != nil {
			t.Fatal(err)
		}
		if snap.Profile == nil || snap.Profile.ServerProfile == nil || *snap.Profile.ServerProfile.Nickname != "Apelido" {
			t.Fatalf("esperava server_profile no snapshot: %+v", snap.Profile)
		}
		if snap.Profile.TypingText != "frase ruim" {
			t.Fatalf("a evidência leva a frase do digitando: %+v", snap.Profile)
		}
		if len(pub.serverCalls) != 1 {
			t.Fatalf("esperava notificação do servidor")
		}
	})

	t.Run("perfil global de desconhecido vai para Salinha", func(t *testing.T) {
		svc, _, _, _, _, _, _, _, _, pub := testHarness()
		u := "u-bad"
		if _, err := svc.Create(ctx, "u-stranger", CreateInput{
			TargetType:     TargetProfile,
			Destination:    DestSalinha,
			Category:       "explicit_avatar",
			ReportedUserID: &u,
		}); err != nil {
			t.Fatal(err)
		}
		if len(pub.salinhaCalls) != 1 {
			t.Fatalf("esperava notificação para Salinha")
		}
	})

	t.Run("perfil para servidor exige server_id e ambos membros; bloqueia si mesmo e bot", func(t *testing.T) {
		svc, _, _, _, _, _, _, _, _, _ := testHarness()
		u, srv := "u-bad", "srv-1"
		if _, err := svc.Create(ctx, "u-rep", CreateInput{TargetType: TargetProfile, Destination: DestServer, Category: "explicit_avatar", ReportedUserID: &u}); !errors.Is(err, ErrInvalidDestination) {
			t.Fatalf("sem server_id = %v", err)
		}
		if _, err := svc.Create(ctx, "u-stranger", CreateInput{TargetType: TargetProfile, Destination: DestServer, Category: "explicit_avatar", ReportedUserID: &u, ServerID: &srv}); !errors.Is(err, ErrForbidden) {
			t.Fatalf("não membro = %v", err)
		}
		if _, err := svc.Create(ctx, "u-bad", CreateInput{TargetType: TargetProfile, Destination: DestSalinha, Category: "explicit_avatar", ReportedUserID: &u}); !errors.Is(err, ErrCannotReportSelf) {
			t.Fatalf("si mesmo = %v", err)
		}
		botID := bot.SalinhaBotID
		if _, err := svc.Create(ctx, "u-rep", CreateInput{TargetType: TargetProfile, Destination: DestSalinha, Category: "explicit_avatar", ReportedUserID: &botID}); !errors.Is(err, ErrCannotReportTarget) {
			t.Fatalf("bot = %v", err)
		}
	})
}

func TestServiceQueuesAndResolve(t *testing.T) {
	ctx := context.Background()
	svc, st, _, _, _, _, _, perms, aud, pub := testHarness()
	srv := "srv-1"
	tgt := "u-bad"
	st.byID["r-srv"] = &Report{ID: "r-srv", TargetType: TargetProfile, Destination: DestServer, Status: StatusOpen, ServerID: &srv, ReportedUserID: &tgt}
	st.byID["r-sal"] = &Report{ID: "r-sal", TargetType: TargetProfile, Destination: DestSalinha, Status: StatusOpen, ReportedUserID: &tgt}
	st.openServer = 1
	st.openSal = 2

	// Sem Administrator não acessa fila do servidor.
	perms.adminOK = false
	if _, err := svc.ListServer(ctx, "u-mod", srv, ListFilter{}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("ListServer sem admin = %v", err)
	}
	if _, err := svc.OpenCountServer(ctx, "u-mod", srv); !errors.Is(err, ErrForbidden) {
		t.Fatalf("OpenCountServer sem admin = %v", err)
	}
	if _, err := svc.ResolveServer(ctx, "u-mod", srv, "r-srv", ResolveInput{Action: StatusResolved}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("ResolveServer sem admin = %v", err)
	}

	// Com Administrator resolve, grava auditoria e notifica.
	perms.adminOK = true
	if _, err := svc.ResolveServer(ctx, "u-admin", srv, "r-sal", ResolveInput{Action: StatusResolved}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("denúncia da Salinha não pode ser resolvida na rota do servidor: %v", err)
	}
	resolved, err := svc.ResolveServer(ctx, "u-admin", srv, "r-srv", ResolveInput{Action: StatusResolved, Note: "apagado"})
	if err != nil || resolved.Status != StatusResolved {
		t.Fatalf("ResolveServer = %+v, %v", resolved, err)
	}
	if len(aud.events) != 1 || aud.events[0].Action != audit.ReportResolve {
		t.Fatalf("auditoria esperada: %+v", aud.events)
	}
	if len(pub.serverCalls) != 1 {
		t.Fatalf("esperava PublishServerReportsChanged")
	}

	// Segunda resolução dá ErrAlreadyResolved.
	if _, err := svc.ResolveServer(ctx, "u-admin", srv, "r-srv", ResolveInput{Action: StatusDismissed}); !errors.Is(err, ErrAlreadyResolved) {
		t.Fatalf("segunda resolução = %v", err)
	}

	// Salinha: não-tech não lista/resolve; summary retorna CanManage=false.
	if sum, err := svc.SalinhaSummary(ctx, "u-rep"); err != nil || sum.CanManage || sum.OpenCount != 0 {
		t.Fatalf("summary não-tech = %+v, %v", sum, err)
	}
	if _, err := svc.ListSalinha(ctx, "u-rep", ListFilter{}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("ListSalinha não-tech = %v", err)
	}
	if _, err := svc.ResolveSalinha(ctx, "u-rep", "r-sal", ResolveInput{Action: StatusDismissed}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("ResolveSalinha não-tech = %v", err)
	}

	// Tech vê summary, lista e arquiva.
	if sum, err := svc.SalinhaSummary(ctx, "tech-1"); err != nil || !sum.CanManage || sum.OpenCount != 2 {
		t.Fatalf("summary tech = %+v, %v", sum, err)
	}
	if _, err := svc.ResolveSalinha(ctx, "tech-1", "r-sal", ResolveInput{Action: StatusDismissed, Note: "ok"}); err != nil {
		t.Fatal(err)
	}
	if len(pub.salinhaCalls) != 1 {
		t.Fatalf("esperava PublishSalinhaReportsChanged")
	}
}
