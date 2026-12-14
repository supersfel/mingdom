import { toKml, type Place, type Stay } from '@mingdom/trips';
import { Disclosure } from './trips-detail.tsx';

/**
 * Google Maps can't take a list of pins from a link, so: a KML file for Google My Maps.
 * Imported once, it shows in the Google Maps app (저장됨 → 지도) with every pin (사용자 2026-12-14).
 */
export function GoogleMapExport({
  places,
  picks,
  stays,
}: {
  places: readonly Place[];
  picks: readonly string[];
  stays: readonly Stay[];
}) {
  const download = () => {
    const pins = [
      ...stays.flatMap((s) =>
        s.coord
          ? [
              {
                name: `🏨 ${s.name}`,
                ...s.coord,
                folder: '숙소 후보',
                note: `${s.near} · ${s.price}`,
              },
            ]
          : [],
      ),
      ...places.flatMap((p) =>
        p.coord
          ? [
              {
                name: p.name,
                ...p.coord,
                folder: picks.includes(p.id) ? '♥ 고른 곳' : '다른 후보',
              },
            ]
          : [],
      ),
    ];
    const url = URL.createObjectURL(
      new Blob([toKml('나고야 여행', pins)], { type: 'application/vnd.google-earth.kml+xml' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nagoya-trip.kml';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <Disclosure label="구글 지도에서 숙소·후보 한 번에 보기">
      <ol className="stays__steps">
        <li>
          <button type="button" className="tool-chip" onClick={download}>
            지도 파일 받기
          </button>{' '}
          (숙소 후보 · ♥ 고른 곳 · 다른 후보가 층으로 나뉘어 있어요)
        </li>
        <li>
          <a href="https://www.google.com/maps/d/" target="_blank" rel="noreferrer noopener">
            구글 내 지도 ›
          </a>
          에서 새 지도 만들기 → 가져오기 → 받은 파일을 골라요. 폰에서는 브라우저의 “데스크톱
          사이트”로 열어야 가져오기가 보여요.
        </li>
        <li>그다음부터는 구글맵 앱 → 저장됨 → 지도에서 열려요.</li>
      </ol>
    </Disclosure>
  );
}
