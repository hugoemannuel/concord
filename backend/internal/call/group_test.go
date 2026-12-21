package call

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/conversation"
)

// fakeDirectory: as conversas em grupo dos testes (o banco).
type fakeDirectory struct {
	mu      sync.Mutex
	members map[string][]string
	err     error
}

// fail faz a consulta de participante falhar (banco fora do ar).
func (d *fakeDirectory) fail(err error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.err = err
}

func (d *fakeDirectory) FindByID(_ context.Context, id string) (*conversation.Conversation, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if _, ok := d.members[id]; !ok {
		return nil, conversation.ErrNotFound
	}
	if id == "dm" {
		return &conversation.Conversation{ID: id, Type: conversation.TypeDM}, nil
	}
	return &conversation.Conversation{ID: id, Type: conversation.TypeGroup, Name: "Turma"}, nil
}

func (d *fakeDirectory) ParticipantIDs(_ context.Context, id string) ([]string, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	return slices.Clone(d.members[id]), nil
}

func (d *fakeDirectory) IsParticipant(ctx context.Context, id, userID string) (bool, error) {
	ids, _ := d.ParticipantIDs(ctx, id)
	d.mu.Lock()
	defer d.mu.Unlock()
	return slices.Contains(ids, userID), d.err
}

func (d *fakeDirectory) MemberOf(ctx context.Context, userID string, ids []string) ([]string, error) {
	var out []string
	for _, id := range ids {
		if ok, _ := d.IsParticipant(ctx, id, userID); ok {
			out = append(out, id)
		}
	}
	return out, nil
}

func (d *fakeDirectory) remove(id, userID string) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.members[id] = slices.DeleteFunc(d.members[id], func(u string) bool { return u == userID })
}

func (d *fakeDirectory) add(id, userID string) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.members[id] = append(d.members[id], userID)
}

type groupRig struct {
	s      *Service
	g      *Groups
	pub    *fakePublisher
	dir    *fakeDirectory
	status map[string]string
	// blocks: quem bloqueou -> quem foi bloqueado.
	blocks map[string]string
}

// newGroupRig: o grupo "g1" de ana, bia, caio e dani, todos online.
func newGroupRig() *groupRig {
	r := &groupRig{
		pub:    &fakePublisher{},
		dir:    &fakeDirectory{members: map[string][]string{"g1": {"ana", "bia", "caio", "dani"}, "g2": {"bia", "eva"}, "dm": {"ana", "bia"}}},
		status: map[string]string{}, blocks: map[string]string{},
	}
	r.s = CallService(nil, r.pub, nil, nil, nil, nil, nil)
	r.s.lookupUser = func(_ context.Context, id string) (UserInfo, error) {
		return UserInfo{ID: id, Username: id, DisplayName: "Nome " + id}, nil
	}
	r.s.ring.timeout = time.Hour
	r.g = NewGroups(r.s, GroupDeps{
		Directory: r.dir,
		BlockersOf: func(_ context.Context, caller string, ids []string) ([]string, error) {
			var out []string
			for _, id := range ids {
				if r.blocks[id] == caller {
					out = append(out, id)
				}
			}
			return out, nil
		},
		Status: func(id string) string { return r.status[id] },
	})
	return r
}

func (r *groupRig) start(t *testing.T, userID string) *Call {
	t.Helper()
	call, err := r.g.Start(context.Background(), userID, "g1")
	if err != nil {
		t.Fatalf("Start(%s): %v", userID, err)
	}
	return call
}

func (r *groupRig) join(t *testing.T, callID, userID string) {
	t.Helper()
	if err := r.g.Join(context.Background(), callID, userID); err != nil {
		t.Fatalf("Join(%s): %v", userID, err)
	}
}

// invited: para quem o toque (call:invite) foi mandado, em ordem.
func (r *groupRig) invited() []string {
	var out []string
	for _, e := range r.pub.eventsOf("call:invite") {
		out = append(out, e.target[len("user:"):])
	}
	slices.Sort(out)
	return out
}

