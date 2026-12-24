package main

import (
	"errors"
	"math"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/models"
)

const maxSpotTextLength = 200

var youTubeIDPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{11}$`)

func (s *server) isAdmin(email string) bool {
	return s.adminEmail != "" && strings.EqualFold(email, s.adminEmail)
}

// requireAdmin comes after requireUser.
func (s *server) requireAdmin(c *gin.Context) {
	var user models.User
	if err := s.db.WithContext(c.Request.Context()).Take(&user, "id = ?", c.GetString(userIDKey)).Error; err != nil {
		internalError(c, err)
		return
	}
	if !s.isAdmin(user.Email) {
		abort(c, http.StatusForbidden, "admin only")
	}
}

// bindSpot reads the spot in the request body. It answers the request itself
// when the spot is not valid.
func bindSpot(c *gin.Context) (models.Spot, bool) {
	var req spot
	if err := c.ShouldBindJSON(&req); err != nil {
		abort(c, http.StatusBadRequest, "malformed JSON")
		return models.Spot{}, false
	}
	result := models.Spot{
		Name:     strings.TrimSpace(req.Name),
		Address:  strings.TrimSpace(req.Address),
		Location: models.Point{Lng: req.Lng, Lat: req.Lat},
		IsClosed: req.IsClosed,
	}
	for _, text := range []string{result.Name, result.Address} {
		if n := utf8.RuneCountInString(text); n == 0 || n > maxSpotTextLength {
			abort(c, http.StatusUnprocessableEntity, "name and address must have 1 to 200 characters")
			return models.Spot{}, false
		}
	}
	if req.Lat < -90 || req.Lat > 90 || req.Lng < -180 || req.Lng > 180 {
		abort(c, http.StatusUnprocessableEntity, "lat or lng is out of range")
		return models.Spot{}, false
	}
	if len(req.Appearances) == 0 {
		abort(c, http.StatusUnprocessableEntity, "at least one appearance is required")
		return models.Spot{}, false
	}
	now := time.Now()
	for i, a := range req.Appearances {
		if !youTubeIDPattern.MatchString(a.YouTubeID) || a.Timestamp < 0 || a.Timestamp > math.MaxInt32 {
			abort(c, http.StatusUnprocessableEntity, "an appearance is not valid")
			return models.Spot{}, false
		}
		result.Appearances = append(result.Appearances, models.Appearance{
			YouTubeID: a.YouTubeID,
			Timestamp: a.Timestamp,
			// They are listed by creation time, so this keeps their order.
			CreatedAt: now.Add(time.Duration(i) * time.Millisecond),
		})
	}
	return result, true
}

func saveSpotError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		abort(c, http.StatusNotFound, "not found")
	case errors.Is(err, gorm.ErrDuplicatedKey):
		abort(c, http.StatusUnprocessableEntity, "an appearance is given twice")
	default:
		internalError(c, err)
	}
}

func (s *server) createSpot(c *gin.Context) {
	row, ok := bindSpot(c)
	if !ok {
		return
	}
	// The appearances are created with the spot.
	if err := s.db.WithContext(c.Request.Context()).Create(&row).Error; err != nil {
		saveSpotError(c, err)
		return
	}
	c.JSON(http.StatusCreated, newSpot(row))
}

func (s *server) updateSpot(c *gin.Context) {
	id, ok := uuidParam(c, "id")
	if !ok {
		return
	}
	row, ok := bindSpot(c)
	if !ok {
		return
	}
	row.ID = id
	for i := range row.Appearances {
		row.Appearances[i].SpotID = id
	}
	err := s.db.WithContext(c.Request.Context()).Transaction(func(tx *gorm.DB) error {
		// Selected explicitly, as GORM skips false and 0 otherwise.
		result := tx.Model(&models.Spot{ID: id}).Select("Name", "Address", "Location", "IsClosed").Updates(row)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}
		if err := tx.Where("spot_id = ?", id).Delete(&models.Appearance{}).Error; err != nil {
			return err
		}
		return tx.Create(&row.Appearances).Error
	})
	if err != nil {
		saveSpotError(c, err)
		return
	}
	c.JSON(http.StatusOK, newSpot(row))
}

// deleteSpot refuses to delete a spot that users visited, as that would delete
// their records.
func (s *server) deleteSpot(c *gin.Context) {
	id, ok := uuidParam(c, "id")
	if !ok {
		return
	}
	result := s.db.WithContext(c.Request.Context()).Delete(&models.Spot{ID: id})
	if errors.Is(result.Error, gorm.ErrForeignKeyViolated) {
		abort(c, http.StatusConflict, "the spot has visits")
		return
	}
	if result.Error != nil {
		internalError(c, result.Error)
		return
	}
	if result.RowsAffected == 0 {
		abort(c, http.StatusNotFound, "not found")
		return
	}
	c.Status(http.StatusNoContent)
}
