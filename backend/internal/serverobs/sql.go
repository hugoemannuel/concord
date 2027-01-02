package serverobs

import (
	"strconv"
	"strings"
)

// placeholders: "$1,$2,...,$n".
func placeholders(n int) string {
	var b strings.Builder
	for i := 1; i <= n; i++ {
		if i > 1 {
			b.WriteByte(',')
		}
		b.WriteString("$" + strconv.Itoa(i))
	}
	return b.String()
}

// upsertSQL: INSERT que substitui a linha da mesma chave, coluna a coluna (uma
// coluna nova na tabela não quebra o INSERT).
func upsertSQL(table, columns, key string) string {
	return mergeSQL(table, columns, key, nil)
}

// mergeKind: como juntar uma coluna com a que já está na linha.
type mergeKind int

const (
	mergeReplace  mergeKind = iota // vale a nova (o valor do momento)
	mergeSum                       // contador
	mergeGreatest                  // pico
	mergeKeep                      // vale a nova, se houver
	mergeBuckets                   // faixas de latência, somadas uma a uma
)

// mergeSQL: como o upsertSQL, juntando as colunas de kinds com o que já está lá.
// O processo antigo e o novo gravam no mesmo minuto (e na mesma janela de 5 min)
// de um deploy: substituir apagaria o pedaço do antigo.
func mergeSQL(table, columns, key string, kinds map[string]mergeKind) string {
	cols := strings.Split(columns, ",")
	set := make([]string, len(cols))
	for i, c := range cols {
		c = strings.TrimSpace(c)
		set[i] = c + " = " + kinds[c].expr(table+"."+c, "EXCLUDED."+c)
	}
	return `INSERT INTO ` + table + ` (` + columns + `) VALUES (` + placeholders(len(cols)) + `)
		ON CONFLICT (` + key + `) DO UPDATE SET ` + strings.Join(set, ", ")
}

func (k mergeKind) expr(old, new string) string {
	switch k {
	case mergeSum:
		return old + " + " + new
	case mergeGreatest:
		return "GREATEST(" + old + ", " + new + ")"
	case mergeKeep:
		return "COALESCE(" + new + ", " + old + ")"
	case mergeBuckets:
		return `NULLIF(ARRAY(SELECT COALESCE(a.n, 0) + COALESCE(b.n, 0)
			FROM unnest(` + old + `) WITH ORDINALITY AS a(n, i) FULL JOIN unnest(` + new + `) WITH ORDINALITY AS b(n, i) USING (i)
			ORDER BY i), '{}')`
	}
	return new
}

// kindsOf: as colunas da lista com o mesmo jeito de juntar.
func kindsOf(sum, greatest, keep string) map[string]mergeKind {
	out := map[string]mergeKind{"buckets": mergeBuckets}
	for kind, columns := range map[mergeKind]string{mergeSum: sum, mergeGreatest: greatest, mergeKeep: keep} {
		for _, c := range strings.Fields(columns) {
			out[c] = kind
		}
	}
	return out
}
