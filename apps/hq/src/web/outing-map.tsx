import type { OutingStop } from '@mingdom/trips';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * The day's places as numbered pins joined in order (#1002). Naver Map refuses to be shown inside
 * another page, so the base is OpenStreetMap (free, no key) and tapping leads to Naver from there.
 */
export default function OutingMap({
  stops,
  selected,
  onSelect,
}: {
  stops: readonly OutingStop[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const m = L.map(el, { zoomControl: false, scrollWheelZoom: false, zoomSnap: 0.25 });
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      // OSM asks to know which site loads its tiles; the app sends no referrer otherwise.
      referrerPolicy: 'strict-origin-when-cross-origin',
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    const path = stops.map((s): [number, number] => [s.lat, s.lng]);
    L.polyline(path, { className: 'outing-line', weight: 4, dashArray: '2 9' }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    const fit = () => {
      m.invalidateSize();
      if (m.getSize().y > 0) m.fitBounds(path, { padding: [56, 48], maxZoom: 16 });
    };
    m.setView(path[0]!, 14);
    fit();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      m.remove();
      layer.current = null;
    };
  }, [stops]);

  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    stops.forEach((s, i) => {
      const on = s.id === selected;
      const name = s.name.split(' (')[0]!;
      const marker = L.marker([s.lat, s.lng], {
        title: s.name,
        zIndexOffset: on ? 1000 : 0,
        icon: L.divIcon({
          className: 'outing-pin-wrap',
          html: `<span class="outing-pin outing-pin--${s.labelSide ?? 'right'}${on ? ' is-on' : ''}"><b>${i + 1}</b>${escape(name)}</span>`,
          iconSize: [0, 0],
        }),
      })
        .on('click', () => select.current(s.id))
        .addTo(g);
      const el = marker.getElement();
      el?.setAttribute('role', 'button');
      el?.setAttribute('aria-label', `지도에서 ${s.name}`);
    });
  }, [stops, selected]);

  return (
    <div ref={box} className="trip-pins__map outing-map" role="region" aria-label="코스 지도" />
  );
}