// lastState: o último call:group que userID recebeu.
func (r *groupRig) lastState(t *testing.T, userID string) GroupCallState {
	t.Helper()
	var last json.RawMessage
	for _, e := range r.pub.eventsOf("call:group") {
		if e.target == "user:"+userID {
			last = e.event["payload"]
		}
	}
	var st GroupCallState
	if last == nil || json.Unmarshal(last, &st) != nil {
		t.Fatalf("%s não recebeu call:group", userID)
	}
	return st
}

func (r *groupRig) statusOf(callID string) string {
	r.s.mu.RLock()
	defer r.s.mu.RUnlock()
	if ac := r.s.calls[callID]; ac != nil {
		return ac.info.Status
	}
	return ""
}

func same(a []string, b ...string) bool {
	a = slices.Clone(a)
	slices.Sort(a)
	return slices.Equal(a, b)
}

func TestGroupStart(t *testing.T) {
	ctx := context.Background()

	t.Run("toca para os outros do grupo, com o nome do grupo", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		if call.Type != TypeGroup || call.Status != StatusRinging || *call.ConversationID != "g1" {
			t.Fatalf("chamada = %+v", call)
		}
		if got := r.invited(); !same(got, "bia", "caio", "dani") {
			t.Fatalf("tocou para %v", got)
		}
		var invite InviteEvent
		_ = json.Unmarshal(r.pub.eventsOf("call:invite")[0].event["payload"], &invite)
		if invite.Type != TypeGroup || invite.ConversationName != "Turma" || invite.Initiator.ID != "ana" {
			t.Fatalf("convite = %+v", invite)
		}
		if st := r.lastState(t, "dani"); !same(st.Participants, "ana") || !same(st.Ringing, "bia", "caio", "dani") || st.CallID != call.ID {
			t.Fatalf("estado = %+v", st)
		}
	})

	t.Run("Não perturbe e offline sem push não tocam, mas veem a chamada", func(t *testing.T) {
		r := newGroupRig()
		r.status["bia"] = "dnd"
		r.s.isOnline = func(id string) bool { return id != "caio" }
		r.start(t, "ana")
		if got := r.invited(); !same(got, "dani") {
			t.Fatalf("tocou para %v", got)
		}
		if st := r.lastState(t, "bia"); !same(st.Participants, "ana") || !same(st.Ringing, "dani") {
			t.Fatalf("estado = %+v", st)
		}
	})

	t.Run("offline com push é chamado e vai para os observadores", func(t *testing.T) {
		r := newGroupRig()
		r.s.isOnline = func(id string) bool { return id != "caio" }
		r.s.SetOfflineRinger(func(id string) bool { return id == "caio" })
		var ring GroupRing
		r.g.OnRing(func(x GroupRing) { ring = x })
		r.start(t, "ana")
		if !same(ring.UserIDs, "bia", "caio", "dani") || ring.GroupName != "Turma" || ring.CallerName != "Nome ana" {
			t.Fatalf("ring = %+v", ring)
		}
	})

	t.Run("quem bloqueou quem liga não recebe o toque, e só ele percebe", func(t *testing.T) {
		r := newGroupRig()
		r.blocks["bia"] = "ana"
		call := r.start(t, "ana")
		if got := r.invited(); !same(got, "caio", "dani") {
			t.Fatalf("tocou para %v", got)
		}
		if st := r.lastState(t, "ana"); !same(st.Ringing, "bia", "caio", "dani") {
			t.Fatalf("quem ligou descobre o bloqueio: %+v", st)
		}
		if st := r.lastState(t, "bia"); !same(st.Ringing, "caio", "dani") {
			t.Fatalf("estado de quem bloqueou = %+v", st)
		}
		r.join(t, call.ID, "bia") // mas pode entrar
		if !r.s.IsParticipant(call.ID, "bia") {
			t.Fatal("quem bloqueou deveria poder entrar")
		}
	})

	t.Run("o bloqueio só vale de quem bloqueou para quem liga", func(t *testing.T) {
		r := newGroupRig()
		r.blocks["ana"] = "bia"
		r.start(t, "ana")
		if got := r.invited(); !same(got, "bia", "caio", "dani") {
			t.Fatalf("tocou para %v", got)
		}
	})

	t.Run("sem ninguém para tocar, a chamada fica aberta", func(t *testing.T) {
		r := newGroupRig()
		r.s.isOnline = func(id string) bool { return id == "ana" }
		call := r.start(t, "ana")
		if call.Status != StatusActive || !r.s.IsParticipant(call.ID, "ana") {
			t.Fatalf("chamada = %+v", call)
		}
	})

	t.Run("recusa quem não é do grupo, a DM e a conversa que não existe", func(t *testing.T) {
		r := newGroupRig()
		if _, err := r.g.Start(ctx, "eva", "g1"); !errors.Is(err, ErrNotParticipant) {
			t.Fatalf("err=%v", err)
		}
		if _, err := r.g.Start(ctx, "ana", "dm"); !errors.Is(err, ErrNotParticipant) {
			t.Fatalf("err=%v", err)
		}
		if _, err := r.g.Start(ctx, "ana", "nada"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("quem está em outra chamada sai dela", func(t *testing.T) {
		r := newGroupRig()
		first := r.start(t, "bia")
		r.join(t, first.ID, "ana")
		second, err := r.g.Start(ctx, "bia", "g2")
		if err != nil {
			t.Fatal(err)
		}
		if r.s.IsParticipant(first.ID, "bia") || !r.s.IsParticipant(second.ID, "bia") {
			t.Fatal("bia deveria ter trocado de chamada")
		}
	})

	t.Run("quem outra chamada já está chamando não recebe um segundo toque", func(t *testing.T) {
		r := newGroupRig()
		if _, err := r.g.Start(ctx, "eva", "g2"); err != nil {
			t.Fatal(err)
		}
		r.start(t, "ana")
		if got := r.invited(); !same(got, "bia", "caio", "dani") {
			t.Fatalf("tocou para %v (bia só uma vez, por g2)", got)
		}
		if st := r.lastState(t, "ana"); !same(st.Ringing, "caio", "dani") {
			t.Fatalf("estado = %+v", st)
		}
	})
}

// Duas (ou mais) pessoas ligando juntas caem na mesma chamada.
func TestGroupStartJuntos(t *testing.T) {
	for i := 0; i < 50; i++ {
		r := newGroupRig()
		ids := make([]string, 4)
		var wg sync.WaitGroup
		for n, user := range []string{"ana", "bia", "caio", "dani"} {
			wg.Add(1)
			go func() {
				defer wg.Done()
				if call, err := r.g.Start(context.Background(), user, "g1"); err == nil {
					ids[n] = call.ID
				}
			}()
		}
		wg.Wait()
		if ids[0] == "" || ids[0] != ids[1] || ids[1] != ids[2] || ids[2] != ids[3] {
			t.Fatalf("chamadas diferentes: %v", ids)
		}
		if got := r.s.ParticipantIDs(ids[0]); len(got) != 4 {
			t.Fatalf("participantes = %v", got)
		}
		if st := r.lastState(t, "ana"); len(st.Participants) != 4 || len(st.Ringing) != 0 {
			t.Fatalf("último estado = %+v", st)
		}
	}
}

func TestGroupAnswer(t *testing.T) {
	ctx := context.Background()

	t.Run("o primeiro que atende torna a chamada ativa e ela segue tocando para os outros", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		r.join(t, call.ID, "bia")
		if r.statusOf(call.ID) != StatusActive {
			t.Fatal("deveria estar ativa")
		}
		if st := r.lastState(t, "caio"); !same(st.Participants, "ana", "bia") || !same(st.Ringing, "caio", "dani") {
			t.Fatalf("estado = %+v", st)
		}
		if len(r.pub.eventsOf("call:joined")) != 1 {
			t.Fatal("quem está na chamada deveria saber da entrada")
		}
	})

	t.Run("recusar para só para quem recusou, e dá para entrar logo depois", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		if err := r.g.Decline(call.ID, "bia"); err != nil {
			t.Fatal(err)
		}
		if st := r.lastState(t, "bia"); !same(st.Ringing, "caio", "dani") || r.statusOf(call.ID) != StatusRinging {
			t.Fatalf("estado = %+v", st)
		}
		r.join(t, call.ID, "bia")
		if !r.s.IsParticipant(call.ID, "bia") {
			t.Fatal("deveria ter entrado")
		}
	})

	t.Run("recusar no outro aparelho depois de atender não tira da chamada", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		r.join(t, call.ID, "bia")
		r.join(t, call.ID, "bia") // os dois aparelhos atenderam
		if err := r.g.Decline(call.ID, "bia"); err != nil {
			t.Fatal(err)
		}
		if !r.s.IsParticipant(call.ID, "bia") || len(r.pub.eventsOf("call:joined")) != 1 {
			t.Fatal("bia deveria seguir na chamada, com uma entrada só")
		}
	})

	t.Run("todos recusaram: quem ligou fica", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		for _, id := range []string{"bia", "caio", "dani"} {
			_ = r.g.Decline(call.ID, id)
		}
		if r.statusOf(call.ID) != StatusActive || !r.s.IsParticipant(call.ID, "ana") {
			t.Fatal("a chamada deveria seguir com quem ligou")
		}
	})

	t.Run("sem resposta para de tocar, e quem ligou fica", func(t *testing.T) {
		r := newGroupRig()
		r.s.ring.timeout = 5 * time.Millisecond
		call := r.start(t, "ana")
		waitFor(t, func() bool { return r.statusOf(call.ID) == StatusActive })
		waitFor(t, func() bool { return len(r.lastState(t, "bia").Ringing) == 0 })
		if !r.s.IsParticipant(call.ID, "ana") || len(r.pub.eventsOf("call:ended")) != 0 {
			t.Fatal("a chamada não deveria ter acabado")
		}
	})

	t.Run("de fora do grupo não entra nem com o id da chamada", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		if err := r.g.Join(ctx, call.ID, "eva"); !errors.Is(err, ErrNotParticipant) {
			t.Fatalf("err=%v", err)
		}
		if err := r.s.Accept(ctx, call.ID, "eva"); !errors.Is(err, ErrNotAllowed) {
			t.Fatalf("pela porta da DM: err=%v", err)
		}
		if err := r.g.Join(ctx, "nada", "bia"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("acaba quando o último sai, e todos sabem", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		r.join(t, call.ID, "bia")
		_ = r.s.Leave(ctx, call.ID, "ana")
		if st := r.lastState(t, "ana"); !same(st.Participants, "bia") {
			t.Fatalf("estado = %+v", st)
		}
		_ = r.s.Leave(ctx, call.ID, "bia")
		if st := r.lastState(t, "dani"); !st.Ended || st.CallID != call.ID || r.g.Has(call.ID) {
			t.Fatalf("estado = %+v", st)
		}
	})
}

