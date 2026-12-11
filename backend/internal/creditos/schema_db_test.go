package creditos

import (
	"context"
	"testing"
)

// Os índices que as consultas de toda conferência precisam.
func TestIndicesDB(t *testing.T) {
	db := openDB(t)
	var def string
	err := db.QueryRow(context.Background(), `
		SELECT indexdef FROM pg_indexes
		WHERE tablename = 'creditos_lancamentos' AND indexdef LIKE '%(recarga_id)%'`).Scan(&def)
	if err != nil {
		t.Fatalf("EntryKeys filtra por recarga_id e não há índice: %v", err)
	}
}
