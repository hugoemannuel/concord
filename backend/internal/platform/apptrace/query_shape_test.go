package apptrace

import (
	"fmt"
	"strings"
	"testing"
	"unicode/utf8"
)

func TestShapeOfJuntaAMesmaConsultaComValoresDiferentes(t *testing.T) {
	a := ShapeOf("SELECT * FROM users WHERE id = 1 -- a")
	b := ShapeOf("SELECT *\n\tFROM users WHERE id = 42")
	if a.ID != b.ID {
		t.Fatalf("ids diferentes para a mesma forma: %x e %x", a.ID, b.ID)
	}
	if a.SQL != "SELECT * FROM users WHERE id = ?" || a.Label != "SELECT FROM users" {
		t.Fatalf("forma inesperada: %+v", a)
	}
	if other := ShapeOf("SELECT * FROM channels WHERE id = 1"); other.ID == a.ID {
		t.Fatalf("consultas diferentes com o mesmo id")
	}
	if ShapeOf("SELECT * FROM users WHERE id = 1 -- a") != a {
		t.Fatalf("o mesmo texto deveria vir da memória")
	}
}

// Duas consultas longas que só diferem depois do corte continuam separadas, e
// o texto cortado segue UTF-8 válido (o Postgres recusa o lote inteiro se não).
func TestShapeOfCortaSemMisturarNemQuebrarLetra(t *testing.T) {
	long := `SELECT "` + strings.Repeat("é", maxShapeSQL) + `" FROM a`
	one, two := ShapeOf(long+" WHERE x = $1"), ShapeOf(long+" WHERE y = $1")
	if one.ID == two.ID {
		t.Fatalf("o corte misturou duas consultas")
	}
	for _, s := range []string{one.SQL, one.span, NormalizeSQL(long)} {
		if !utf8.ValidString(s) {
			t.Fatalf("texto cortado no meio de uma letra")
		}
	}
	if len(one.SQL) > maxShapeSQL || len(one.span) > maxSQLLen {
		t.Fatalf("cortes: %d e %d", len(one.SQL), len(one.span))
	}
}

func TestShapeCacheTemTeto(t *testing.T) {
	c := newShapeCache(3)
	for i := range 10 {
		c.get(fmt.Sprintf("SELECT %d FROM t%d", i, i))
		if len(c.byRaw) > 3 {
			t.Fatalf("memória passou do teto: %d", len(c.byRaw))
		}
	}
	huge := "SELECT " + strings.Repeat("x", maxRawLen)
	before := len(c.byRaw)
	if c.get(huge).ID == 0 || len(c.byRaw) != before {
		t.Fatalf("SQL gigante não deveria ocupar a memória")
	}
}

func TestShapeControleDeTransacao(t *testing.T) {
	for sql, want := range map[string]bool{
		"begin": true, "commit": true, "rollback": true, "savepoint sp_1": true, "release savepoint sp_1": true,
		"SELECT 1": false, "": false,
	} {
		if got := ShapeOf(sql).control; got != want {
			t.Errorf("%q: control = %v, quer %v", sql, got, want)
		}
	}
}

func TestSummarizeSQLDizATabelaPrincipal(t *testing.T) {
	for sql, want := range map[string]string{
		"WITH x AS (SELECT 1 FROM a) SELECT * FROM servers s JOIN x ON true": "WITH · SELECT FROM servers",
		"WITH x AS (SELECT 1 FROM a) INSERT INTO logs SELECT * FROM x":       "WITH · INSERT INTO logs",
		"WITH x AS (SELECT 1":              "WITH",
		"SELECT * FROM (SELECT * FROM b) y": "SELECT FROM b",
	} {
		if got := SummarizeSQL(sql); got != want {
			t.Errorf("%q: %q, quer %q", sql, got, want)
		}
	}
}
