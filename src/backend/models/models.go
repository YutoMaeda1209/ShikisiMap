// Package models maps the tables, which the migrations create, to GORM.
package models

import "time"

type Spot struct {
	ID          string `gorm:"default:gen_random_uuid()"`
	Name        string
	Address     string
	Location    Point
	IsClosed    bool
	CreatedAt   time.Time
	UpdatedAt   time.Time
	Appearances []Appearance
}

// Appearance is a scene of a video that shows a spot.
type Appearance struct {
	ID        string `gorm:"default:gen_random_uuid()"`
	SpotID    string
	YouTubeID string `gorm:"column:youtube_id"`
	// Seconds from the start of the video.
	Timestamp int
	CreatedAt time.Time
}

type User struct {
	ID            string `gorm:"default:gen_random_uuid()"`
	GoogleSub     string
	Email         string
	DisplayName   string
	ProfilePublic bool
	CreatedAt     time.Time
	UpdatedAt     time.Time
	Visits        []Visit
}

type Visit struct {
	ID        string `gorm:"default:gen_random_uuid()"`
	UserID    string
	SpotID    string
	VisitedAt time.Time `gorm:"default:now()"`
	CreatedAt time.Time
	UpdatedAt time.Time
}

type Session struct {
	ID         string `gorm:"default:gen_random_uuid()"`
	UserID     string
	TokenHash  string
	CreatedAt  time.Time
	LastUsedAt time.Time `gorm:"default:now()"`
	ExpiresAt  time.Time
}
