package media

import (
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

// stallServer lê o corpo com o prazo dado e devolve o erro da leitura.
func stallServer(t *testing.T, timeout time.Duration, after func(*http.Request)) (*httptest.Server, chan error) {
	t.Helper()
	result := make(chan error, 1)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, err := io.Copy(io.Discard, newStallBody(w, r.Body, timeout))
		after(r)
		result <- err
	}))
	t.Cleanup(srv.Close)
	return srv, result
}

func TestStalledUploadIsCut(t *testing.T) {
	srv, result := stallServer(t, 50*time.Millisecond, func(*http.Request) {})
	conn, err := net.Dial("tcp", srv.Listener.Addr().String())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	io.WriteString(conn, "POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 1000\r\n\r\npouco")
	select {
	case err := <-result:
		if !errors.Is(err, os.ErrDeadlineExceeded) {
			t.Fatalf("err = %v, esperado o prazo", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("o upload parado não foi cortado")
	}
}

// Devagar mas sempre: o envio passa do prazo inteiro e não é cortado, nem o que vem depois dele.
func TestSlowUploadIsNotCut(t *testing.T) {
	const timeout = 200 * time.Millisecond
	srv, result := stallServer(t, timeout, func(r *http.Request) {
		time.Sleep(2 * timeout)
		if r.Context().Err() != nil {
			t.Error("o prazo da leitura derrubou o resto do pedido")
		}
	})
	body, feed := io.Pipe()
	go func() {
		for range 8 {
			time.Sleep(timeout / 4)
			io.WriteString(feed, strings.Repeat("x", 100))
		}
		feed.Close()
	}()
	res, err := http.Post(srv.URL, "application/octet-stream", body)
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if err := <-result; err != nil {
		t.Fatalf("err = %v", err)
	}
}
