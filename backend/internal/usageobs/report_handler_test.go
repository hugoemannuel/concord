package usageobs

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

type fakePanel struct {
	dev             bool
	devErr, loadErr error
	days            int
}

func (f *fakePanel) IsDev(context.Context, string) (bool, error) { return f.dev, f.devErr }

func (f *fakePanel) Load(_ context.Context, days int) (reportData, error) {
	f.days = days
	return reportData{days: days}, f.loadErr
}

func TestPainelSoParaDevECom7Ou30Dias(t *testing.T) {
	boom := errors.New("banco fora")
	cases := map[string]struct {
		panel fakePanel
		query string
		want  int
		days  int
	}{
		"dev, 30 por padrão": {fakePanel{dev: true}, "", 200, 30},
		"dev, 7 dias":        {fakePanel{dev: true}, "?days=7", 200, 7},
		"outro período":      {fakePanel{dev: true}, "?days=14", 400, 0},
		"não é número":       {fakePanel{dev: true}, "?days=x", 400, 0},
		"não é dev":          {fakePanel{}, "", 403, 0},
		"erro ao conferir":   {fakePanel{devErr: boom}, "", 500, 0},
		"erro ao ler":        {fakePanel{dev: true, loadErr: boom}, "", 500, 30},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			w := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(w)
			c.Request = httptest.NewRequest(http.MethodGet, "/obs/usage"+tc.query, nil)
			NewReportHandler(&tc.panel, &tc.panel).Usage(c)
			if w.Code != tc.want || tc.panel.days != tc.days {
				t.Fatalf("status = %d, dias = %d; quer %d e %d", w.Code, tc.panel.days, tc.want, tc.days)
			}
			var r UsageReport
			if tc.want == 200 && (json.Unmarshal(w.Body.Bytes(), &r) != nil || len(r.Features) != len(catalog)) {
				t.Errorf("resposta sem a lista de funções: %s", w.Body)
			}
		})
	}
}
