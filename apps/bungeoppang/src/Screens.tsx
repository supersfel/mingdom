import { useState } from 'react';
import { installHelp, isInstalled, shareApp } from './share.ts';
import type { Settings } from './feedback.ts';
import { Face } from './Customers.tsx';
import { REGULAR_NAMES, REGULAR_VISITS, regularLevel, visitsOf } from './game/regulars.ts';
import { ACHIEVEMENTS, achievementsOf, doneCount } from './game/achievements.ts';
import { MoneyBadge, won } from './Money.tsx';
import { buy, perfectRate, repRank, UPGRADES } from './game/state.ts';
import type { GameState, UpgradeId } from './game/types.ts';

type Update = (change: (g: GameState) => GameState) => void;

const INK = '#2b1d16';
const WHITE = '#ffffff';

/** Store icon: letter, background and letter color (checked for contrast in colors.test.ts). */
export const ICON: Record<UpgradeId, { mark: string; color: string; ink: string }> = {
  slots: { mark: '칸', color: '#57514d', ink: WHITE },
  fire: { mark: '불', color: '#c9441c', ink: WHITE },
  custard: { mark: '슈', color: '#f2c14e', ink: INK },
  sweetPotato: { mark: '고', color: '#e8a33c', ink: INK },
  choco: { mark: '초', color: '#6b3b25', ink: WHITE },
  pizza: { mark: '피', color: '#e8705a', ink: INK },
  cheese: { mark: '치', color: '#e9c845', ink: INK },
  pumpkin: { mark: '호', color: '#f0a020', ink: INK },
  greenTea: { mark: '녹', color: '#8fbf6a', ink: INK },
  recipe: { mark: '비', color: '#b8452c', ink: WHITE },
  goodMold: { mark: '틀', color: '#8a6a4a', ink: WHITE },
  sign: { mark: '간', color: '#5a8fff', ink: INK },
};

// Custard is open from the start, so it is not sold here.
const ORDER: UpgradeId[] = [
  'slots',
  'fire',
  'goodMold',
  'sign',
  'recipe',
  'sweetPotato',
  'choco',
  'pizza',
  'cheese',
  'pumpkin',
  'greenTea',
];

