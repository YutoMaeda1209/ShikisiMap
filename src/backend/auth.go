package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/oauth2"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"github.com/YutoMaeda1209/ShikisiMap/src/backend/models"
)

const (
	sessionCookie   = "session"
	sessionLifetime = 30 * 24 * time.Hour

	// Googleの画面にいる間、stateとPKCEのverifierを保持する。
	loginCookie     = "login"
	loginCookiePath = "/api/auth/google"
	loginLifetime   = 10 * time.Minute

	userIDKey = "userID"
)

func (s *server) setCookie(c *gin.Context, name, value, path string, maxAge time.Duration) {
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(name, value, int(maxAge.Seconds()), path, "", s.secureCookies(), true)
}

// DBが漏れてもセッションを乗っ取られないよう、ハッシュだけを保存する。
func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func (s *server) login(c *gin.Context) {
	if s.oauth.ClientID == "" || s.oauth.ClientSecret == "" {
		s.loginFailed(c, errors.New("GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET are not set"))
		return
	}
	state, verifier := rand.Text(), oauth2.GenerateVerifier()
	s.setCookie(c, loginCookie, state+"."+verifier, loginCookiePath, loginLifetime)
	c.Redirect(http.StatusFound, s.oauth.AuthCodeURL(state, oauth2.S256ChallengeOption(verifier)))
}

func (s *server) loginFailed(c *gin.Context, err error) {
	log.Printf("login failed: %v", err)
	c.Redirect(http.StatusFound, s.publicOrigin+"/?login=failed")
}

func (s *server) loginCallback(c *gin.Context) {
	userID, err := s.completeLogin(c)
	s.setCookie(c, loginCookie, "", loginCookiePath, -time.Second)
	if err != nil {
		s.loginFailed(c, err)
		return
	}

	token := rand.Text()
	if err := s.db.WithContext(c.Request.Context()).Create(&models.Session{
		UserID:    userID,
		TokenHash: hashToken(token),
		ExpiresAt: time.Now().Add(sessionLifetime),
	}).Error; err != nil {
		s.loginFailed(c, err)
		return
	}
	s.setCookie(c, sessionCookie, token, "/api", sessionLifetime)
	c.Redirect(http.StatusFound, s.publicOrigin+"/")
}

// completeLoginは認可コードを交換し、ユーザーのIDを返す。
// ユーザーは初回ログイン時に作成する。
func (s *server) completeLogin(c *gin.Context) (string, error) {
	cookie, err := c.Cookie(loginCookie)
	if err != nil {
		return "", errors.New("no login cookie")
	}
	state, verifier, _ := strings.Cut(cookie, ".")
	if state == "" || subtle.ConstantTimeCompare([]byte(c.Query("state")), []byte(state)) != 1 {
		return "", errors.New("state mismatch")
	}
	if e := c.Query("error"); e != "" {
		return "", fmt.Errorf("google returned %q", e)
	}

	ctx := c.Request.Context()
	token, err := s.oauth.Exchange(ctx, c.Query("code"), oauth2.VerifierOption(verifier))
	if err != nil {
		return "", err
	}
	res, err := s.oauth.Client(ctx, token).Get(s.userInfoURL)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return "", fmt.Errorf("userinfo returned %s", res.Status)
	}
	var info struct {
		Sub           string `json:"sub"`
		Email         string `json:"email"`
		EmailVerified bool   `json:"email_verified"`
		Name          string `json:"name"`
	}
	if err := json.NewDecoder(res.Body).Decode(&info); err != nil {
		return "", err
	}
	if info.Sub == "" {
		return "", errors.New("userinfo has no sub")
	}

	// The display name is left alone afterwards, as the user may have edited it.
	// The email address decides who is the admin.
	if !info.EmailVerified {
		return "", errors.New("the email address is not verified")
	}

	user := models.User{GoogleSub: info.Sub, Email: info.Email, DisplayName: initialDisplayName(info.Name)}
	err = s.db.WithContext(ctx).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "google_sub"}},
		DoUpdates: clause.AssignmentColumns([]string{"email"}),
	}).Create(&user).Error
	return user.ID, err
}

// initialDisplayNameは、Googleアカウントの名前をupdateMeの文字数制限に収める。
func initialDisplayName(name string) string {
	name = strings.TrimSpace(name)
	if runes := []rune(name); len(runes) > maxDisplayNameLength {
		name = strings.TrimSpace(string(runes[:maxDisplayNameLength]))
	}
	if name == "" {
		return "ユーザー"
	}
	return name
}

func (s *server) requireUser(c *gin.Context) {
	token, err := c.Cookie(sessionCookie)
	if err != nil {
		abort(c, http.StatusUnauthorized, "login required")
		return
	}
	var session models.Session
	err = s.db.WithContext(c.Request.Context()).
		Where("token_hash = ? AND expires_at > ?", hashToken(token), time.Now()).
		Take(&session).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		abort(c, http.StatusUnauthorized, "login required")
		return
	}
	if err != nil {
		internalError(c, err)
		return
	}
	c.Set(userIDKey, session.UserID)
}

// 有効なセッションがなければすでにログアウトした状態なので、logoutはその場合も成功を返す。
func (s *server) logout(c *gin.Context) {
	token, _ := c.Cookie(sessionCookie)
	if err := s.db.WithContext(c.Request.Context()).
		Where("token_hash = ?", hashToken(token)).Delete(&models.Session{}).Error; err != nil {
		internalError(c, err)
		return
	}
	s.setCookie(c, sessionCookie, "", "/api", -time.Second)
	c.Status(http.StatusNoContent)
}
