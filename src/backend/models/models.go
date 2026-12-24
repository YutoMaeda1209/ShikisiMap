// Package modelsは、マイグレーションで作成したテーブルに対応するGORMのモデルを定義する。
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

// Appearanceは、動画内でスポットが登場する場面を表す。
type Appearance struct {
	ID        string `gorm:"default:gen_random_uuid()"`
	SpotID    string
	YouTubeID string `gorm:"column:youtube_id"`
	// 動画の先頭からの秒数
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
