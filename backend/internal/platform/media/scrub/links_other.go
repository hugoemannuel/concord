//go:build !unix

package scrub

import "io/fs"

// seenLink: fora do Unix, o arquivo de dois nomes conta duas vezes.
func seenLink(map[uint64]bool, fs.FileInfo) bool { return false }