// Atender enquanto quem ligou desliga: ou entrou e a chamada vive com ele, ou
// ela acabou. Nunca fica preso numa chamada morta.
func TestGroupAtenderEnquantoDesligam(t *testing.T) {
	for i := 0; i < 100; i++ {
		r := newGroupRig()
		call := r.start(t, "ana")
		var err error
		var wg sync.WaitGroup
		wg.Add(2)
		go func() { defer wg.Done(); _ = r.s.Leave(context.Background(), call.ID, "ana") }()
		go func() { defer wg.Done(); err = r.g.Join(context.Background(), call.ID, "bia") }()
		wg.Wait()
		in := r.s.IsParticipant(call.ID, "bia")
		if (err == nil) != in || r.s.IsBusy("bia") != in || r.g.Has(call.ID) != in {
			t.Fatalf("rodada %d: err=%v dentro=%v", i, err, in)
		}
	}
}

func TestGroupRing(t *testing.T) {
	ctx := context.Background()

	t.Run("chama de novo só quem não entrou", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		r.join(t, call.ID, "bia")
		_ = r.g.Decline(call.ID, "caio")
		rung, err := r.g.Ring(ctx, call.ID, "bia", nil)
		if err != nil || !same(rung, "caio") {
			t.Fatalf("rung=%v err=%v (dani ainda toca, ana e bia estão dentro)", rung, err)
		}
		if st := r.lastState(t, "caio"); !same(st.Ringing, "caio", "dani") {
			t.Fatalf("estado = %+v", st)
		}
	})

	t.Run("só quem está na chamada chama, e só gente do grupo", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		if _, err := r.g.Ring(ctx, call.ID, "bia", nil); !errors.Is(err, ErrNotAllowed) {
			t.Fatalf("err=%v", err)
		}
		if rung, err := r.g.Ring(ctx, call.ID, "ana", []string{"eva"}); err != nil || len(rung) != 0 {
			t.Fatalf("rung=%v err=%v", rung, err)
		}
		if _, err := r.g.Ring(ctx, "nada", "ana", nil); !errors.Is(err, ErrNotFound) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("a mesma pessoa toca no máximo maxRings vezes por período; entrar zera", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		ring := func() error {
			_ = r.g.Decline(call.ID, "bia")
			_, err := r.g.Ring(ctx, call.ID, "ana", []string{"bia"})
			return err
		}
		for i := 1; i < maxRings; i++ {
			if err := ring(); err != nil {
				t.Fatalf("toque %d: %v", i+1, err)
			}
		}
		if err := ring(); !errors.Is(err, ErrRingLimit) {
			t.Fatalf("err=%v", err)
		}
		r.join(t, call.ID, "bia")
		_ = r.s.Leave(ctx, call.ID, "bia")
		if err := ring(); err != nil {
			t.Fatalf("depois de entrar: %v", err)
		}
	})

	t.Run("desligar e ligar de novo soma no limite", func(t *testing.T) {
		r := newGroupRig()
		for i := 0; i < maxRings+3; i++ {
			_ = r.s.Leave(ctx, r.start(t, "ana").ID, "ana")
		}
		if got := len(r.invited()); got != 3*maxRings {
			t.Fatalf("%d toques, queria %d", got, 3*maxRings)
		}
	})

	t.Run("o toque antigo que vence não para o novo", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		old := ringBatch{ringees: map[string]*groupRingee{}}
		r.s.mu.Lock()
		old.ringees["bia"] = r.s.ring.groups[call.ID].ringing["bia"]
		r.s.mu.Unlock()
		_ = r.g.Decline(call.ID, "bia")
		_, _ = r.g.Ring(ctx, call.ID, "ana", []string{"bia"})
		r.g.expire(call.ID, old)
		if st := r.lastState(t, "bia"); !slices.Contains(st.Ringing, "bia") {
			t.Fatalf("estado = %+v", st)
		}
	})
}

