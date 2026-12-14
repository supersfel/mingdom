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
    // A pale base map (국토지리원 淡色地図, free, no key) so the Korean labels on top are what you read
    // (사용자 2026-12-14: "한글로 찍어 주고 설명이 있어야 지도만 봐도 분석").
    L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html">地理院タイル</a>',
    }).addTo(m);
    // Far out, only my ♥ places and hotels keep their names; the rest show as icons until zoomed in.
    const far = () => box.current?.classList.toggle('is-far', m.getZoom() < 15);
    m.on('zoomend', far);
    m.setView([35.17, 136.9], 10);
    far();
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
        // A labelled chip pointing at the spot, like travel apps: icon + Korean name (+ ♥).
        icon: L.divIcon({
          className: 'mpin-wrap',
          html: `<span class="mpin mpin--${p.category}${p.picked && p.category !== 'stay' ? ' is-picked' : ''}${p.strong ? ' is-strong' : ''}${on ? ' is-on' : ''}"><b aria-hidden="true">${PIN_ICON[p.category]}</b><span class="mpin__t">${escape(p.label)}</span>${p.picked && p.category !== 'stay' ? '<i aria-hidden="true">♥</i>' : ''}</span>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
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
