package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"hash/fnv"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/models"
)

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

// shareMetaは、共有された訪問記録のページの情報を返す。
func (s *server) shareMeta(ctx context.Context, userID string) (pageMeta, error) {
	id, err := uuid.Parse(userID)
	if err != nil {
		return pageMeta{}, gorm.ErrRecordNotFound
	}
	card, err := s.findShareCard(ctx, id.String())
	if err != nil {
		return pageMeta{}, err
	}
	// SNSは画像をURLごとに保存するので、内容が変わったらURLも変える。
	version := fnv.New32a()
	fmt.Fprint(version, card)
	return pageMeta{
		Title:       card.displayName + "さんの巡礼記録 | ShikisiMap",
		Description: fmt.Sprintf("%dか所中%dか所を訪問しました (達成率%d%%)。", card.spotCount, card.visitedCount, card.percent()),
		ImageURL:    fmt.Sprintf("%s/api/users/%s/card?v=%x", s.publicOrigin, id, version.Sum32()),
		ImageWidth:  cardWidth,
		ImageHeight: cardHeight,
	}, nil
}

func (s *server) getShareCard(c *gin.Context) {
	c.Header("X-Robots-Tag", "noindex")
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
