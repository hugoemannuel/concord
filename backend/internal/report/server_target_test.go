package report

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"testing"

	"github.com/google/uuid"
)

// fakeServers: só quem está em visible enxerga o servidor.
type fakeServers struct {
	data    map[string]*ServerData
	visible map[string]bool
}

func (f fakeServers) FindVisible(_ context.Context, serverID, viewerID string) (*ServerData, error) {
	data, ok := f.data[serverID]
	if !ok || !f.visible[serverID+":"+viewerID] {
		return nil, ErrNotFound
	}
	return data, nil
}

func serverHarness() (*Service, *fakeStore, *fakePub, string) {
	svc, st, _, _, _, _, _, _, _, pub := testHarness()
	id := uuid.NewString()
	svc.SetServers(fakeServers{
		data: map[string]*ServerData{id: {OwnerID: "u-dono", Snapshot: ServerSnapshot{
			ServerID: id, Name: "Clube ruim", IconURL: "/api/profile-media/icone", BannerURL: "/api/server-profile-images/capa", Description: "descrição ruim",
			Tag: "RUIM", Traits: []string{"traço"}, Games: []string{"Xadrez"}, MemberCount: 7,
		}}},
		visible: map[string]bool{id + ":u-rep": true, id + ":u-dono": true},
	})
	return svc, st, pub, id
}

func reportServer(id, category string) CreateInput {
	return CreateInput{TargetType: TargetServer, Destination: DestSalinha, Category: category, ServerID: &id}
}

func TestDenunciarServidorCongelaORetrato(t *testing.T) {
	svc, st, pub, id := serverHarness()
	rep, err := svc.Create(context.Background(), "u-rep", reportServer(id, "server_banner"))
	if err != nil {
		t.Fatal(err)
	}
	saved := st.lastCreate
	if saved.TargetType != TargetServer || *saved.ServerID != id || saved.ReportedUserID == nil || *saved.ReportedUserID != "u-dono" {
		t.Fatalf("gravou %+v", saved)
	}
	var snap Snapshot
	if err := json.Unmarshal(saved.EvidenceSnapshot, &snap); err != nil || snap.Server == nil {
		t.Fatalf("retrato = %s (%v)", saved.EvidenceSnapshot, err)
	}
	if s := snap.Server; s.Name != "Clube ruim" || s.IconURL != "/api/profile-media/icone" || s.BannerURL == "" || s.Description == "" || s.Tag != "RUIM" || s.MemberCount != 7 {
		t.Fatalf("retrato = %+v", s)
	}
	// Quem denuncia não descobre quem é o dono pela resposta.
	if rep.ReportedUserID != nil || rep.ReportedUsername != nil || rep.ReportedName != nil {
		t.Fatalf("a resposta entrega o dono: %+v", rep)
	}
	if len(pub.salinhaCalls) != 1 || len(pub.serverCalls) != 0 {
		t.Fatalf("avisos: salinha %v, servidor %v", pub.salinhaCalls, pub.serverCalls)
	}
}

func TestDenunciarServidorRecusa(t *testing.T) {
	svc, _, _, id := serverHarness()
	cases := []struct {
		name, who, id string
		want          error
	}{
		{"quem não vê o servidor", "u-fora", id, ErrNotFound},
		{"servidor que não existe", "u-rep", uuid.NewString(), ErrNotFound},
		{"o próprio dono", "u-dono", id, ErrOwnServer},
	}
	for _, tc := range cases {
		if _, err := svc.Create(context.Background(), tc.who, reportServer(tc.id, "harassment")); !errors.Is(err, tc.want) {
			t.Errorf("%s: %v, quero %v", tc.name, err, tc.want)
		}
	}
}

func TestHandlerDenunciaDeServidor(t *testing.T) {
	svc, _, _, id := serverHarness()
	body := `{"target_type":"server","destination":"salinha","category":"server_name","server_id":"` + id + `"}`
	for who, want := range map[string]struct {
		status int
		part   string
	}{
		"u-rep":  {http.StatusCreated, `"target_type":"server"`},
		"u-fora": {http.StatusNotFound, `"code":"not_found"`},
		"u-dono": {http.StatusBadRequest, `"code":"own_server"`},
	} {
		rec := doReq(setupHandlerRouter(svc, who), http.MethodPost, "/api/reports", body)
		if rec.Code != want.status || !strings.Contains(rec.Body.String(), want.part) {
			t.Errorf("%s: %d %s", who, rec.Code, rec.Body)
		}
		if strings.Contains(rec.Body.String(), "dono") && who == "u-rep" {
			t.Errorf("a resposta cita o dono: %s", rec.Body)
		}
	}
	if rec := doReq(setupHandlerRouter(svc, "tech-1"), http.MethodGet, "/api/salinha/reports?target_type=server", ""); rec.Code != http.StatusOK {
		t.Errorf("filtro da fila = %d %s", rec.Code, rec.Body)
	}
}
