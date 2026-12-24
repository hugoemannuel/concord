package botrules

import (
	"os"
	"testing"
)

// Os modelos prontos do app (frontend/.../botRules/lib/templates.ts, que grava este
// arquivo) passam no validador e no esquema, sem aviso.
func TestModelosDoApp(t *testing.T) {
	raw, err := os.ReadFile("testdata/modelos.json")
	if err != nil {
		t.Fatal(err)
	}
	report, err := Validate(raw, true)
	if err != nil || !report.Valid || len(report.Warnings) > 0 {
		t.Errorf("= %+v, %v", report, err)
	}
	if !newChecker(t).valid(string(raw)) {
		t.Error("o esquema recusou os modelos")
	}
}
