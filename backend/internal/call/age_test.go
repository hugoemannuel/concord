package call

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/permission"
)

// adultVoice: "geral" é 18+; "bia" confirmou, "ana" não.
func adultVoice(t *testing.T) (*Service, *permission.Snapshot) {
	t.Helper()
	snap := voiceSnapshot().WithMember("bia").WithAgeRestricted("geral").WithAdult("bia", time.Now().Add(-time.Hour))
	svc, _, _ := newVoiceService(snap)
	svc.findChannel = capacityChannel(0)
	return svc, snap
}

func TestVoz18SoParaQuemConfirmou(t *testing.T) {
	svc, _ := adultVoice(t)
	mustEnter(t, svc, "bia")
	for _, who := range []string{"ana", "dono", "mod"} {
		if _, err := svc.StartChannel(context.Background(), who, "geral"); !errors.Is(err, permission.ErrAgeRestricted) {
			t.Errorf("%s: err = %v", who, err)
		}
	}
	rec := callRequest(t, svc, "ana", http.MethodPost, "/api/calls", `{"type":"channel","channel_id":"geral"}`)
	if rec.Code != http.StatusForbidden || !strings.Contains(rec.Body.String(), `"code":"age_restricted"`) {
		t.Fatalf("resposta = %d %s", rec.Code, rec.Body)
	}
}

func TestVoz18BaterNaPortaEConvite(t *testing.T) {
	svc, _ := adultVoice(t)
	mustEnter(t, svc, "bia")
	ac := geralCall(svc)
	ac.info.Locked = true
	if err := svc.RequestJoin(context.Background(), ac.info.ID, "ana"); !errors.Is(err, permission.ErrAgeRestricted) {
		t.Errorf("bater na porta: %v", err)
	}
	ac.invitesLocked().sent["ana"] = invitation{inviterID: "bia", at: time.Now()}
	rec := callRequest(t, svc, "ana", http.MethodPost, "/api/calls/"+ac.info.ID+"/invites/open", `{}`)
	if rec.Code != http.StatusForbidden || !strings.Contains(rec.Body.String(), `"code":"age_restricted"`) {
		t.Errorf("abrir convite: %d %s", rec.Code, rec.Body)
	}
	// Quem convida não descobre que a pessoa não confirmou (ou é menor).
	if !svc.mayBeInvited(context.Background(), "geral", "ana") || svc.mayBeInvited(context.Background(), "vip-voz", "ana") {
		t.Error("o convite conta quem não confirmou a idade")
	}
}

func TestModeradorNaoMoveParaVoz18QuemNaoConfirmou(t *testing.T) {
	svc, _ := adultVoice(t)
	if _, err := svc.StartChannel(context.Background(), "ana", "palco"); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.MoveToChannel(context.Background(), "mod", "ana", "geral"); !errors.Is(err, ErrTargetCannotJoin) {
		t.Fatalf("mover: %v", err)
	}
	if loc, ok := svc.voiceLocationOf("ana"); !ok || loc.channelID != "palco" {
		t.Fatal("ana devia continuar onde estava")
	}
}

func TestDesfezAConfirmacaoSaiDaVoz(t *testing.T) {
	svc, snap := adultVoice(t)
	mustEnter(t, svc, "bia")
	callID := geralCall(svc).info.ID
	svc.LeaveIfBarred(context.Background(), "bia")
	if !svc.IsParticipant(callID, "bia") {
		t.Fatal("quem confirmou não sai")
	}
	delete(snap.Adults, "bia")
	svc.LeaveIfBarred(context.Background(), "bia")
	if svc.IsParticipant(callID, "bia") {
		t.Fatal("bia devia ter saído")
	}
	svc.LeaveIfBarred(context.Background(), "ana") // fora de call: nada a fazer
}

func TestCanalQueVira18TiraQuemNaoConfirmou(t *testing.T) {
	snap := voiceSnapshot().WithMember("bia").WithAdult("bia", time.Now().Add(-time.Hour))
	svc, _, _ := newVoiceService(snap)
	svc.findChannel = capacityChannel(0)
	mustEnter(t, svc, "ana", "bia")
	callID := geralCall(svc).info.ID
	snap.WithAgeRestricted("geral")
	svc.RevalidateServer(context.Background(), "srv-1")
	if svc.IsParticipant(callID, "ana") || !svc.IsParticipant(callID, "bia") {
		t.Fatal("devia sair só quem não confirmou")
	}
}

func TestListaDeVozMostraOCanal18(t *testing.T) {
	svc, _ := adultVoice(t)
	mustEnter(t, svc, "bia")
	ch := "geral"
	states := []*StateResponse{{Call: &Call{ID: "c1", ChannelID: &ch}}}
	if got := svc.VisibleStates(context.Background(), "srv-1", "ana", states); len(got) != 1 {
		t.Fatal("a lotação do canal 18+ devia aparecer na lista")
	}
}
