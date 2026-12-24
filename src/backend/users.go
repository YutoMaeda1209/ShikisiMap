package main

import (
	"context"
	"errors"
	"net/http"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/models"
)

const maxDisplayNameLength = 50

type me struct {
	ID             string   `json:"id"`
	DisplayName    string   `json:"displayName"`
	ProfilePublic  bool     `json:"profilePublic"`
	IsAdmin        bool     `json:"isAdmin"`
	VisitedSpotIDs []string `json:"visitedSpotIds"`
}

func (s *server) findUser(ctx context.Context, id string) (me, error) {
	var user models.User
	if err := s.db.WithContext(ctx).Preload("Visits").Take(&user, "id = ?", id).Error; err != nil {
		return me{}, err
	}
	// A spot can have been visited more than once.
	spotIDs := []string{}
	for _, visit := range user.Visits {
		if !slices.Contains(spotIDs, visit.SpotID) {
			spotIDs = append(spotIDs, visit.SpotID)
		}
	}
	return me{
		ID:             user.ID,
		DisplayName:    user.DisplayName,
		ProfilePublic:  user.ProfilePublic,
		IsAdmin:        s.isAdmin(user.Email),
		VisitedSpotIDs: spotIDs,
	}, nil
}

func (s *server) getMe(c *gin.Context) {
	u, err := s.findUser(c.Request.Context(), c.GetString(userIDKey))
	if err != nil {
		internalError(c, err)
		return
	}
	c.JSON(http.StatusOK, u)
}

func (s *server) updateMe(c *gin.Context) {
	var req struct {
		DisplayName   string `json:"displayName"`
		ProfilePublic bool   `json:"profilePublic"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		abort(c, http.StatusBadRequest, "malformed JSON")
		return
	}
	req.DisplayName = strings.TrimSpace(req.DisplayName)
	if n := utf8.RuneCountInString(req.DisplayName); n == 0 || n > maxDisplayNameLength {
		abort(c, http.StatusUnprocessableEntity, "displayName must have 1 to 50 characters")
		return
	}
	if err := s.db.WithContext(c.Request.Context()).
		Model(&models.User{ID: c.GetString(userIDKey)}).
		// Selected explicitly, as GORM skips false otherwise.
		Select("DisplayName", "ProfilePublic").
		Updates(models.User{DisplayName: req.DisplayName, ProfilePublic: req.ProfilePublic}).Error; err != nil {
		internalError(c, err)
		return
	}
	s.getMe(c)
}

func (s *server) addVisit(c *gin.Context) {
	spotID, ok := uuidParam(c, "spotId")
	if !ok {
		return
	}
	visit := models.Visit{UserID: c.GetString(userIDKey), SpotID: spotID}
	err := s.db.WithContext(c.Request.Context()).Where(&visit).FirstOrCreate(&visit).Error
	if errors.Is(err, gorm.ErrForeignKeyViolated) {
		abort(c, http.StatusNotFound, "not found")
		return
	}
	if err != nil {
		internalError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (s *server) removeVisit(c *gin.Context) {
	spotID, ok := uuidParam(c, "spotId")
	if !ok {
		return
	}
	if err := s.db.WithContext(c.Request.Context()).
		Where("user_id = ? AND spot_id = ?", c.GetString(userIDKey), spotID).
		Delete(&models.Visit{}).Error; err != nil {
		internalError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// getProfile returns what a user shares. A private profile looks the same as
// one that does not exist.
func (s *server) getProfile(c *gin.Context) {
	id, ok := uuidParam(c, "id")
	if !ok {
		return
	}
	u, err := s.findUser(c.Request.Context(), id)
	if errors.Is(err, gorm.ErrRecordNotFound) || (err == nil && !u.ProfilePublic) {
		abort(c, http.StatusNotFound, "not found")
		return
	}
	if err != nil {
		internalError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"displayName": u.DisplayName, "visitedSpotIds": u.VisitedSpotIDs})
}
