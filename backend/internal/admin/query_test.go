package admin

import "testing"

func TestParseSearch(t *testing.T) {
	tests := []struct {
		raw  string
		kind searchKind
		arg  string
	}{
		{"", searchAll, ""},
		{"   ", searchAll, ""},
		{"0b5c3a52-6f0e-4f7e-9a59-1f2d3c4b5a69", searchID, "0b5c3a52-6f0e-4f7e-9a59-1f2d3c4b5a69"},
		{"Ana@Ex.com", searchEmail, "Ana@Ex.com"},
		{"@fulano", searchText, "%fulano%"},
		{"@", searchAll, ""},
		{" an_a% ", searchText, `%an\_a\%%`},
	}
	for _, tt := range tests {
		got := parseSearch(tt.raw)
		if got.kind != tt.kind || got.arg != tt.arg {
			t.Errorf("parseSearch(%q) = %+v, quer %v %q", tt.raw, got, tt.kind, tt.arg)
		}
	}
}

func TestParseSearchCortaTextoLongo(t *testing.T) {
	long := ""
	for range 200 {
		long += "a"
	}
	if got := parseSearch(long); len(got.arg) != maxSearchLen+2 {
		t.Fatalf("arg com %d bytes, quer %d", len(got.arg), maxSearchLen+2)
	}
}

func TestPageNumber(t *testing.T) {
	for raw, want := range map[string]int{"": 1, "0": 1, "-3": 1, "x": 1, "2": 2, "999999": maxPage} {
		if got := pageNumber(raw); got != want {
			t.Errorf("pageNumber(%q) = %d, quer %d", raw, got, want)
		}
	}
}

func TestPageOf(t *testing.T) {
	rows := []int{1, 2, 3}
	if got, more := pageOf(rows, 2); len(got) != 2 || !more {
		t.Fatalf("pageOf(3 linhas, 2) = %v, %v", got, more)
	}
	if got, more := pageOf(rows, 3); len(got) != 3 || more {
		t.Fatalf("pageOf(3 linhas, 3) = %v, %v", got, more)
	}
	if got, _ := pageOf[int](nil, 3); got == nil {
		t.Fatal("lista vazia saiu nil (vira null no JSON)")
	}
}
