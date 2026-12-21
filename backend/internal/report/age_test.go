package report

import (
	"context"
	"strings"
	"testing"
)

// O administrador que não confirmou a idade trata a denúncia sem ver o conteúdo
// do canal 18+; quem confirmou vê a evidência inteira.
func TestEvidenciaDeCanal18SoParaQuemConfirmou(t *testing.T) {
	ctx := context.Background()
	svc, _, _, _, _, _, _, perms, _, _ := testHarness()
	mid := "m-chan"
	created, err := svc.Create(ctx, "u-rep", CreateInput{TargetType: TargetMessage, Destination: DestServer, MessageID: &mid, Category:    "harassment"})
	if err != nil {
		t.Fatal(err)
	}
	perms.ageBlocked = map[string]bool{"adm-menor": true}

	read := func(who string) string {
		list, err := svc.ListServer(ctx, who, "srv-1", ListFilter{})
		if err != nil || len(list) != 1 {
			t.Fatalf("%s: %v %v", who, list, err)
		}
		return string(list[0].EvidenceSnapshot)
	}
	if got := read("adm-menor"); strings.Contains(got, "ataque") || strings.Contains(got, "attachments") || !strings.Contains(got, AdultEvidenceNotice) || !strings.Contains(got, "Bad") {
		t.Errorf("sem confirmar: %s", got)
	}
	if got := read("adm"); !strings.Contains(got, "ataque") {
		t.Errorf("quem confirmou não viu: %s", got)
	}
	done, err := svc.ResolveServer(ctx, "adm-menor", "srv-1", created.ID, ResolveInput{Action: StatusResolved})
	if err != nil || strings.Contains(string(done.EvidenceSnapshot), "ataque") {
		t.Errorf("resolver: %v %v", done, err)
	}
}
