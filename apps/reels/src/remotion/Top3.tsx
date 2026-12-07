import { AbsoluteFill, interpolate } from 'remotion';
import { clipOf } from '../track.ts';
import { SAFE } from '../video.ts';
import type { ReelProps } from './Card.tsx';
import {
  Backdrop,
  BODY_FONT,
  HOOK_FONT,
  INK,
  Spoken,
  usePop,
  useSeconds,
  Voice,
} from './common.tsx';

const W = 1080 - SAFE.left - SAFE.right;
const MEDAL = { 1: '#ffd34d', 2: '#d9e2ec', 3: '#f0a46b' } as const;

/** C. TOP3: a title, then 1st and 2nd fill in, and the 3rd stays a mystery until the end. */
export function Top3({ script, track }: ReelProps) {
  const t = useSeconds();
  const hook = clipOf(track, 'hook')!;
  const outro = clipOf(track, 'outro')!;
  const items = [...(script.items ?? [])].sort((a, b) => a.rank - b.rank);
  const titlePop = usePop(0.05, 12);
  // The list sits under the title; the whole list leaves for the closing question.
  const away = interpolate(t, [outro.start - 0.2, outro.start + 0.2], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{ fontFamily: BODY_FONT, color: INK.white }}>
      <Backdrop hue={255} />
      <AbsoluteFill style={{ opacity: away }}>
        <div
          style={{
            position: 'absolute',
            top: SAFE.top,
            left: SAFE.left,
            width: W,
            fontFamily: HOOK_FONT,
            fontSize: 104,
            lineHeight: 1.15,
            transform: `scale(${0.85 + 0.15 * titlePop})`,
            transformOrigin: 'left top',
          }}
        >
          <Spoken
            words={hook.words}
            text={script.hook.text}
            at={hook.start}
            mark={script.hook.highlight}
            lit
          />
        </div>
        {items.map((it, i) => {
          const c = clipOf(track, `item${it.rank}`);
          return c ? (
            <Row
              key={it.rank}
              rank={it.rank}
              title={it.title}
              note={it.note}
              at={c.start}
              y={640 + i * 250}
            />
          ) : null;
        })}
      </AbsoluteFill>
      <Closing text={script.outro.show} at={outro.start} />
      <Voice track={track} />
    </AbsoluteFill>
  );
}

function Row({
  rank,
  title,
  note,
  at,
  y,
}: {
  rank: 1 | 2 | 3;
  title: string;
  note: string;
  at: number;
  y: number;
}) {
  const t = useSeconds();
  const pop = usePop(at, 12);
  const open = t >= at - 0.05;
  return (
    <div
      style={{
        position: 'absolute',
        top: y,
        left: SAFE.left,
        width: W,
        minHeight: 200,
        display: 'flex',
        alignItems: 'center',
        gap: 34,
        padding: '26px 34px',
        borderRadius: 36,
        background: open ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)',
        border: `3px solid ${open ? MEDAL[rank] : 'rgba(255,255,255,0.12)'}`,
        transform: `scale(${open ? 0.94 + 0.06 * pop : 0.94})`,
        boxShadow: open ? `0 0 50px ${MEDAL[rank]}55` : 'none',
      }}
    >
      <div
        style={{
          fontFamily: HOOK_FONT,
          fontSize: 120,
          color: MEDAL[rank],
          width: 90,
          textAlign: 'center',
        }}
      >
        {rank}
      </div>
      <div style={{ flex: 1, wordBreak: 'keep-all' }}>
        <div
          style={{
            fontSize: 58,
            fontWeight: 900,
            lineHeight: 1.2,
            filter: open ? 'none' : 'blur(14px)',
          }}
        >
          {open ? title : '???'}
        </div>
        <div style={{ marginTop: 10, fontSize: 38, fontWeight: 500, color: INK.dim }}>
          {open ? note : '끝까지 보면 공개'}
        </div>
      </div>
    </div>
  );
}

function Closing({ text, at }: { text: string; at: number }) {
  const pop = usePop(at, 11);
  const t = useSeconds();
  if (t < at - 0.2) return null;
  return (
    <AbsoluteFill
      style={{ justifyContent: 'center', paddingLeft: SAFE.left, paddingRight: SAFE.right }}
    >
      <div
        style={{
          fontFamily: HOOK_FONT,
          fontSize: 112,
          lineHeight: 1.18,
          wordBreak: 'keep-all',
          transform: `scale(${0.85 + 0.15 * pop})`,
          opacity: pop,
        }}
      >
        {text}
      </div>
      <div
        style={{
          alignSelf: 'flex-start',
          marginTop: 50,
          padding: '18px 34px',
          borderRadius: 99,
          background: INK.yellow,
          color: '#15151a',
          fontSize: 44,
          fontWeight: 900,
          opacity: pop,
          transform: `translateY(${Math.sin((t - at) * 5) * 8}px)`,
        }}
      >
        댓글로 알려 주세요 👇
      </div>
    </AbsoluteFill>
  );
}
