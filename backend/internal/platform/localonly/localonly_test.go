package localonly

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestFromThisMachine(t *testing.T) {
	tests := []struct {
		name    string
		remote  string
		headers map[string]string
		want    bool
	}{
		{"ipv4 local", "127.0.0.1:51000", nil, true},
		{"ipv6 local", "[::1]:51000", nil, true},
		{"de fora", "203.0.113.7:443", nil, false},
		{"pelo Caddy (X-Forwarded-For)", "127.0.0.1:51000", map[string]string{"X-Forwarded-For": "203.0.113.7"}, false},
		{"Forwarded", "127.0.0.1:51000", map[string]string{"Forwarded": "for=203.0.113.7"}, false},
		{"X-Real-IP", "127.0.0.1:51000", map[string]string{"X-Real-IP": "203.0.113.7"}, false},
		{"endereço sem porta", "127.0.0.1", nil, false},
		{"endereço que não é IP", "localhost:51000", nil, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/internal/x", nil)
			req.RemoteAddr = tt.remote
			for k, v := range tt.headers {
				req.Header.Set(k, v)
			}
			if got := FromThisMachine(req); got != tt.want {
				t.Fatalf("FromThisMachine = %v, quer %v", got, tt.want)
			}
		})
	}
}
