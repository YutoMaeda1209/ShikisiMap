package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"hash/fnv"
	"html/template"
	"io"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/models"
)

// index.htmlのうち、共有された訪問記録では差し替える範囲の目印
const (
	shareMetaStart = "<!-- share-meta -->"
	shareMetaEnd   = "<!-- /share-meta -->"
)

var shareMeta = template.Must(template.New("").Parse(`
  <meta name="twitter:card" content="summary_large_image" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="ShikisiMap" />
  <meta property="og:title" content="{{.Title}}" />
  <meta property="og:description" content="{{.Description}}" />
  <meta property="og:image" content="{{.ImageURL}}" />
  <meta property="og:image:width" content="{{.ImageWidth}}" />
  <meta property="og:image:height" content="{{.ImageHeight}}" />
  `))

var frontendClient = &http.Client{Timeout: 5 * time.Second}

// findShareCardは、公開されている訪問記録を集計する。非公開の場合はgorm.ErrRecordNotFoundを返す。
func (s *server) findShareCard(ctx context.Context, userID string) (shareCard, error) {
	db := s.db.WithContext(ctx)
	var user models.User
	if err := db.Take(&user, "id = ? AND profile_public", userID).Error; err != nil {
		return shareCard{}, err
	}
	card := shareCard{displayName: user.DisplayName}
	// 画面の達成率と同じく、閉業したスポットは件数に含めない。
	if err := db.Model(&models.Spot{}).Where("NOT is_closed").Count(&card.spotCount).Error; err != nil {
		return shareCard{}, err
	}
	err := db.Model(&models.Spot{}).
		Where("NOT is_closed AND id IN (?)", db.Model(&models.Visit{}).Select("spot_id").Where("user_id = ?", userID)).
		Count(&card.visitedCount).Error
	return card, err
}

// getSharePageは、SNSのクローラーが読み取れるよう、共有された訪問記録の情報をindex.htmlに埋め込む。
func (s *server) getSharePage(c *gin.Context) {
	page, err := s.fetchIndex(c.Request.Context())
	if err != nil {
		internalError(c, err)
		return
	}
	if shared, err := s.embedShareMeta(c.Request.Context(), page, c.Query("user")); err == nil {
		page = shared
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		// 埋め込めなくても画面は表示できるので、元のページを返す。
		log.Printf("embed share meta: %v", err)
	}
	// 非公開にした後に、以前の内容が表示されないようにする。
	c.Header("Cache-Control", "no-cache")
	c.Data(http.StatusOK, "text/html; charset=utf-8", page)
}

func (s *server) embedShareMeta(ctx context.Context, page []byte, userID string) ([]byte, error) {
	id, err := uuid.Parse(userID)
	if err != nil {
		return nil, gorm.ErrRecordNotFound
	}
	card, err := s.findShareCard(ctx, id.String())
	if err != nil {
		return nil, err
	}
	// SNSは画像をURLごとに保存するので、内容が変わったらURLも変える。
	version := fnv.New32a()
	fmt.Fprint(version, card)
	var meta bytes.Buffer
	if err := shareMeta.Execute(&meta, map[string]any{
		"Title":       card.displayName + "さんの巡礼記録 | ShikisiMap",
		"Description": fmt.Sprintf("%dか所中%dか所を訪問しました (達成率%d%%)。", card.spotCount, card.visitedCount, card.percent()),
		"ImageURL":    fmt.Sprintf("%s/api/users/%s/card?v=%x", s.publicOrigin, id, version.Sum32()),
		"ImageWidth":  cardWidth,
		"ImageHeight": cardHeight,
	}); err != nil {
		return nil, err
	}
	before, rest, hasStart := bytes.Cut(page, []byte(shareMetaStart))
	_, after, hasEnd := bytes.Cut(rest, []byte(shareMetaEnd))
	if !hasStart || !hasEnd {
		return nil, errors.New("index.html has no share-meta block")
	}
	return bytes.Join([][]byte{before, meta.Bytes(), after}, nil), nil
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

func (s *server) getShareCard(c *gin.Context) {
	id, ok := uuidParam(c, "id")
	if !ok {
		return
	}
	card, err := s.findShareCard(c.Request.Context(), id)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		abort(c, http.StatusNotFound, "not found")
		return
	}
	if err != nil {
		internalError(c, err)
		return
	}
	image, err := s.cardImages.get(card)
	if err != nil {
		internalError(c, err)
		return
	}
	c.Header("Cache-Control", "no-cache")
	c.Header("Content-Type", "image/png")
	c.Header("ETag", fmt.Sprintf(`"%x"`, sha256.Sum256(image)))
	http.ServeContent(c.Writer, c.Request, "", time.Time{}, bytes.NewReader(image))
}

const maxCardImages = 100

// cardImagesは、描画した画像を保持する。
// ログインせずに画像を要求できるので、CPUを使い切られないよう、描画は同時に1つだけ行う。
type cardImages struct {
	mu     sync.Mutex
	images map[shareCard][]byte
}

func (ci *cardImages) get(card shareCard) ([]byte, error) {
	ci.mu.Lock()
	defer ci.mu.Unlock()
	if image, ok := ci.images[card]; ok {
		return image, nil
	}
	var image bytes.Buffer
	if err := card.encodePNG(&image); err != nil {
		return nil, err
	}
	if ci.images == nil || len(ci.images) >= maxCardImages {
		ci.images = map[shareCard][]byte{}
	}
	ci.images[card] = image.Bytes()
	return image.Bytes(), nil
}
