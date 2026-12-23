import { describe, expect, it } from 'vitest';
import { NAGOYA_2027 as TRIP } from './nagoya-2027.ts';
import { STAYS } from './stays.ts';
import { paidMoney } from './bookings.ts';

describe('the Nagoya trip', () => {
  it('runs five days in a row from Jan 12 to Jan 16, 2027', () => {
    const dates = TRIP.days.map((d) => d.date);
    expect(dates).toEqual(['2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16']);
  });

  it('has the booked flights on the first and last day', () => {
    expect(TRIP.days[0]!.plan[0]).toMatchObject({ time: '08:00', kind: 'flight' });
    expect(TRIP.days[4]!.plan.some((p) => p.time === '10:55' && p.kind === 'flight')).toBe(true);
  });

  it('gives days 1 to 4 one time slot with 2 to 3 tagged swap options', () => {
    for (const day of TRIP.days.slice(0, 4)) {
      const slots = day.plan.filter((p) => p.options?.length);
      expect(slots.length, day.date).toBe(1);
      const options = slots[0]!.options!;
      expect(options.length, day.date).toBeGreaterThanOrEqual(2);
      expect(options.length, day.date).toBeLessThanOrEqual(3);
      for (const option of options) expect(option.tags.length, option.title).toBeGreaterThan(0);
      expect(slots[0]!.optionsWhen, day.date).toBeTruthy();
    }
  });

  it('keeps plan times in order within each day', () => {
    for (const day of TRIP.days) {
      const times = day.plan.map((p) => p.time).filter(Boolean);
      expect([...times].sort(), day.date).toEqual(times);
    }
  });

  it('marks only the booked flights and the bus tour stops as fixed', () => {
    const fixed = TRIP.days.flatMap((d) => d.plan.filter((p) => p.fixed));
    expect(fixed.map((p) => p.time)).toEqual(['08:00', '08:50', '11:30', '14:30', '10:55']);
    expect(fixed.map((p) => p.kind)).toEqual(['flight', 'bus', 'bus', 'bus', 'flight']);
  });

  it('can open every place and option on Google Maps', () => {
    for (const day of TRIP.days) {
      for (const p of day.plan) if (p.kind === 'sight') expect(p.map, p.title).toBeTruthy();
      for (const o of day.plan.flatMap((p) => p.options ?? [])) expect(o.map, o.title).toBeTruthy();
    }
  });

  it('has unique option ids', () => {
    const ids = TRIP.days.flatMap((d) => d.plan.flatMap((p) => p.options ?? []).map((o) => o.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('게로 료칸 예약 (사용자 2026-12-14, 아고다 비회원 예약)', () => {
  it('lists 후가쿠 as a booked stay for the Gero night, with when it is paid and free to cancel', async () => {
    const { STAYS } = await import('./stays.ts');
    const b = TRIP.bookings?.find((x) => x.id === 'fugaku');
    expect(b).toMatchObject({
      kind: 'stay',
      night: 'gero',
      stayId: 'fugaku',
      from: '2027-01-14',
      to: '2027-01-15',
      fromTime: '15:00',
      toTime: '10:00',
    });
    expect(b!.detail).toMatch(/1\/5/);
    expect(b!.detail).toMatch(/1\/7/);
    expect(b!.estimate?.krw).toBeGreaterThan(300000);
    const stay = STAYS.find((s) => s.id === 'fugaku');
    expect(stay?.nights).toEqual(['gero']);
    expect(stay?.best).toEqual(['gero']);
  });

  it('puts the check-in, station shuttle and ryokan dinner on 1/14', () => {
    const day = TRIP.days.find((d) => d.date === '2027-01-14')!;
    const checkIn = day.plan.find((p) => p.kind === 'stay' && /후가쿠/.test(p.title))!;
    expect(checkIn.title).toMatch(/후가쿠/);
    expect(checkIn.note).toMatch(/셔틀/);
    const dinner = day.plan.find((p) => p.kind === 'food' && /저녁/.test(p.title))!;
    expect(dinner.time).toBe('17:30');
    expect(dinner.note).toMatch(/17:30–19:00/);
  });
});

describe('1/14 방 저녁이 일정에서 빠지던 문제 (#477 배포 후 화면 확인)', () => {
  it('keeps the 17:30 in-room dinner on the timeline and moves a picked 게로 온천가 out of it', async () => {
    const { dayTimeline } = await import('./schedule.ts');
    const { PLACES } = await import('./places-data.ts');
    const day = TRIP.days.find((d) => d.date === '2027-01-14')!;
    const rows = dayTimeline(day, ['gero-onsen'], PLACES);
    const dinner = rows.find((r) => r.kind === 'anchor' && /저녁/.test(r.item.title));
    expect(dinner && dinner.kind === 'anchor' && dinner.time).toBe(17 * 60 + 30);
    const walk = rows.find((r) => r.kind === 'place' && r.row.id === 'gero-onsen');
    expect(walk && walk.kind === 'place').toBe(true);
    const { start, end } = (walk as { row: { start: number; end: number } }).row;
    const overlaps = start < 19 * 60 && end > 17 * 60 + 30;
    expect(overlaps, `${start}-${end}`).toBe(false);
  });
});

describe('히쓰마부시 (사용자 2026-12-10 "장어덮밥도 먹어야 하는데")', () => {
  it('is in the first plan for 1/15 lunch, on a day the shop is open, before 오스', async () => {
    const { NAGOYA_2027 } = await import('./nagoya-2027.ts');
    const { recommendedPlaces } = await import('./schedule.ts');
    const { PLACES } = await import('./places-data.ts');
    const { placeStatus } = await import('./places.ts');
    const day = NAGOYA_2027.days.find((d) => d.date === '2027-01-15')!;
    expect(recommendedPlaces(day).slice(0, 2)).toEqual(['houraiken-matsuzakaya', 'osu']);
    const shop = PLACES.find((p) => p.id === 'houraiken-matsuzakaya')!;
    expect(placeStatus(shop, day.date).kind).toBe('open');
  });
});

describe('게로 1박이 빈틈없이 (#487, 사용자 2026-12-14 "게로 온천 당일 플랜이 너무 부실")', () => {
  const day14 = () => TRIP.days.find((d) => d.date === '2027-01-14')!;
  const day15 = () => TRIP.days.find((d) => d.date === '2027-01-15')!;
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

  it('eats the hotel breakfast and checks out by 10:00 before the 09:39 train (사용자 2026-12-15)', () => {
    const plan = day14().plan;
    const breakfast = plan.find((p) => p.kind === 'food' && /조식/.test(p.title));
    expect(breakfast?.title).toMatch(/호텔 조식/);
    const out = plan.find((p) => /체크아웃/.test(p.title));
    expect(out && min(out.time)).toBeLessThanOrEqual(10 * 60);
    const drop = plan.find((p) => /짐/.test(p.title))!;
    expect(min(drop.time)).toBeGreaterThanOrEqual(11 * 60 + 29);
    expect(min(out!.time)).toBeLessThan(9 * 60 + 39);
  });

  it('names the real train both ways (히다 5호 09:39 → 11:29, 히다 6호 10:27 → 12:04)', () => {
    expect(day14().plan.find((p) => p.kind === 'train')).toMatchObject({ time: '09:39' });
    expect(day14().plan.find((p) => p.kind === 'train')!.title).toMatch(/히다 5호/);
    expect(day15().plan.find((p) => p.kind === 'train')).toMatchObject({ time: '10:27' });
    expect(day15().plan.find((p) => p.kind === 'train')!.title).toMatch(/히다 6호/);
  });

  it('has lunch in Gero after arriving, at a place open on Thursday', async () => {
    const { PLACES } = await import('./places-data.ts');
    const lunch = day14().plan.find(
      (p) => p.kind === 'food' && /점심/.test(p.title) && min(p.time) >= 11 * 60,
    );
    expect(lunch?.map).toBeTruthy();
    const place = PLACES.find((x) => x.map === lunch!.map)!;
    expect(place).toBeTruthy();
    expect(place.closedWeekdays ?? []).not.toContain(4);
  });

  it('fills the evening after dinner and the next morning up to the train', () => {
    const after = day14().plan.filter((p) => min(p.time) >= 19 * 60);
    expect(after.length).toBeGreaterThanOrEqual(1);
    expect(after.map((p) => `${p.title} ${p.note ?? ''}`).join(' ')).toMatch(/족욕/);
    const morning = day15().plan.filter((p) => min(p.time) < min('10:27'));
    const text = morning.map((p) => `${p.title} ${p.note ?? ''}`).join(' ');
    expect(text).toMatch(/조식/);
    expect(text).toMatch(/체크아웃/);
    expect(text).toMatch(/온천/);
  });

  it('never sends us to a place closed that day, and says fireworks are Saturdays only', async () => {
    const { PLACES } = await import('./places-data.ts');
    const all = day14().plan.flatMap((p) => [p, ...(p.options ?? [])]);
    const museum = PLACES.find((x) => x.id === 'gero-museum')!;
    expect(museum.closedWeekdays).toContain(4);
    expect(all.some((p) => /온천 박물관/.test(p.title) && !/휴관/.test(JSON.stringify(p)))).toBe(
      false,
    );
    expect(JSON.stringify(day14())).toMatch(/토요일/);
  });
});

describe('기차 예약 완료 (사용자 2026-12-15)', () => {
  it('lets me check the card payment on JR itself when my card app does not show it yet (#542)', () => {
    for (const id of ['hida-5', 'hida-6']) {
      const b = TRIP.bookings!.find((x) => x.id === id)!;
      expect(b.paid?.on).toBe('2026-12-15');
      expect(b.links).toContainEqual({
        label: '카드 결제 확인 (JR 결제 내역·영수증)',
        url: 'https://e5489.jr-odekake.net/e5489/cspc/CBPaymentHistoryPC',
      });
    }
  });

  it('knows both trains: seats, what was paid, the day-of steps and the lookup link', () => {
    const go = TRIP.bookings!.find((b) => b.id === 'hida-5')!;
    const back = TRIP.bookings!.find((b) => b.id === 'hida-6')!;
    expect(go).toMatchObject({
      kind: 'train',
      from: '2027-01-14',
      fromTime: '09:39',
      toTime: '11:29',
    });
    expect(go.seat).toBe('6호차 7번 A·B석');
    expect(go.paid?.jpy).toBe(9000 + 880);
    expect(back).toMatchObject({
      kind: 'train',
      from: '2027-01-15',
      fromTime: '10:27',
      toTime: '12:04',
    });
    expect(back.seat).toBe('8호차 8번 C·D석');
    expect(back.paid?.jpy).toBe(9400);
    expect(go.steps!.join(' ')).toMatch(/개찰구 밖.*지정석 발매기/);
    expect(go.steps!.join(' ')).toMatch(/인증번호 4자리/);
    for (const b of [go, back])
      expect(b.links!.map((l) => l.url)).toContain(
        'https://e5489.jr-odekake.net/e5489/ibpc/CBRsvSearchExternalPC?LANG=kr',
      );
  });
});

describe('화면 글에 개발 메모가 새지 않게 (사용자 2026-12-15 "UI가 이게 뭐야")', () => {
  it('has no issue numbers or "사용자 날짜" quotes in anything the app shows', async () => {
    const { PLACES } = await import('./places-data.ts');
    const { STAYS } = await import('./stays.ts');
    const bad = /#\d+|사용자 (요청|지시)?\(?20\d\d|\bPR\b/;
    const hits: string[] = [];
    const walk = (o: unknown, p: string) => {
      if (typeof o === 'string') {
        if (bad.test(o)) hits.push(`${p}: ${o.slice(0, 60)}`);
      } else if (o && typeof o === 'object')
        for (const [k, v] of Object.entries(o)) walk(v, `${p}.${k}`);
    };
    walk(TRIP, 'trip');
    walk(PLACES, 'places');
    walk(STAYS, 'stays');
    expect(hits).toEqual([]);
  });

  it('links the train stops to their bookings, with a short map label', () => {
    const go = TRIP.days
      .find((d) => d.date === '2027-01-14')!
      .plan.find((p) => p.kind === 'train')!;
    const back = TRIP.days
      .find((d) => d.date === '2027-01-15')!
      .plan.find((p) => p.kind === 'train')!;
    expect(go).toMatchObject({ booking: 'hida-5', mapLabel: '나고야역' });
    expect(back).toMatchObject({ booking: 'hida-6', mapLabel: '게로역' });
    expect(go.note!.length).toBeLessThan(60);
  });
});

describe('버스투어 예약 (사용자 2026-12-15 "버스투어도 다 예약했잖아")', () => {
  it('knows the tour: 1/13 meet 08:50 at the Ministop, steps, and links', () => {
    const tour = TRIP.bookings!.find((b) => b.id === 'shirakawa-tour')!;
    expect(tour).toMatchObject({ kind: 'tour', from: '2027-01-13', fromTime: '08:50' });
    expect(tour.steps!.join(' ')).toMatch(/미니스톱/);
    expect(tour.links!.length).toBeGreaterThan(0);
    const day = TRIP.days.find((d) => d.date === '2027-01-13')!;
    expect(day.plan[0]).toMatchObject({ time: '08:50', booking: 'shirakawa-tour', fixed: true });
    expect(day.plan.some((p) => /다카야마/.test(p.title))).toBe(true);
  });
});

describe('확실한 정보로만 (사용자 2026-12-15 "전세탕은 예약도 안 했는데")', () => {
  const all = () => TRIP.days.flatMap((d) => d.plan.map((p) => ({ ...p, date: d.date })));

  it('never says something is booked unless it is', () => {
    for (const p of all()) {
      const text = `${p.title} ${p.note ?? ''}`;
      if (/예약해 둔|예약한|예약 완료/.test(text))
        expect(p.booking ?? p.fixed, p.title).toBeTruthy();
    }
    expect(all().some((p) => /전세탕/.test(p.title))).toBe(false);
  });

  it('names a real place for every meal out (no bare "저녁")', () => {
    for (const p of all().filter((p) => p.kind === 'food')) {
      if (/조식|료칸|호텔/.test(p.title)) continue;
      expect(p.title, p.date).toMatch(/ · /);
      expect(p.title, p.date).not.toMatch(/^(저녁|점심)( \(.*\))?$/);
    }
  });

  it('uses the hotel mail for Fugaku: check-in 15:00–19:00, shuttle from 14:20', () => {
    const inn = all().find((p) => p.kind === 'stay' && /후가쿠/.test(p.title))!;
    expect(inn.note).toMatch(/15:00/);
    expect(inn.note).toMatch(/19:00/);
    expect(inn.note).toMatch(/14:20/);
    expect(inn.note).not.toMatch(/14:30|19:35|15:00~18:30/);
    // The hotel card says the same as the timetable (#739).
    const card = STAYS.find((s) => s.id === 'fugaku')!;
    expect(card.access).toMatch(/14:20~18:30/);
    expect(card.access).not.toMatch(/14:30|19:35/);
    const day = JSON.stringify(TRIP.days.find((d) => d.date === '2027-01-14'));
    expect(day).not.toMatch(/14:30 송영/);
  });

  it('starts lunch after the train back reaches Nagoya (12:04)', () => {
    const day = TRIP.days.find((d) => d.date === '2027-01-15')!;
    const lunch = day.plan.find((p) => p.kind === 'food' && /점심/.test(p.title))!;
    expect(lunch.time >= '12:30').toBe(true);
  });
});

describe('일정이 한눈에 다 보이게 (#519 배포 후 화면: 투어·저녁이 빠짐)', () => {
  it('shows the whole tour day with nothing picked: meet, Takayama, Shirakawa-go, back, dinner', async () => {
    const { dayTimeline } = await import('./schedule.ts');
    const { PLACES } = await import('./places-data.ts');
    const day = TRIP.days.find((d) => d.date === '2027-01-13')!;
    const titles = dayTimeline(day, [], PLACES).map((e) =>
      e.kind === 'anchor' ? e.item.title : '',
    );
    expect(titles.join(' / ')).toMatch(/집합.*다카야마.*시라카와고.*나고야역 도착.*저녁/);
  });

  it('keeps every dinner on the timeline even before anything is picked', async () => {
    const { dayTimeline } = await import('./schedule.ts');
    const { PLACES } = await import('./places-data.ts');
    for (const day of TRIP.days) {
      const dinner = day.plan.find((p) => p.kind === 'food' && /저녁/.test(p.title));
      if (!dinner) continue;
      const shown = dayTimeline(day, [], PLACES).some(
        (e) => e.kind === 'anchor' && e.item === dinner,
      );
      expect(shown, day.date).toBe(true);
    }
  });
});

describe('눌렀을 때 정보 위주 (사용자 2026-12-15 "입장료나 가는 방법, μSKY는 방법·링크·블로그 후기")', () => {
  const all = () => TRIP.days.flatMap((d) => d.plan);

  it('tells how to ride μSKY: fare, time, official link and blog reviews', () => {
    const rides = all().filter((p) => /μSKY/.test(p.title));
    expect(rides).toHaveLength(2);
    for (const r of rides) {
      const facts = r.facts!.map((f) => `${f.label} ${f.text}`).join(' ');
      expect(facts).toMatch(/1,430엔/);
      expect(facts).toMatch(/980/);
      expect(r.links!.some((l) => /meitetsu\.co\.jp/.test(l.url))).toBe(true);
      expect(r.blog).toBeTruthy();
    }
  });

  it('gives every named meal and sight a blog search, and the afternoon choices their fees', () => {
    for (const p of all()) {
      if (
        (p.kind === 'food' && / · /.test(p.title) && !/료칸|호텔|조식/.test(p.title)) ||
        p.kind === 'sight'
      )
        if (!/온천 · 숙소|산책/.test(p.title)) expect(p.blog, p.title).toBeTruthy();
    }
    const pm = all().find((p) => /갓쇼무라/.test(p.title))!;
    const facts = pm.facts!.map((f) => f.text).join(' ');
    expect(facts).toMatch(/800엔/);
    expect(facts).toMatch(/470엔/);
  });
});

describe('Shirasagi-no-yu facts in the plan (official, 2026-12-15)', () => {
  it('uses the current price and closing time, never the old 430엔 / 21:00', () => {
    const text = JSON.stringify(TRIP);
    expect(text).not.toMatch(/어른 430엔/);
    expect(text).toMatch(/10:00–20:45[^"]*어른 470엔/);
  });
});

describe('교통 패스 (#472, 교통국 공식 요금 2026-12-16)', () => {
  const transit = (date: string, time: string) =>
    TRIP.days
      .find((d) => d.date === date)!
      .plan.find((p) => p.time === time)!
      .facts?.find((f) => f.label === '교통')?.text;
  it('says on 1/12 that single subway tickets beat the day passes, unless the bus option is picked', () => {
    const text = transit('2027-01-12', '13:30');
    expect(text).toMatch(/660엔/);
    expect(text).toMatch(/24시간권 760엔/);
    expect(text).toMatch(/1일권 870엔/);
    expect(text).toMatch(/도쿠가와엔/);
  });
  it('says on 1/15 that two subway rides are cheaper than any pass', () => {
    expect(transit('2027-01-15', '12:40')).toMatch(/480엔/);
  });
});

describe('예약과 일정 연결 (#566 #567, 사용자 2026-12-17)', () => {
  it('books the last night at ibis Styles Nagoya, 1/15 14:00 → 1/16 11:00', () => {
    const ibis = TRIP.bookings!.find((b) => b.id === 'ibis')!;
    expect(ibis).toMatchObject({
      kind: 'stay',
      from: '2027-01-15',
      to: '2027-01-16',
      fromTime: '14:00',
      toTime: '11:00',
      night: 'last',
      stayId: 'ibis-styles-nagoya',
    });
    const stay = STAYS.find((s) => s.id === 'ibis-styles-nagoya')!;
    expect(stay.nights).toEqual(['last']);
    expect(stay.coord?.source).toMatch(/^https:\/\/www\.openstreetmap\.org\//);
  });

  it('links each hotel check-in and check-out and each flight to its booking in the day plan', () => {
    for (const b of TRIP.bookings!.filter((x) => x.kind === 'stay' || x.kind === 'flight'))
      for (const date of [b.from, b.to]) {
        const day = TRIP.days.find((d) => d.date === date)!;
        expect(
          day.plan.some((p) => p.booking === b.id),
          `${b.id} on ${date}`,
        ).toBe(true);
      }
  });
});

describe('아고다 예약 화면 (#573, 2026-12-17 확인)', () => {
  it('knows the last night was paid in won today and cannot be refunded', () => {
    const ibis = TRIP.bookings!.find((b) => b.id === 'ibis')!;
    expect(paidMoney(ibis.paid!)).toEqual({ cur: 'KRW', n: 109880 });
    expect(ibis.paid!.on).toBe('2026-12-17');
    expect(ibis.detail).toMatch(/환불 불가/);
    expect(ibis.detail).toMatch(/싱글베드 2개/);
  });
  it('keeps the yen amount for a train paid in yen', () => {
    expect(paidMoney({ jpy: 9880, basis: '' })).toEqual({ cur: 'JPY', n: 9880 });
  });
  it('says what Fugaku will really charge on 1/5 (5% 환율 여유 포함)', () => {
    const f = TRIP.bookings!.find((b) => b.id === 'fugaku')!;
    expect(f.detail).toMatch(/41,636엔/);
  });
});

describe('아파 예약 (#573, 아고다 2026-12-17)', () => {
  it('is paid at the hotel, 35,133엔 for two nights with breakfast', () => {
    const apa = TRIP.bookings!.find((b) => b.id === 'apa')!;
    expect(apa.paid).toMatchObject({ jpy: 35133, on: '2027-01-12' });
    expect(apa.estimate).toBeUndefined();
    expect(apa.detail).toMatch(/조식 포함/);
  });
});
