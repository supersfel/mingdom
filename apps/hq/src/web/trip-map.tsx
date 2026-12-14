import { mapPins, type Place, type PlaceCategory, type Stay } from '@mingdom/trips';

const NO_STAYS: readonly Stay[] = [];
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef } from 'react';

/**
 * Candidate places as pins on one map (#163). Loaded lazily (Leaflet is ~40 kB gzip) only
 * when the 지도 view opens. Tiles: keyless OpenStreetMap, with the attribution its policy asks for.
 */

export const PIN_ICON: Record<PlaceCategory | 'stay', string> = {
  stay: '🏨',
  sight: '🏯',
  indoor: '🏛️',
  food: '🍜',
  cafe: '☕',
  shop: '🛍️',
  view: '🌃',
  onsen: '♨️',
  activity: '🧗',
};

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default function TripMap({
  places,
  picks,
  selected,
  onSelect,
  stays = NO_STAYS,
  chosenStay = null,
  label = '후보 장소 지도',
}: {
  places: Place[];
  picks: string[];
  selected: string | null;
  onSelect: (id: string) => void;
  /** Hotels as 🏨 pins (숙소 탭). */
  stays?: readonly Stay[];
  chosenStay?: string | null;
  label?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const { pins, bounds } = useMemo(
    () => mapPins(places, picks, stays, chosenStay),
    [places, picks, stays, chosenStay],
  );
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    if (!box.current) return;
    const m = L.map(box.current, { zoomControl: false, attributionControl: true, zoomSnap: 0.25 });
    // Once the user pans or zooms by hand, stop re-fitting on resize.
    const touched = () => (fitted.current = 'user');
    m.on('dragstart', touched);
    box.current.addEventListener('wheel', touched, { passive: true });
    box.current.addEventListener('touchstart', touched, { passive: true });
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      // The app sends no referrer by default; OSM's tile policy asks for one (origin only).
      referrerPolicy: 'strict-origin-when-cross-origin',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    m.setView([35.17, 136.9], 10);
    map.current = m;
    layer.current = L.layerGroup().addTo(m);
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const p of pins) {
      const on = p.id === selected;
      const marker = L.marker([p.lat, p.lng], {
        title: p.name,
        alt: p.name,
        keyboard: true,
        zIndexOffset: on ? 1000 : p.picked ? 500 : 0,
        icon: L.divIcon({
          className: '',
          html: `<span class="pin pin--${p.category}${p.picked ? ' is-picked' : ''}${on ? ' is-on' : ''}">${PIN_ICON[p.category]}${p.picked ? '<i>♥</i>' : ''}</span>`,
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        }),
      })
        .bindTooltip(escape(p.label ?? p.name), {
          direction: 'top',
          offset: [0, -16],
          // Hotels keep their name on so they can be told apart next to my ♥ places.
          permanent: !!p.label,
          className: p.label ? 'pin-label' : '',
        })
        .on('click', () => select.current(p.id))
        .addTo(g);
      // Enter or Space on a focused pin picks it too (Leaflet only handles Enter, and not everywhere).
      const el = marker.getElement();
      el?.setAttribute('role', 'button');
      el?.setAttribute('aria-label', p.name);
      el?.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        select.current(p.id);
      });
    }
  }, [pins, selected]);

  // Fit every pin when the set of places changes (not on a pick or a selection, so the map stays put),
  // and again once the box gets its real size (the lazy CSS or the layout can arrive after mount).
  const fitKey = bounds?.flat().join(',') ?? '';
  const latest = useRef(bounds);
  latest.current = bounds;
  const fitted = useRef('');
  const prevKey = useRef('');
  useEffect(() => {
    const m = map.current;
    const el = box.current;
    if (!m || !el) return;
    const fit = () => {
      m.invalidateSize();
      const b = latest.current;
      // A map with no size yet (hidden, or before layout) cannot fit; it waits for the next resize.
      if (!b || m.getSize().y === 0 || fitted.current === 'user') return;
      m.fitBounds(b, { padding: [28, 28], maxZoom: 14 });
    };
    if (fitted.current !== 'user' || prevKey.current !== fitKey) fitted.current = '';
    prevKey.current = fitKey;
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitKey]);

  return <div ref={box} className="trip-pins__map" role="region" aria-label={label} />;
}
