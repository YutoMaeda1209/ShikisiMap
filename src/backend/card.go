package main

import (
	"bytes"
	_ "embed"
	"fmt"
	"io"
	"math"
	"strings"
	"unicode"

	"github.com/fogleman/gg"
	"golang.org/x/image/font"
	"golang.org/x/image/font/opentype"
	"golang.org/x/image/font/sfnt"
	"golang.org/x/image/webp"
	"golang.org/x/text/unicode/norm"
)

const (
	cardWidth  = 1200
	cardHeight = 630
)

var (
	//go:embed assets/NotoSansJP-Bold.otf
	cardFontData []byte
	//go:embed assets/logo.webp
	cardLogoData []byte

	cardFont = must(opentype.Parse(cardFontData))
	cardLogo = must(webp.Decode(bytes.NewReader(cardLogoData)))
)

func must[T any](v T, err error) T {
	if err != nil {
		panic(err)
	}
	return v
}

// shareCardは、訪問記録を共有したときにSNSに表示される画像の内容を表す。
type shareCard struct {
	displayName  string
	visitedCount int64
	spotCount    int64
}

// percentは、残りがあるのに100%と表示しないよう、切り捨てる。
func (card shareCard) percent() int64 {
	if card.spotCount == 0 {
		return 0
	}
	return card.visitedCount * 100 / card.spotCount
}

// 色はフロントエンドのtheme.tsに合わせている。
func (card shareCard) encodePNG(w io.Writer) error {
	const (
		left      = 80.0
		textWidth = 600.0
		ringX     = 920.0
		ringY     = cardHeight / 2.0
		ringR     = 180.0
	)
	dc := gg.NewContext(cardWidth, cardHeight)
	dc.SetHexColor("#fafafa")
	dc.Clear()
	dc.SetHexColor("#db8515")
	dc.DrawRectangle(0, cardHeight-16, cardWidth, 16)
	dc.Fill()
	dc.DrawImage(cardLogo, left, 64)

	text := func(s string, size, x, y, anchorX float64, color string) error {
		face, err := newCardFace(size)
		if err != nil {
			return err
		}
		defer face.Close()
		dc.SetFontFace(face)
		dc.SetHexColor(color)
		dc.DrawStringAnchored(s, x, y, anchorX, 0)
		return nil
	}

	if name := drawableName(card.displayName); name != "" {
		name, size, err := fitName(name, textWidth)
		if err != nil {
			return err
		}
		if err := text(name, size, left, 320, 0, "#232323"); err != nil {
			return err
		}
		if err := text("さんの巡礼記録", 44, left, 390, 0, "#626060"); err != nil {
			return err
		}
	} else if err := text("巡礼記録", 80, left, 360, 0, "#232323"); err != nil {
		return err
	}
	if err := text(fmt.Sprintf("%d / %d か所", card.visitedCount, card.spotCount), 60, left, 510, 0, "#3b6939"); err != nil {
		return err
	}

	dc.SetLineWidth(44)
	dc.SetHexColor("#d5dfd2")
	dc.DrawCircle(ringX, ringY, ringR)
	dc.Stroke()
	if card.visitedCount > 0 && card.spotCount > 0 {
		rate := float64(card.visitedCount) / float64(card.spotCount)
		// 残りが少ないと、端の丸みで円が閉じて見えてしまう。
		if rate < 0.9 {
			dc.SetLineCapRound()
		} else {
			dc.SetLineCapButt()
		}
		dc.SetHexColor("#3b6939")
		dc.DrawArc(ringX, ringY, ringR, -math.Pi/2, -math.Pi/2+2*math.Pi*rate)
		dc.Stroke()
	}
	if err := text(fmt.Sprintf("%d%%", card.percent()), 96, ringX, ringY+34, 0.5, "#232323"); err != nil {
		return err
	}
	return dc.EncodePNG(w)
}

// font.Faceは並行して使えないので、描画のたびに作成する。
func newCardFace(size float64) (font.Face, error) {
	return opentype.NewFace(cardFont, &opentype.FaceOptions{Size: size, DPI: 72})
}

// drawableNameは、絵文字など、フォントにない記号を取り除く。
// 文字が欠けると別の名前になってしまうので、フォントにない文字がある場合は空文字列を返す。
func drawableName(name string) string {
	// 濁点などが分かれていると正しく描画できないので、合成する。
	// 異体字が別の字に変わることがあるので、必要な場合だけ行う。
	if strings.ContainsFunc(name, isCombining) {
		name = norm.NFC.String(name)
	}
	var buf sfnt.Buffer
	var b strings.Builder
	for _, r := range name {
		if i, err := cardFont.GlyphIndex(&buf, r); err == nil && i != 0 {
			b.WriteRune(r)
		} else if unicode.IsLetter(r) || unicode.IsNumber(r) || isCombining(r) {
			return ""
		}
	}
	return strings.TrimSpace(b.String())
}

// isCombiningは、絵文字や異体字の指定に使うものを除く、結合文字かどうかを返す。
func isCombining(r rune) bool {
	const keycap = '\u20e3'
	return unicode.IsMark(r) && r != keycap && !unicode.Is(unicode.Variation_Selector, r)
}

// fitNameは、幅に収まるまで文字を小さくし、それでも収まらない場合は末尾を省略する。
func fitName(name string, width float64) (string, float64, error) {
	const maxSize, minSize = 80.0, 44.0
	face, err := newCardFace(maxSize)
	if err != nil {
		return "", 0, err
	}
	defer face.Close()
	measure := func(s string) float64 { return float64(font.MeasureString(face, s)) / 64 }

	if size := maxSize * width / measure(name); size >= minSize {
		return name, min(size, maxSize), nil
	}
	runes := []rune(name)
	for len(runes) > 1 && measure(string(runes)+"…")*minSize/maxSize > width {
		runes = runes[:len(runes)-1]
	}
	return string(runes) + "…", minSize, nil
}
