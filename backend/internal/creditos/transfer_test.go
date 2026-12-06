package creditos

import (
	"context"
	"testing"
)

// O GET /creditos ainda manda o mínimo da antiga transferência: os apps
// instalados leem o campo (a rota recusa sempre, ADR 0086).
func TestViewMantemOMinimoDaTransferenciaParaOsAppsAntigos(t *testing.T) {
	e := newEnv(true, false)
	e.verified("a")
	v, err := e.svc.View(context.Background(), "a")
	if err != nil || v.TransferMinCents != TransferMinCents {
		t.Fatalf("view = %+v, %v", v, err)
	}
}