func TestGroupMembersChanged(t *testing.T) {
	ctx := context.Background()

	t.Run("removido do grupo cai da chamada na hora", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		r.join(t, call.ID, "bia")
		r.dir.remove("g1", "bia")
		r.g.MembersChanged(ctx, "g1", []string{"bia"})
		if r.s.IsParticipant(call.ID, "bia") {
			t.Fatal("bia deveria ter saído da chamada")
		}
		if st := r.lastState(t, "bia"); !st.Ended {
			t.Fatalf("bia ainda vê a chamada: %+v", st)
		}
		if st := r.lastState(t, "caio"); !same(st.Participants, "ana") {
			t.Fatalf("estado = %+v", st)
		}
		if err := r.g.Join(ctx, call.ID, "bia"); !errors.Is(err, ErrNotParticipant) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("removido enquanto toca para de tocar", func(t *testing.T) {
		r := newGroupRig()
		r.start(t, "ana")
		r.dir.remove("g1", "caio")
		r.g.MembersChanged(ctx, "g1", []string{"caio"})
		if st := r.lastState(t, "ana"); !same(st.Ringing, "bia", "dani") || !r.lastState(t, "caio").Ended {
			t.Fatalf("estado = %+v", st)
		}
	})

	t.Run("quem entrou no grupo no meio vê a chamada e entra", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		r.dir.add("g1", "eva")
		r.g.MembersChanged(ctx, "g1", nil)
		if st := r.lastState(t, "eva"); !same(st.Participants, "ana") {
			t.Fatalf("estado = %+v", st)
		}
		r.join(t, call.ID, "eva")
	})

	t.Run("sem chamada no grupo não faz nada", func(t *testing.T) {
		r := newGroupRig()
		r.g.MembersChanged(ctx, "g1", []string{"bia"})
		if len(r.pub.sent) != 0 {
			t.Fatalf("eventos = %v", r.pub.sent)
		}
	})

	t.Run("conta excluída sai da chamada e para de tocar", func(t *testing.T) {
		r := newGroupRig()
		call := r.start(t, "ana")
		r.join(t, call.ID, "bia")
		r.g.AccountDeleted(ctx, "bia")
		r.g.AccountDeleted(ctx, "caio")
		if st := r.lastState(t, "ana"); !same(st.Participants, "ana") || !same(st.Ringing, "dani") {
			t.Fatalf("estado = %+v", st)
		}
	})
}

