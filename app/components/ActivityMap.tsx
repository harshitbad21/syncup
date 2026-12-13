"use client";

import * as React from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Marker, TileLayer, useMap } from "react-leaflet";

type ActivityMapItem = {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  /** Emoji shown inside the pin */
  emoji?: string;
  /** Pin fill colour (any CSS colour / var()) */
  color?: string;
};

type ActivityMapProps = {
  activities: ActivityMapItem[];
  selectedActivityId?: string | null;
  onMarkerClick?: (activityId: string) => void;
  userCoords?: { lat: number; lng: number } | null;
};

const defaultCenter: [number, number] = [20.5937, 78.9629];

// Pins are drawn with CSS (see .syncup-pin in globals.css) instead of loading
// three marker images from a CDN, so the map paints without extra requests.
const iconCache = new Map<string, L.DivIcon>();

function getPinIcon(emoji: string, color: string, selected: boolean): L.DivIcon {
  const key = `${emoji}|${color}|${selected ? 1 : 0}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  const icon = L.divIcon({
    className: `syncup-pin${selected ? " syncup-pin--selected" : ""}`,
    html: `<div class="syncup-pin__bubble" style="background:${color}"><span class="syncup-pin__emoji">${emoji}</span></div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 38],
  });
  iconCache.set(key, icon);
  return icon;
}

function hasValidCoords(activity: ActivityMapItem): boolean {
  return (
    Number.isFinite(activity.latitude) &&
    Number.isFinite(activity.longitude) &&
    Math.abs(activity.latitude) <= 90 &&
    Math.abs(activity.longitude) <= 180
  );
}

function MapViewport({
  activities,
  userCoords,
}: {
  activities: ActivityMapItem[];
  userCoords?: { lat: number; lng: number } | null;
}) {
  const map = useMap();

  React.useEffect(() => {
    if (activities.length === 0) {
      if (userCoords) {
        map.setView([userCoords.lat, userCoords.lng], 13, { animate: false });
        return;
      }
      map.setView(defaultCenter, 5, { animate: false });
      return;
    }

    if (activities.length === 1) {
      map.setView([activities[0].latitude, activities[0].longitude], 13, {
        animate: false,
      });
      return;
    }

    const bounds = L.latLngBounds(
      activities.map((activity) => [activity.latitude, activity.longitude] as [number, number])
    );

    // Extra top padding keeps pins clear of the floating search + filters.
    map.fitBounds(bounds, {
      paddingTopLeft: [40, 210],
      paddingBottomRight: [40, 60],
      animate: false,
    });
  }, [activities, map, userCoords]);

  return null;
}

export default function ActivityMap({
  activities,
  selectedActivityId,
  onMarkerClick,
  userCoords,
}: ActivityMapProps) {
  const validActivities = activities.filter(hasValidCoords);
  const selectedActivity =
    validActivities.find((activity) => activity.id === selectedActivityId) ?? null;

  const center: [number, number] =
    validActivities.length > 0
      ? [validActivities[0].latitude, validActivities[0].longitude]
      : defaultCenter;

  return (
    <MapContainer
      center={center}
      zoom={13}
      scrollWheelZoom
      zoomControl={false}
      style={{ width: "100%", height: "100%" }}
      className="z-0"
    >
      <MapViewport activities={validActivities} userCoords={userCoords} />

      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {selectedActivity ? (
        <CircleMarker
          center={[selectedActivity.latitude, selectedActivity.longitude]}
          radius={18}
          pathOptions={{
            color: "#e2573a",
            fillColor: "#e2573a",
            fillOpacity: 0.16,
            weight: 2,
          }}
        />
      ) : null}

      {userCoords ? (
        <>
          <CircleMarker
            center={[userCoords.lat, userCoords.lng]}
            radius={16}
            pathOptions={{
              color: "#4f7a5e",
              fillColor: "#4f7a5e",
              fillOpacity: 0.14,
              weight: 1.5,
            }}
          />
          <CircleMarker
            center={[userCoords.lat, userCoords.lng]}
            radius={6}
            pathOptions={{
              color: "#ffffff",
              fillColor: "#4f7a5e",
              fillOpacity: 1,
              weight: 2.5,
            }}
          />
        </>
      ) : null}

      {validActivities.map((activity) => (
        <Marker
          key={activity.id}
          position={[activity.latitude, activity.longitude]}
          icon={getPinIcon(
            activity.emoji ?? "✨",
            activity.color ?? "#e2573a",
            selectedActivityId === activity.id
          )}
          zIndexOffset={selectedActivityId === activity.id ? 500 : 0}
          eventHandlers={{
            click: () => {
              onMarkerClick?.(activity.id);
            },
          }}
          opacity={selectedActivityId && selectedActivityId !== activity.id ? 0.7 : 1}
        />
      ))}
    </MapContainer>
  );
}
