package linkpreview

import (
	"context"
	"crypto/tls"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"net/url"
	"strings"
	"testing"
)

// httpsClientFor: como clientFor, aceitando o certificado do servidor de teste.
func httpsClientFor(t *testing.T, srv *httptest.Server) *SafeClient {
	t.Helper()
	c := clientFor(t, srv)
	c.http.Transport.(*http.Transport).TLSClientConfig = &tls.Config{RootCAs: srv.Client().Transport.(*http.Transport).TLSClientConfig.RootCAs}
	return c
}

func TestPostJSONMandaCorpoECabecalhos(t *testing.T) {
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		if r.Method != http.MethodPost || r.Header.Get("Content-Type") != "application/json" || r.Header.Get("X-Um") != "1" {
			t.Errorf("pedido = %s %v", r.Method, r.Header)
		}
		w.WriteHeader(http.StatusTeapot)
		_, _ = w.Write(append([]byte("eco:"), body...))
	}))
	defer srv.Close()
	status, body, err := httpsClientFor(t, srv).PostJSON(context.Background(), srv.URL, map[string]string{"X-Um": "1"}, []byte(`{}`), 100)
	if err != nil || status != http.StatusTeapot || string(body) != "eco:{}" {
		t.Errorf("PostJSON = %d %q %v", status, body, err)
	}
}

func TestPostJSONNaoSegueRedirecionamentoNemCorpoGigante(t *testing.T) {
	followed := false
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/vai":
			http.Redirect(w, r, "/chegou", http.StatusTemporaryRedirect)
		case "/chegou":
			followed = true
		default:
			_, _ = io.WriteString(w, strings.Repeat("x", 101))
		}
	}))
	defer srv.Close()
	c := httpsClientFor(t, srv)
	if status, _, err := c.PostJSON(context.Background(), srv.URL+"/vai", nil, nil, 100); err != nil || status != http.StatusTemporaryRedirect || followed {
		t.Errorf("redirecionamento: %d %v, seguiu = %v", status, err, followed)
	}
	if _, _, err := c.PostJSON(context.Background(), srv.URL+"/grande", nil, nil, 100); !errors.Is(err, ErrBodyTooBig) {
		t.Errorf("corpo gigante: %v", err)
	}
}

func TestPostJSONSoHTTPSESoForaDaRede(t *testing.T) {
	c := NewSafeClient()
	for _, raw := range []string{
		"http://example.com/", "https://127.0.0.1/", "https://localhost/", "https://10.0.0.1/", "https://169.254.169.254/latest",
		"https://[::1]/", "https://example.com:8443/", "https://ana@example.com/", "ftp://example.com/", "://",
	} {
		if _, _, err := c.PostJSON(context.Background(), raw, nil, nil, 10); !errors.Is(err, ErrBlocked) {
			t.Errorf("PostJSON(%s) = %v, quer ErrBlocked", raw, err)
		}
	}
}

// A exceção do roteiro de testes abre um endereço só: nem outra porta nem outro IP.
func TestNewSafeClientWithLocalAbreSoUmEndereco(t *testing.T) {
	srv := httptest.NewTLSServer(http.NotFoundHandler())
	defer srv.Close()
	other := httptest.NewTLSServer(http.NotFoundHandler())
	defer other.Close()
	addr := func(raw string) netip.AddrPort {
		u, _ := url.Parse(raw)
		return netip.MustParseAddrPort(u.Host)
	}
	c := NewSafeClientWithLocal(addr(srv.URL))
	c.http.Transport.(*http.Transport).TLSClientConfig = &tls.Config{InsecureSkipVerify: true}
	if status, _, err := c.PostJSON(context.Background(), srv.URL, nil, nil, 100); err != nil || status != http.StatusNotFound {
		t.Errorf("o endereço liberado: %d %v", status, err)
	}
	if _, _, err := c.PostJSON(context.Background(), other.URL, nil, nil, 100); !errors.Is(err, ErrBlocked) {
		t.Errorf("outro endereço local: %v", err)
	}
}
