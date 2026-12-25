package main

import (
	"image/png"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDrawableName(t *testing.T) {
	for name, want := range map[string]string{
		"ゆっちー🎈": "ゆっちー",
		"🎈":     "",
		"한국어":   "",
		"田中彅":   "田中彅",
		// 分解形の文字は合成する。
		"Zoe\u0308":     "Zo\u00eb",
		"か\u3099":       "が",
		"q\u0308":       "",
		"\ufa19\ufe0f":  "\ufa19",
		"1\ufe0f\u20e3": "1",
	} {
		if got := drawableName(name); got != want {
			t.Errorf("drawableName(%q) = %q, want %q", name, got, want)
		}
	}
}

func TestShareCard(t *testing.T) {
	for file, card := range map[string]shareCard{
		"normal": {displayName: "ゆっちー", visitedCount: 45, spotCount: 190},
		"long":   {displayName: strings.Repeat("長い名前", 12), visitedCount: 189, spotCount: 190},
		"full":   {displayName: "W", visitedCount: 190, spotCount: 190},
		"empty":  {displayName: "🎈"},
	} {
		// CARD_DIRを指定すると、見た目を確認できるよう画像を保存する。
		out := io.Discard
		if dir := os.Getenv("CARD_DIR"); dir != "" {
			f, err := os.Create(filepath.Join(dir, file+".png"))
			if err != nil {
				t.Fatal(err)
			}
			defer f.Close()
			out = f
		}
		r, w := io.Pipe()
		go func() { w.CloseWithError(card.encodePNG(w)) }()
		img, err := png.Decode(io.TeeReader(r, out))
		if err != nil {
			t.Fatalf("%s: %v", file, err)
		}
		if size := img.Bounds().Size(); size.X != cardWidth || size.Y != cardHeight {
			t.Errorf("%s: size %v", file, size)
		}
	}
}
