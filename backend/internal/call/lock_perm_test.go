package call

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

// listingPublisher captura BroadcastToServerListing para garantir que eventos
// de canal privado não vazem para o servidor inteiro.
type listingPublisher struct {
	*capPublisher
	listingTargets []string
	listingEvents  [][]byte
	userTargets    map[string][]string
}

func newListingPublisher() *listingPublisher {
	return &listingPublisher{
		capPublisher: newCapPublisher(),
		userTargets:  map[string][]string{},
	}
}

func (p *listingPublisher) BroadcastToServerListing(serverID, channelID string, event []byte) {
	p.listingTargets = append(p.listingTargets, serverID+":"+channelID)
	p.listingEvents = append(p.listingEvents, event)
}

func (p *listingPublisher) SendToUser(userID string, event []byte) {
	var env struct {
		Type string `json:"type"`
	}
	_ = json.Unmarshal(event, &env)
	p.userTargets[env.Type] = append(p.userTargets[env.Type], userID)
	p.capPublisher.SendToUser(userID, event)
}

func lockVoiceSnapshot() *permission.Snapshot {
	return permission.NewSnapshot("srv-1", "dono", permission.DefaultEveryone).
		WithRole("host", 2, permission.LockVoiceChannel).
		WithRole("admin", 3, permission.Administrator).
		WithRole("vip", 1, 0).
		WithMember("dono").
		WithMember("admin", "admin").
		WithMember("host", "host").
		WithMember("ana").
		WithMember("bia").
		WithMember("vip", "vip").
		WithChannel("geral", permission.ChannelVoice).
		WithChannel("no-lock", permission.ChannelVoice,
			permission.Overwrite{TargetType: permission.TargetRole, TargetID: "host", Deny: permission.LockVoiceChannel},
		).
		WithChannel("privado", permission.ChannelVoice,
			permission.Overwrite{TargetType: permission.TargetRole, TargetID: "everyone", Deny: permission.ViewChannel | permission.Connect},
			permission.Overwrite{TargetType: permission.TargetRole, TargetID: "host", Allow: permission.ViewChannel | permission.Connect},
		)
}

func newLockVoiceService(snap *permission.Snapshot) (*Service, *listingPublisher) {
	svc, _, capPub := newVoiceService(snap)
	pub := &listingPublisher{capPublisher: capPub, userTargets: map[string][]string{}}
	svc.publisher = pub
	svc.findChannel = func(_ context.Context, id string) (*channel.Channel, error) {
		return &channel.Channel{ID: id, ServerID: "srv-1", Type: channel.TypeVoice}, nil
	}
	return svc, pub
}

func TestLockVoiceChannelPermissionAndOverwrite(t *testing.T) {
	svc, pub := newLockVoiceService(lockVoiceSnapshot())
	putInCall(svc, "c-geral", "geral", "ana", "host", "admin", "dono")
	putInCall(svc, "c-nolock", "no-lock", "host", "admin")
	ctx := context.Background()

	// Membro comum sem LOCK_VOICE_CHANNEL não tranca.
	if err := svc.SetLocked(ctx, "c-geral", "ana", true); !errors.Is(err, ErrMissingPermission) {
		t.Fatalf("ana locking = %v, want ErrMissingPermission", err)
	}
	// Cargo com LOCK_VOICE_CHANNEL tranca.
	if err := svc.SetLocked(ctx, "c-geral", "host", true); err != nil {
		t.Fatalf("host locking: %v", err)
	}
	// Sobrescrita deny barra mesmo quem tem no cargo.
	if err := svc.SetLocked(ctx, "c-nolock", "host", true); !errors.Is(err, ErrMissingPermission) {
		t.Fatalf("host in no-lock = %v, want ErrMissingPermission", err)
	}
	// Administrador e dono sempre podem.
	if err := svc.SetLocked(ctx, "c-nolock", "admin", true); err != nil {
		t.Fatalf("admin locking: %v", err)
	}
	if err := svc.SetLocked(ctx, "c-geral", "dono", false); err != nil {
		t.Fatalf("dono unlocking: %v", err)
	}
	// call:lock usa BroadcastToServerListing (não vaza canal privado).
	if len(pub.listingTargets) == 0 || pub.listingTargets[0] != "srv-1:geral" {
		t.Fatalf("listingTargets = %v, want srv-1:geral", pub.listingTargets)
	}
	if len(pub.serverEvents) != 0 {
		t.Fatalf("serverEvents deveria estar vazio (usou BroadcastToRoom?): %v", pub.serverEvents)
	}
}

func TestKnockRequiresConnectAndNotifiesOnlyLockers(t *testing.T) {
	svc, pub := newLockVoiceService(lockVoiceSnapshot())
	putInCall(svc, "c-priv", "privado", "host", "admin", "vip")
	// Coloca vip sem permissão de trancar e bia sem acesso ao canal privado.
	ctx := context.Background()
	if err := svc.SetLocked(ctx, "c-priv", "host", true); err != nil {
		t.Fatal(err)
	}

	// bia não vê/conecta no canal privado: não pode bater na porta.
	if err := svc.RequestJoin(ctx, "c-priv", "bia"); !errors.Is(err, ErrNoConnect) {
		t.Fatalf("bia knocking privado = %v, want ErrNoConnect", err)
	}

	// Em canal público, ana bate e só host/admin recebem call:knock.
	putInCall(svc, "c-geral", "geral", "ana", "host", "admin", "vip")
	if err := svc.SetLocked(ctx, "c-geral", "host", true); err != nil {
		t.Fatal(err)
	}
	if err := svc.RequestJoin(ctx, "c-geral", "bia"); err != nil {
		t.Fatalf("bia knocking geral: %v", err)
	}
	got := map[string]bool{}
	for _, uid := range pub.userTargets["call:knock"] {
		got[uid] = true
	}
	if !got["host"] || !got["admin"] || got["ana"] || got["vip"] {
		t.Fatalf("call:knock targets = %v, want apenas host e admin", got)
	}
	// Quem não tem LOCK_VOICE_CHANNEL não responde pedido.
	if err := svc.RespondJoinRequest(ctx, "c-geral", "vip", "bia", true); !errors.Is(err, ErrMissingPermission) {
		t.Fatalf("vip responding = %v, want ErrMissingPermission", err)
	}
	// Host aceita.
	if err := svc.RespondJoinRequest(ctx, "c-geral", "host", "bia", true); err != nil {
		t.Fatalf("host responding: %v", err)
	}
}

