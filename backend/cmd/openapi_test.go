package main

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/lifecycle"
)

func TestSubcomandosSemBanco(t *testing.T) {
	var out bytes.Buffer
	if done, err := offline([]string{"servidor", "openapi"}, &out); !done || err != nil {
		t.Fatalf("openapi = %v, %v", done, err)
	}
	if !json.Valid(out.Bytes()) || !strings.Contains(out.String(), `"openapi": "3.1.0"`) {
		t.Errorf("openapi não escreveu o documento: %.80s", out.String())
	}
	out.Reset()
	if done, _ := offline([]string{"servidor", "capabilities"}, &out); !done || strings.TrimSpace(out.String()) != lifecycle.SocketActivationCapability {
		t.Errorf("capabilities = %q", out.String())
	}
	for _, args := range [][]string{{"servidor"}, {"servidor", "migrate"}} {
		if done, _ := offline(args, &out); done {
			t.Errorf("%v não é para terminar aqui", args)
		}
	}
}