export function StoreScreen({ game, update }: { game: GameState; update: Update }) {
  return (
    <>
      <header className="header">
        <div>
          <p className="eyebrow">번 돈으로 가게를 키워요</p>
          <h1>상점</h1>
        </div>
        <MoneyBadge money={game.money} />
      </header>
      <ul className="store" aria-label="업그레이드">
        {ORDER.map((id, i) => {
          const u = UPGRADES[id];
          const level = game.levels[id];
          const maxed = level >= u.maxLevel;
          const price = u.cost(level);
          const short = price - game.money;
          return (
            <li
              key={id}
              className={`upgrade ${maxed ? 'is-maxed' : ''}`}
              aria-label={u.name}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <span
                className="upgrade__icon"
                style={{ background: ICON[id].color, color: ICON[id].ink }}
                aria-hidden
              >
                {ICON[id].mark}
              </span>
              <div className="upgrade__body">
                <h2>{u.name}</h2>
                <p>{u.description}</p>
                {u.maxLevel > 1 && level > 0 && (
                  <span className="upgrade__level">
                    {level}단계 / {u.maxLevel}
                  </span>
                )}
              </div>
              {maxed ? (
                <span className="upgrade__done">다 샀어요</span>
              ) : (
                <div className="upgrade__buy">
                  <button
                    type="button"
                    aria-label={`${u.name} ${won(price)}에 사기`}
                    disabled={short > 0}
                    onClick={() => update((g) => buy(g, id))}
                  >
                    {won(price)}
                  </button>
                  {short > 0 && <span className="upgrade__short">{won(short)} 더 필요해요</span>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Toggle({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className="toggle"
      onClick={() => onChange(!on)}
    >
      <span>{label}</span>
      <span className="toggle__track" aria-hidden>
        <span className="toggle__thumb" />
      </span>
    </button>
  );
}

export function RecordsScreen({ game }: { game: GameState }) {
  const s = game.stats;
  const rate = perfectRate(s);
  return (
    <>
      <header className="header">
        <div>
          <p className="eyebrow">오늘의 가게</p>
          <h1>기록</h1>
        </div>
      </header>
      <div className="records">
        <div className="stat stat--main" aria-label={`오늘 번 돈 ${won(s.earnedToday)}`}>
          <span className="stat__label" aria-hidden>
            오늘 번 돈
          </span>
          <strong aria-hidden>{won(s.earnedToday)}</strong>
        </div>
        <div className="stat" aria-label={`가게 평판 ${s.reputation ?? 0}점`}>
          <span className="stat__label" aria-hidden>
            가게 평판
          </span>
          <strong aria-hidden>{`${s.reputation ?? 0}점`}</strong>
          <span className="stat__rank">{repRank(s.reputation ?? 0)}</span>
        </div>
        <div className="stat" aria-label={`최고 기록 ${won(s.bestDay)}`}>
          <span className="stat__label" aria-hidden>
            최고 기록
          </span>
          <strong aria-hidden>{won(s.bestDay)}</strong>
        </div>
        <div
          className="stat stat--rate"
          aria-label={`딱 좋음 비율 ${rate === null ? '아직 없어요' : `${rate}%`}`}
        >
          <svg viewBox="0 0 36 36" width="64" height="64" aria-hidden>
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--line)" strokeWidth="4" />
            <circle
              cx="18"
              cy="18"
              r="15.9"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={`${rate ?? 0} 100`}
              transform="rotate(-90 18 18)"
            />
          </svg>
          <div aria-hidden>
            <span className="stat__label">딱 좋음 비율</span>
            <strong>{rate === null ? '아직 없어요' : `${rate}%`}</strong>
          </div>
        </div>
      </div>
      <p className="records__note">
        {`구운 붕어빵 ${s.baked}개 · 판 붕어빵 ${s.sold}개 · 놓친 손님 ${s.missed}명`}
        {s.streak >= 2 && ` · 연속 딱 좋음 ${s.streak}번째`}
      </p>
      <section className="regulars" aria-label="단골 손님">
        <h2>단골 손님</h2>
        <ul>
          {REGULAR_NAMES.map((name, face) => {
            const visits = visitsOf(s, face);
            const level = regularLevel(visits);
            const next = REGULAR_VISITS[level];
            return (
              <li
                key={name}
                aria-label={`${name}: ${level > 0 ? `단골 ${level}단계` : '아직 손님'}, ${visits}번 방문${next ? `, 다음 단계까지 ${next - visits}번` : ', 최고 단계'}`}
              >
                <Face variant={face} mood="happy" />
                <span className="regulars__text" aria-hidden>
                  <strong>{name}</strong>
                  <small>
                    {level > 0 ? '♥'.repeat(level) : '아직 손님'}
                    {next ? ` · ${visits} / ${next}번` : ` · ${visits}번 · 최고 단계`}
                  </small>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="achievements" aria-label="업적">
        <h2>
          업적 <span>{`${doneCount(game)} / ${ACHIEVEMENTS.length}`}</span>
        </h2>
        <ul>
          {achievementsOf(game).map((a) => (
            <li
              key={a.id}
              className={a.done ? 'is-done' : ''}
              aria-label={`${a.name}: ${a.hint}, ${a.done ? '달성' : `${a.progress} / ${a.goal}`}`}
            >
              <span className="achievements__mark" aria-hidden>
                {a.done ? '★' : '☆'}
              </span>
              <span className="achievements__text" aria-hidden>
                <strong>{a.name}</strong>
                <small>{a.hint}</small>
                {!a.done && (
                  <span className="achievements__bar">
                    <span style={{ width: `${(a.progress / a.goal) * 100}%` }} />
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export function SettingsScreen({
  settings,
  onSettings,
  foldable = true,
  canVibrate = true,
  foldOn = settings.foldToBake,
  onFoldMode = (foldToBake: boolean) => onSettings({ ...settings, foldToBake }),
  appUrl = window.location.origin + '/',
  onInstall,
}: {
  settings: Settings;
  onSettings: (s: Settings) => void;
  /** The phone might fold (not an iPhone or a computer): the fold switch is offered. */
  foldable?: boolean;
  /** Fold mode is on. */
  foldOn?: boolean;
  onFoldMode?: (on: boolean) => void;
  /** iPhone Safari has no Vibration API. */
  canVibrate?: boolean;
  appUrl?: string;
  /** The browser offered a one-tap install; undefined when it did not (or it is installed). */
  onInstall?: (() => void) | undefined;
}) {
  const [note, setNote] = useState('');
  const share = async () => {
    const r = await shareApp(appUrl);
    setNote(
      r === 'copied'
        ? '링크를 복사했어요. 붙여넣어 보내 주세요'
        : r === 'failed'
          ? '공유하지 못했어요. 아래 주소를 꾹 눌러 복사해 주세요'
          : '',
    );
  };
  return (
    <>
      <header className="header">
        <div>
          <p className="eyebrow">내 폰에 맞춰요</p>
          <h1>설정</h1>
        </div>
      </header>
      <section className="settings" aria-label="소리와 진동">
        <h2>소리와 진동</h2>
        <Toggle
          label="효과음"
          on={settings.sound}
          onChange={(sound) => onSettings({ ...settings, sound })}
        />
        {canVibrate ? (
          <Toggle
            label="진동"
            on={settings.vibrate}
            onChange={(vibrate) => onSettings({ ...settings, vibrate })}
          />
        ) : (
          <p className="settings__note">이 폰은 진동을 지원하지 않아요. 소리로 알려드려요</p>
        )}
        {foldable && (
          <>
            <Toggle label="폰을 접어서 굽기" on={foldOn} onChange={onFoldMode} />
            <p className="settings__note">
              {foldOn
                ? '폴드 모드: 폰을 접으면 뚜껑이 닫히고, 펴면 열려요'
                : '버튼 모드: 접어도 그대로예요. 뚜껑은 버튼으로 닫고 열어요'}
            </p>
          </>
        )}
      </section>
      <section className="settings" aria-label="앱">
        <h2>앱</h2>
        {isInstalled() ? (
          <p className="settings__note">이미 앱으로 쓰고 있어요</p>
        ) : onInstall ? (
          <button type="button" className="settings__btn" onClick={onInstall}>
            내 폰에 앱 설치
          </button>
        ) : (
          <p className="settings__note">{installHelp()}</p>
        )}
        <button type="button" className="settings__btn" onClick={() => void share()}>
          링크 공유
        </button>
        <p className="settings__link">{appUrl}</p>
        <p className="settings__note" role="status">
          {note}
        </p>
      </section>
    </>
  );
}
