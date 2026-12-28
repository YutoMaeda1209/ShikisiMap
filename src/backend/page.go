package main

import (
	"bytes"
	"context"
	"encoding/xml"
	"errors"
	"fmt"
	"html/template"
	"io"
	"log"
	"net/http"
	"regexp"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/models"
)

// index.htmlのうち、ページごとに差し替える範囲の目印
const (
	pageMetaStart = "<!-- page-meta -->"
	pageMetaEnd   = "<!-- /page-meta -->"
)

// pageMetaは、SNSや検索エンジンが読み取るページの情報を表す。
type pageMeta struct {
	Title       string
	Description string
	// 検索結果に載せないページでは空にする。
	CanonicalURL string
	ImageURL     string
	// 省略する場合は0にする。
	ImageWidth, ImageHeight int
}

var pageMetaTemplate = template.Must(template.New("").Parse(`
  <title>{{.Title}}</title>
  <meta name="description" content="{{.Description}}" />
  {{- with .CanonicalURL}}
  <link rel="canonical" href="{{.}}" />
  <meta property="og:url" content="{{.}}" />
  {{- end}}
  <meta name="twitter:card" content="summary_large_image" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="ShikisiMap" />
  <meta property="og:title" content="{{.Title}}" />
  <meta property="og:description" content="{{.Description}}" />
  <meta property="og:image" content="{{.ImageURL}}" />
  {{- if .ImageWidth}}
  <meta property="og:image:width" content="{{.ImageWidth}}" />
  <meta property="og:image:height" content="{{.ImageHeight}}" />
  {{- end}}
  `))

// canonicalTagsは、index.htmlのうち、トップページを正規のURLとして示す行に一致する。
var canonicalTags = regexp.MustCompile(`(?m)^.*(?:rel="canonical"|property="og:url").*\n`)

var frontendClient = &http.Client{Timeout: 5 * time.Second}

// getPageは、SNSや検索エンジンのクローラーが読み取れるよう、
// 共有された訪問記録やスポットの情報をindex.htmlに埋め込む。
func (s *server) getPage(c *gin.Context) {
	ctx := c.Request.Context()
	page, err := s.fetchIndex(ctx)
	if err != nil {
		internalError(c, err)
		return
	}
	var meta pageMeta
	userID, isShared := c.GetQuery("user")
	if isShared {
		// 訪問記録はリンクを知っている人に見せるものなので、検索結果には載せない。
		c.Header("X-Robots-Tag", "noindex")
		meta, err = s.shareMeta(ctx, userID)
		// 非公開の場合などに残るcanonicalはnoindexと矛盾するので取り除く。
		page = canonicalTags.ReplaceAll(page, nil)
	} else {
		meta, err = s.spotMeta(ctx, c.Query("spotId"))
	}
	if err == nil {
		var embedded []byte
		if embedded, err = embedPageMeta(page, meta); err == nil {
			page = embedded
		}
	}
	status := http.StatusOK
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		// 埋め込めなくても画面は表示できるので、元のページを返す。
		log.Printf("embed page meta: %v", err)
		if !isShared {
			// 検索エンジンがトップページの重複と判断しないよう、一時的な障害であることを示す。
			status = http.StatusServiceUnavailable
		}
	}
	// 非公開にした後に、以前の内容が表示されないようにする。
	c.Header("Cache-Control", "no-cache")
	c.Data(status, "text/html; charset=utf-8", page)
}

func embedPageMeta(page []byte, meta pageMeta) ([]byte, error) {
	before, rest, hasStart := bytes.Cut(page, []byte(pageMetaStart))
	_, after, hasEnd := bytes.Cut(rest, []byte(pageMetaEnd))
	if !hasStart || !hasEnd {
		return nil, errors.New("index.html has no page-meta block")
	}
	var block bytes.Buffer
	if err := pageMetaTemplate.Execute(&block, meta); err != nil {
		return nil, err
	}
	return bytes.Join([][]byte{before, block.Bytes(), after}, nil), nil
}

// fetchIndexは、ビルドごとに変わるアセットのファイル名に合わせるため、配信中のindex.htmlを取得する。
func (s *server) fetchIndex(ctx context.Context) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, s.frontendURL+"/", nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "text/html")
	res, err := frontendClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("fetch index.html: %s", res.Status)
	}
	return io.ReadAll(res.Body)
}

// spotURLは、スポットを選択した状態で地図を開くURLを返す。
func (s *server) spotURL(id string) string {
	return s.publicOrigin + "/?spotId=" + id
}

// spotMetaは、スポットを選択したページの情報を返す。
func (s *server) spotMeta(ctx context.Context, spotID string) (pageMeta, error) {
	id, err := uuid.Parse(spotID)
	if err != nil {
		return pageMeta{}, gorm.ErrRecordNotFound
	}
	var row models.Spot
	if err := s.db.WithContext(ctx).Take(&row, "id = ?", id.String()).Error; err != nil {
		return pageMeta{}, err
	}
	description := fmt.Sprintf("敷嶋てとらさんの動画に登場した「%s」(%s) の場所を地図で確認し、登場シーンをYouTubeの動画で見られます。", row.Name, row.Address)
	if row.IsClosed {
		description += "このスポットは閉業しています。"
	}
	return pageMeta{
		// 画面でスポットを選択したときのtitleと同じ
		Title:        row.Name + " | 非公式 敷嶋てとら聖地巡礼マップ",
		Description:  description,
		CanonicalURL: s.spotURL(row.ID),
		ImageURL:     s.publicOrigin + "/twitterCard.webp",
	}, nil
}

type sitemapURL struct {
	Loc     string `xml:"loc"`
	LastMod string `xml:"lastmod,omitempty"`
}

type sitemap struct {
	XMLName xml.Name     `xml:"http://www.sitemaps.org/schemas/sitemap/0.9 urlset"`
	URLs    []sitemapURL `xml:"url"`
}

// getSitemapは、検索エンジンがスポットのページを見つけられるよう、URLの一覧を返す。
func (s *server) getSitemap(c *gin.Context) {
	var rows []models.Spot
	if err := s.db.WithContext(c.Request.Context()).Select("id", "updated_at").Order("id").Find(&rows).Error; err != nil {
		internalError(c, err)
		return
	}
	result := sitemap{URLs: []sitemapURL{{Loc: s.publicOrigin + "/"}}}
	for _, row := range rows {
		result.URLs = append(result.URLs, sitemapURL{Loc: s.spotURL(row.ID), LastMod: row.UpdatedAt.UTC().Format(time.RFC3339)})
	}
	body, err := xml.Marshal(result)
	if err != nil {
		internalError(c, err)
		return
	}
	c.Data(http.StatusOK, "application/xml; charset=utf-8", append([]byte(xml.Header), body...))
}
