'use client'

import { useRef, useState } from 'react'
import Map, { Source, Layer, Popup, MapRef, MapMouseEvent, MapGeoJSONFeature } from 'react-map-gl/mapbox'
import 'mapbox-gl/dist/mapbox-gl.css'
import { useGeoSearch } from 'react-instantsearch'
import type { LayerProps } from 'react-map-gl/mapbox'
import EventCard from './EventCard'

interface PopupInfo {
  lat: number
  lng: number
  properties: {
    objectID: string
    name: string
    eventType: string
    city: string
    state: string
    startDate: string
  }
}

interface GeoSearchItem {
  objectID: string
  name?: string
  eventType?: string
  city?: string
  state?: string
  startDate?: string
  _geoloc: { lat: number; lng: number }
}

const clusterCircleLayer: LayerProps = {
  id: 'cluster-circle',
  type: 'circle',
  source: 'events',
  filter: ['has', 'point_count'],
  paint: {
    'circle-color': '#2563eb',
    'circle-radius': [
      'step',
      ['get', 'point_count'],
      20,
      100,
      30,
      750,
      40,
    ],
    'circle-opacity': 0.85,
  },
}

const clusterCountLayer: LayerProps = {
  id: 'cluster-count',
  type: 'symbol',
  source: 'events',
  filter: ['has', 'point_count'],
  layout: {
    'text-field': '{point_count_abbreviated}',
    'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
    'text-size': 12,
  },
  paint: {
    'text-color': '#ffffff',
  },
}

const unclusteredPointLayer: LayerProps = {
  id: 'unclustered-point',
  type: 'circle',
  source: 'events',
  filter: ['!', ['has', 'point_count']],
  paint: {
    'circle-color': '#7c3aed',
    'circle-radius': 8,
    'circle-stroke-width': 2,
    'circle-stroke-color': '#ffffff',
  },
}

function refineToBounds(
  map: mapboxgl.Map,
  refine: (bounds: { northEast: { lat: number; lng: number }; southWest: { lat: number; lng: number } }) => void,
) {
  const bounds = map.getBounds()
  if (!bounds) return
  refine({
    northEast: { lat: bounds.getNorth(), lng: bounds.getEast() },
    southWest: { lat: bounds.getSouth(), lng: bounds.getWest() },
  })
}

export default function EventMap() {
  const mapRef = useRef<MapRef>(null)
  const [popupInfo, setPopupInfo] = useState<PopupInfo | null>(null)
  const { items, refine } = useGeoSearch() as {
    items: GeoSearchItem[]
    refine: (bounds: { northEast: { lat: number; lng: number }; southWest: { lat: number; lng: number } }) => void
  }

  const geojson: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: items.map((item) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [item._geoloc.lng, item._geoloc.lat],
      },
      properties: {
        objectID: item.objectID,
        name: item.name ?? '',
        eventType: item.eventType ?? '',
        city: item.city ?? '',
        state: item.state ?? '',
        startDate: item.startDate ?? '',
      },
    })),
  }

  function handleLoad(evt: { target: mapboxgl.Map }) {
    refineToBounds(evt.target, refine)
  }

  function handleMoveEnd(evt: { target: mapboxgl.Map }) {
    refineToBounds(evt.target, refine)
  }

  function handleClick(evt: MapMouseEvent) {
    const map = mapRef.current?.getMap()
    if (!map) return

    const features = evt.features as MapGeoJSONFeature[] | undefined
    if (!features || features.length === 0) return

    const feature = features[0]

    if (feature.layer?.id === 'cluster-circle') {
      const clusterId = feature.properties?.cluster_id as number
      const source = map.getSource('events') as mapboxgl.GeoJSONSource
      source.getClusterExpansionZoom(clusterId, (err, zoom) => {
        if (err || zoom === null || zoom === undefined) return
        const coords = (feature.geometry as GeoJSON.Point).coordinates as [number, number]
        map.flyTo({ center: coords, zoom })
      })
    } else if (feature.layer?.id === 'unclustered-point') {
      const coords = (feature.geometry as GeoJSON.Point).coordinates as [number, number]
      const props = feature.properties as PopupInfo['properties']
      setPopupInfo({
        lng: coords[0],
        lat: coords[1],
        properties: props,
      })
    }
  }

  return (
    <Map
      ref={mapRef}
      mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
      initialViewState={{ longitude: -98.5, latitude: 39.5, zoom: 4 }}
      style={{ width: '100%', height: '100%' }}
      mapStyle="mapbox://styles/mapbox/standard"
      interactiveLayerIds={['cluster-circle', 'unclustered-point']}
      onLoad={handleLoad}
      onMoveEnd={handleMoveEnd}
      onClick={handleClick}
    >
      <Source
        id="events"
        type="geojson"
        data={geojson}
        cluster={true}
        clusterMaxZoom={14}
        clusterRadius={50}
      >
        <Layer {...clusterCircleLayer} />
        <Layer {...clusterCountLayer} />
        <Layer {...unclusteredPointLayer} />
      </Source>

      {popupInfo && (
        <Popup
          longitude={popupInfo.lng}
          latitude={popupInfo.lat}
          anchor="bottom"
          onClose={() => setPopupInfo(null)}
          closeOnClick={false}
        >
          <EventCard
            name={popupInfo.properties.name}
            eventType={popupInfo.properties.eventType}
            city={popupInfo.properties.city}
            state={popupInfo.properties.state}
            startDate={popupInfo.properties.startDate}
          />
        </Popup>
      )}
    </Map>
  )
}
