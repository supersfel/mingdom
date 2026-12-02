import { useState } from 'react';
import { Fish } from './Fish.tsx';

const TABS = [
  { id: 'shop', label: '가게', icon: 'M4 10h16l-1.5-5h-13zM5 10v9h14v-9M9 19v-5h6v5' },
  { id: 'store', label: '상점', icon: 'M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0' },
  { id: 'records', label: '기록', icon: 'M5 19V11M12 19V5M19 19v-6' },
] as const;

type TabId = (typeof TABS)[number]['id'];

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

export function App() {
  const [tab, setTab] = useState<TabId>('shop');
  const money = 0;

  return (
    <div className="app">
      <main className="screen" key={tab}>
        {tab === 'shop' && <ShopScreen money={money} />}
        {tab === 'store' && <StoreScreen money={money} />}
        {tab === 'records' && <RecordsScreen />}
      </main>

      <nav className="tabbar" aria-label="메인 탭">
        <div className="tabbar__inner" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`tab ${tab === t.id ? 'is-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
                <path
                  d={t.icon}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function MoneyBadge({ money }: { money: number }) {
  return (
    <p className="money" aria-label={`가진 돈 ${won(money)}`}>
      <span className="money__coin" aria-hidden>
        ₩
      </span>
      {won(money)}
    </p>
  );
}

function ShopScreen({ money }: { money: number }) {
  return (
    <>
      <header className="header">
        <div>
          <p className="eyebrow">오늘도 따끈하게</p>
          <h1>붕어빵 가게</h1>
        </div>
        <MoneyBadge money={money} />
      </header>
      <section className="welcome">
        <div className="welcome__fish">
          <Fish doneness="perfect" size={180} label="노릇노릇 붕어빵" />
        </div>
        <p className="welcome__title">곧 문을 열어요</p>
        <p className="welcome__body">폰을 펼치면 붕어빵 틀이, 접으면 뚜껑이 닫혀요.</p>
      </section>
    </>
  );
}

function StoreScreen({ money }: { money: number }) {
  return (
    <>
      <header className="header">
        <h1>상점</h1>
        <MoneyBadge money={money} />
      </header>
      <p className="placeholder">붕어빵을 팔아 모은 돈으로 틀과 소를 살 수 있어요.</p>
    </>
  );
}

function RecordsScreen() {
  return (
    <>
      <header className="header">
        <h1>기록</h1>
      </header>
      <p className="placeholder">아직 구운 붕어빵이 없어요.</p>
    </>
  );
}
