"use client";

import * as React from "react";
import L from "leaflet";
import { CircleMarker, MapContainer, Marker, TileLayer, useMap } from "react-leaflet";

type ActivityMapItem = {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
};

type ActivityMapProps = {
  activities: ActivityMapItem[];
  selectedActivityId?: string | null;
  onMarkerClick?: (activityId: string) => void;
  userCoords?: { lat: number; lng: number } | null;
};

const defaultCenter: [number, number] = [20.5937, 78.9629];

const markerIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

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

    map.fitBounds(bounds, {
      padding: [36, 36],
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
            color: "#2563eb",
            fillColor: "#60a5fa",
            fillOpacity: 0.2,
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
              color: "#0284c7",
              fillColor: "#7dd3fc",
              fillOpacity: 0.14,
              weight: 1.5,
            }}
          />
          <CircleMarker
            center={[userCoords.lat, userCoords.lng]}
            radius={6}
            pathOptions={{
              color: "#0369a1",
              fillColor: "#0ea5e9",
              fillOpacity: 0.85,
              weight: 1.5,
            }}
          />
        </>
      ) : null}

      {validActivities.map((activity) => (
        <Marker
          key={activity.id}
          position={[activity.latitude, activity.longitude]}
          icon={markerIcon}
          zIndexOffset={selectedActivityId === activity.id ? 500 : 0}
          eventHandlers={{
            click: () => {
              onMarkerClick?.(activity.id);
            },
          }}
          opacity={selectedActivityId && selectedActivityId !== activity.id ? 0.6 : 1}
        />
      ))}
    </MapContainer>
  );
}
