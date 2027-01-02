package permission

import (
	"slices"
	"testing"
)

func TestInvalidarOServidorAvisaQuemGuardaDadosDele(t *testing.T) {
	s := NewService(nil)
	var told []string
	s.OnInvalidate(func(serverID string) { told = append(told, "a:"+serverID) })
	s.OnInvalidate(func(serverID string) { told = append(told, "b:"+serverID) })

	s.InvalidateServer("s1")

	if !slices.Equal(told, []string{"a:s1", "b:s1"}) {
		t.Errorf("avisos = %v", told)
	}
}
