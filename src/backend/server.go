package main

import (
	"log"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/endpoints"
	"gorm.io/gorm"
)

type server struct {
	db             *gorm.DB
	publicOrigin   string
	frontendURL    string
	adminGoogleSub string
	oauth          *oauth2.Config
	userInfoURL    string
	cardImages     cardImages
}

func newServer(db *gorm.DB, publicOrigin, frontendURL, adminGoogleSub, clientID, clientSecret string) *server {
	return &server{
		db:             db,
		publicOrigin:   publicOrigin,
		frontendURL:    frontendURL,
		adminGoogleSub: adminGoogleSub,
		oauth: &oauth2.Config{
			ClientID:     clientID,
			ClientSecret: clientSecret,
			Endpoint:     endpoints.Google,
			RedirectURL:  publicOrigin + "/api/auth/google/callback",
			Scopes:       []string{"openid", "profile"},
		},
		userInfoURL: "https://openidconnect.googleapis.com/v1/userinfo",
	}
}

func (s *server) secureCookies() bool {
	return strings.HasPrefix(s.publicOrigin, "https://")
}

func (s *server) handler() http.Handler {
	r := gin.New()
	// Googleから戻るURLには認可コードが含まれるので、クエリ文字列はログに残さない。
	r.Use(gin.LoggerWithConfig(gin.LoggerConfig{SkipQueryString: true}), gin.Recovery())
	r.GET("/", s.getPage)
	r.GET("/sitemap.xml", s.getSitemap)
	api := r.Group("/api")
	api.GET("/healthz", s.health)
	api.GET("/spots", s.listSpots)
	api.GET("/users/:id", s.getProfile)
	api.GET("/users/:id/card", s.getShareCard)
	api.GET("/auth/google/login", s.login)
	api.GET("/auth/google/callback", s.loginCallback)
	api.DELETE("/session", s.logout)

	private := api.Group("", s.requireUser)
	private.GET("/me", s.getMe)
	private.PATCH("/me", s.updateMe)
	private.PUT("/me/visits/:spotId", s.addVisit)
	private.DELETE("/me/visits/:spotId", s.removeVisit)

	admin := private.Group("/admin", s.requireAdmin)
	admin.POST("/spots", s.createSpot)
	admin.PUT("/spots/:id", s.updateSpot)
	admin.DELETE("/spots/:id", s.deleteSpot)

	return http.NewCrossOriginProtection().Handler(r)
}

func (s *server) health(c *gin.Context) {
	if err := s.db.WithContext(c.Request.Context()).Exec("SELECT 1").Error; err != nil {
		abort(c, http.StatusServiceUnavailable, "db unavailable")
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": "ok"})
}

func abort(c *gin.Context, status int, message string) {
	c.AbortWithStatusJSON(status, gin.H{"error": message})
}

func internalError(c *gin.Context, err error) {
	log.Printf("%s %s: %v", c.Request.Method, c.FullPath(), err)
	abort(c, http.StatusInternalServerError, "internal error")
}

// uuidParamはパスからUUIDを読み取る。
// 形式が不正なIDのデータは存在しないので、その場合は404を応答する。
func uuidParam(c *gin.Context, name string) (id string, ok bool) {
	parsed, err := uuid.Parse(c.Param(name))
	if err != nil {
		abort(c, http.StatusNotFound, "not found")
		return "", false
	}
	return parsed.String(), true
}
