import { STAYS, tripKml, type Place } from '@mingdom/trips';
import { useState } from 'react';

/**
 * 구글 지도에 후보를 핀으로 (사용자 2026-12-14: "내가 구글 지도 들어가면 후보들 다 핀으로 찍혀
 * 있는 거"). Google gives no way to add pins to someone's map from a link, so: one file, imported
 * once into Google My Maps; then the Google Maps app shows every pin (저장됨 → 지도).
 */
export function GooglePins({
  places,
  picks,
  list,
}: {
  places: readonly Place[];
  picks: readonly string[];
  /** My saved Google Maps list (#452): when there is one, it is the main action. */
  list?: { name: string; url: string; count: number } | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(!list);
  const pinned = places.filter((p) => p.coord).length;
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([tripKml({ places, picks, stays: STAYS })], {
        type: 'application/vnd.google-earth.kml+xml',
      }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nagoya-trip.kml';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setOpen(true);
  };
  if (list && !file)
    return (
      <section className="gpins" aria-label="구글 지도에 핀 찍기">
        <div className="gpins__head">
          <div>
            <p className="gpins__title">📍 내 구글맵에 다 저장해 뒀어요</p>
            <p className="gpins__sub">
              후보·숙소 {list.count}곳 · 구글맵 앱 → 저장됨 → “{list.name}”. 핀을 누르면 한글 메모와
              후기·사진이 나와요
            </p>
          </div>
          <a className="gpins__btn" href={list.url} target="_blank" rel="noreferrer noopener">
            내 구글맵 ‘{list.name}’ 열기
          </a>
        </div>
        <button type="button" className="gpins__how" onClick={() => setFile(true)}>
          다른 구글 계정이면 파일로 받기
        </button>
      </section>
    );
  return (
    <section className="gpins" aria-label="구글 지도에 핀 찍기">
      <div className="gpins__head">
        <div>
          <p className="gpins__title">📍 구글 지도에 후보 핀 찍기</p>
          <p className="gpins__sub">후보 {pinned}곳 + 숙소, 한글 이름·설명·구글 후기 링크까지</p>
        </div>
        <button type="button" className="gpins__btn" onClick={download}>
          파일 받기
        </button>
      </div>
      <button
        type="button"
        className="gpins__how"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? '방법 접기' : '구글 지도에 넣는 법 (한 번만)'}
      </button>
      {open && (
        <ol className="gpins__steps">
          <li>
            위 <b>파일 받기</b>를 눌러 저장해요.
          </li>
          <li>
            <a href="https://www.google.com/maps/d/" target="_blank" rel="noreferrer noopener">
              구글 내 지도
            </a>
            를 열어 <b>새 지도 만들기 → 가져오기</b>에서 받은 파일을 골라요. 폰에서는 크롬 메뉴의
            <b> 데스크톱 사이트</b>를 켜야 가져오기 버튼이 보여요.
          </li>
          <li>
            이제 <b>구글맵 앱 → 저장됨 → 지도</b>에 “나고야 여행 후보”가 생겨요. 핀을 누르면 설명과
            <b> 구글 후기</b> 링크가 나와요.
          </li>
        </ol>
      )}
    </section>
  );
}
