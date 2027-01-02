package call

import (
	"context"
	"errors"
	"testing"
)

// Só as chamadas de canal, vivas e deste servidor; quem não foi achado continua
// na lista, só com o id.
func TestChamadasAtivasDoServidor(t *testing.T) {
	here, there := "s1", "s2"
	s := serviceWithCall("aqui", "ana", "sumiu")
	s.lookupUser = func(_ context.Context, id string) (UserInfo, error) {
		if id == "sumiu" {
			return UserInfo{}, errors.New("sem conta")
		}
		return UserInfo{ID: id, DisplayName: "Nome de " + id}, nil
	}
	s.calls["aqui"].info.ServerID = &here
	s.calls["aqui"].screenWatchers = map[string]map[string]struct{}{"ana": {"sumiu": {}}}
	for id, info := range map[string]*Call{
		"outro servidor": {Type: TypeChannel, Status: StatusActive, ServerID: &there},
		"acabou":         {Type: TypeChannel, Status: StatusEnded, ServerID: &here},
		"dm":             {Type: TypeDM, Status: StatusActive, ServerID: &here},
		"sem servidor":   {Type: TypeChannel, Status: StatusActive},
	} {
		info.ID = id
		s.calls[id] = &activeCall{info: info, participants: map[string]*participantState{}}
	}
	s.screenSharers["aqui"] = map[string]struct{}{"bia": {}, "ana": {}}

	states, err := s.ListActiveByServer(context.Background(), here)
	if err != nil || len(states) != 1 || states[0].Call.ID != "aqui" {
		t.Fatalf("chamadas = %+v, %v; quer só a daqui", states, err)
	}
	st := states[0]
	names := map[string]string{}
	for _, p := range st.Participants {
		names[p.UserID] = p.DisplayName
	}
	if len(names) != 2 || names["ana"] != "Nome de ana" || names["sumiu"] != "" {
		t.Errorf("participantes = %v", names)
	}
	if len(st.ScreenSharing) != 2 || st.ScreenSharing[0] != "ana" {
		t.Errorf("transmitindo = %v, quer ana e bia em ordem", st.ScreenSharing)
	}
	if w := st.ScreenWatchers["ana"]; len(w) != 1 || w[0].ID != "sumiu" {
		t.Errorf("assistindo a ana = %+v", w)
	}
}
