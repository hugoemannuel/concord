package call

import (
	"context"
	"os"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/apptrace"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/user"
)

// Quem está nas chamadas do servidor vem numa consulta só, com quantas pessoas
// e chamadas forem (era uma por pessoa). Banco de verdade (TEST_DATABASE_URL).
func TestChamadasDoServidorNumaConsultaDB(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := database.ConnectWithTracer(url, apptrace.NewPGXTracer())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	ana, bia, caio := newLiveQueriesUser(t, db), newLiveQueriesUser(t, db), newLiveQueriesUser(t, db)
	s := CallService(nil, nil, nil, nil, nil, user.UserService(user.UserRepository(db)), nil)
	server := "s1"
	call := func(id string, people ...string) *activeCall {
		ac := &activeCall{info: &Call{ID: id, Type: TypeChannel, Status: StatusActive, ServerID: &server}, participants: map[string]*participantState{}}
		for _, p := range people {
			ac.participants[p] = &participantState{userID: p, role: RoleMember}
		}
		return ac
	}
	s.calls["c1"] = call("c1", ana, bia)
	s.calls["c1"].screenWatchers = map[string]map[string]struct{}{ana: {bia: {}}}
	s.calls["c2"] = call("c2", caio)

	trace := apptrace.NewTrace(time.Now())
	states, err := s.ListActiveByServer(apptrace.WithTrace(context.Background(), trace), server)
	if err != nil || len(states) != 2 {
		t.Fatalf("chamadas = %d, %v; quer 2", len(states), err)
	}
	for _, st := range states {
		for _, p := range st.Participants {
			if p.UserInfo.ID != p.UserID || p.DisplayName == "" {
				t.Errorf("participante sem os dados: %+v", p)
			}
		}
		if st.Call.ID == "c1" && (len(st.ScreenWatchers[ana]) != 1 || st.ScreenWatchers[ana][0].ID != bia) {
			t.Errorf("quem assiste a ana = %+v; quer a bia", st.ScreenWatchers)
		}
	}
	if got := trace.Finish("GET /x", 200, "", time.Now()).QueryCount; got != 1 {
		t.Errorf("consultas = %d, quer 1", got)
	}
}
