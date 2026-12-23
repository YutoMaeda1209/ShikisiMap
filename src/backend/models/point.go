package models

import (
	"bytes"
	"context"
	"encoding/binary"
	"encoding/hex"
	"fmt"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Point is a PostGIS geography(Point, 4326), which GORM has no type for.
type Point struct {
	Lng, Lat float64
}

func (Point) GormDataType() string {
	return "geography(Point, 4326)"
}

func (p Point) GormValue(context.Context, *gorm.DB) clause.Expr {
	return gorm.Expr("ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography", p.Lng, p.Lat)
}

// Scan reads the hex-encoded EWKB that PostGIS returns.
func (p *Point) Scan(value any) error {
	s, ok := value.(string)
	if !ok {
		return fmt.Errorf("cannot scan %T into a Point", value)
	}
	data, err := hex.DecodeString(s)
	if err != nil {
		return err
	}
	if len(data) == 0 {
		return fmt.Errorf("empty EWKB")
	}
	var order binary.ByteOrder = binary.BigEndian
	if data[0] == 1 {
		order = binary.LittleEndian
	}
	const pointWithSRID = 0x20000001
	var ewkb struct {
		Type, SRID uint32
		Point      Point
	}
	if err := binary.Read(bytes.NewReader(data[1:]), order, &ewkb); err != nil {
		return err
	}
	if ewkb.Type != pointWithSRID {
		return fmt.Errorf("unexpected geometry type %#x", ewkb.Type)
	}
	*p = ewkb.Point
	return nil
}