func TestStateHidesJoinRequestsWithoutLockPermission(t *testing.T) {
	svc, _ := newLockVoiceService(lockVoiceSnapshot())
	putInCall(svc, "c-geral", "geral", "ana", "host")
	ctx := context.Background()
	if err := svc.SetLocked(ctx, "c-geral", "host", true); err != nil {
		t.Fatal(err)
	}
	if err := svc.RequestJoin(ctx, "c-geral", "bia"); err != nil {
		t.Fatal(err)
	}

	gin.SetMode(gin.TestMode)
	getState := func(uid string) StateResponse {
		h := CallHandler(svc, nil)
		r := gin.New()
		r.GET("/calls/:id/state", func(c *gin.Context) { c.Set("userID", uid); c.Next() }, h.State)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/calls/c-geral/state", nil))
		if w.Code != http.StatusOK {
			t.Fatalf("%s state status = %d: %s", uid, w.Code, w.Body.String())
		}
		var st StateResponse
		if err := json.Unmarshal(w.Body.Bytes(), &st); err != nil {
			t.Fatal(err)
		}
		return st
	}

	anaState := getState("ana")
	if anaState.CanLock || len(anaState.JoinRequests) != 0 {
		t.Fatalf("ana state = can_lock:%v reqs:%v, want false e vazio", anaState.CanLock, anaState.JoinRequests)
	}
	hostState := getState("host")
	if !hostState.CanLock || len(hostState.JoinRequests) != 1 || hostState.JoinRequests[0].ID != "bia" {
		t.Fatalf("host state = can_lock:%v reqs:%v, want true e [bia]", hostState.CanLock, hostState.JoinRequests)
	}
}

func TestEndByUserLeavesChannelCall(t *testing.T) {
	svc, _, _ := newVoiceService(lockVoiceSnapshot())
	putInCall(svc, "c-geral", "geral", "ana", "host")

	if err := svc.EndByUser(context.Background(), "c-geral", "ana"); err != nil {
		t.Fatalf("EndByUser channel: %v", err)
	}
	if svc.IsParticipant("c-geral", "ana") {
		t.Fatal("ana deveria ter saído da call")
	}
	if !svc.IsParticipant("c-geral", "host") {
		t.Fatal("host deveria continuar na call (DELETE não pode derrubar a call do canal)")
	}
}

func TestGuestLockFollowsEveryoneInTheChannel(t *testing.T) {
	snap := lockVoiceSnapshot().WithChannel("open-lock", permission.ChannelVoice,
		permission.Overwrite{TargetType: permission.TargetRole, TargetID: "everyone", Allow: permission.LockVoiceChannel},
	)
	svc, _ := newLockVoiceService(snap)
	svc.SetGuests(&fakeGuests{passes: map[string]guestPass{
		"visita-nao": {serverID: "srv-1", channelID: "geral"},
		"visita-sim": {serverID: "srv-1", channelID: "open-lock"},
	}})
	putInCall(svc, "c1", "geral", "visita-nao", "host")
	putInCall(svc, "c2", "open-lock", "visita-sim", "host")
	ctx := context.Background()

	if err := svc.SetLocked(ctx, "c1", "visita-nao", true); !errors.Is(err, ErrMissingPermission) {
		t.Fatalf("visitante sem @everyone com LOCK_VOICE_CHANNEL: err = %v, want ErrMissingPermission", err)
	}
	if err := svc.SetLocked(ctx, "c2", "visita-sim", true); err != nil {
		t.Fatalf("visitante com @everyone com LOCK_VOICE_CHANNEL: %v", err)
	}
}

func TestSendKnockErrorMessages(t *testing.T) {
	svc, pub := newLockVoiceService(lockVoiceSnapshot())
	cases := []struct {
		err  error
		want string
	}{
		{ErrMissingPermission, ErrMissingPermission.Error()},
		{ErrNotAllowed, "só quem está na sala pode fazer isso"},
		{ErrNotFound, "a chamada não existe mais"},
		{ErrNotMember, "você não é membro deste servidor"},
		{errors.New("outro erro"), "outro erro"},
	}
	for _, tc := range cases {
		svc.sendKnockError("u1", "c1", tc.err)
		raw := pub.userEvents["u1"][len(pub.userEvents["u1"])-1]
		var env struct {
			Type    string     `json:"type"`
			Payload ErrorEvent `json:"payload"`
		}
		if err := json.Unmarshal(raw, &env); err != nil {
			t.Fatal(err)
		}
		if env.Type != "call:knock_error" || env.Payload.Message != tc.want {
			t.Fatalf("%v: got %+v, want %q", tc.err, env, tc.want)
		}
	}
}