func TestGroupList(t *testing.T) {
	r := newGroupRig()
	if list, err := r.g.List(context.Background(), "ana"); err != nil || list == nil || len(list) != 0 {
		t.Fatalf("list=%v err=%v", list, err)
	}
	call := r.start(t, "ana")
	list, err := r.g.List(context.Background(), "caio")
	if err != nil || len(list) != 1 || list[0].CallID != call.ID || list[0].StartedAt == nil {
		t.Fatalf("list=%+v err=%v", list, err)
	}
	if list, _ = r.g.List(context.Background(), "eva"); len(list) != 0 {
		t.Fatalf("eva não é do grupo: %+v", list)
	}
}

func TestRestoreGrupo(t *testing.T) {
	g1, g2 := "g1", "g2"
	r := newGroupRig()
	toEnd, healed := r.s.restore([]*Call{
		{ID: "ativa", Type: TypeGroup, Status: StatusActive, ConversationID: &g1},
		{ID: "tocando", Type: TypeGroup, Status: StatusRinging, ConversationID: &g2},
	}, map[string][]CallParticipant{
		"ativa":   {{CallID: "ativa", UserID: "ana"}, {CallID: "ativa", UserID: "caio"}},
		"tocando": {{CallID: "tocando", UserID: "eva"}},
	})
	if len(toEnd) != 0 || !slices.Equal(healed, []string{"tocando"}) {
		t.Fatalf("toEnd=%v healed=%v", toEnd, healed)
	}
	list, _ := r.g.List(context.Background(), "bia")
	if len(list) != 2 || len(list[0].Ringing)+len(list[1].Ringing) != 0 {
		t.Fatalf("a chamada volta sem tocar para ninguém: %+v", list)
	}
	r.join(t, "tocando", "bia")
}

// waitFor espera uma condição que um timer do serviço cumpre.
func waitFor(t *testing.T, cond func() bool) {
	t.Helper()
	deadline := time.Now().Add(2 * time.Second)
	for !cond() {
		if time.Now().After(deadline) {
			t.Fatal("tempo esgotado")
		}
		time.Sleep(time.Millisecond)
	}
}
