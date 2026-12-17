import { AbsoluteFill, Img, interpolate, staticFile } from 'remotion';
import { castFile, toonView, voteSides, type Art, type CastId } from '../toon.ts';
import { clipOf } from '../track.ts';
import type { ReelProps } from './Card.tsx';
import { FONT, HOOK, Marked, useBeat, usePop, useSeconds, Voice } from './common.tsx';

/** Toon colors: warm paper, dark ink, one red accent. Text on them is ≥ 7:1 (#545). */
const C = {
  paper: '#fff4e4',
  ink: '#2a2622',
  red: '#c8283c',
  white: '#ffffff',
  sub: '#5f564d',
  one: '#ffe1e6',
  two: '#dff3e8',
  oneText: '#b3203a',
  twoText: '#1d6b44',
  bubble: '#ffffff',
} as const;

/** Panel square under the title, caption under it, all above the apps' bottom buttons. */
const PANEL = { left: 60, top: 400, size: 960 } as const;
const CAPTION_TOP = PANEL.top + PANEL.size + 34;

/**
 * Toon reels (#545): our fruit-and-vegetable cast acts the story out, one drawn panel per line,
 * speech bubbles and a caption on top, then a 1 vs 2 vote with the two characters' faces.
 */
export function Toon({ script, track, photos }: ReelProps) {
  const { key, clip } = useBeat(script, track);
  const now = useSeconds();
  const view = toonView(script.lines.length, key);
  const sides = voteSides(script);
  const hook = script.hook;
  const titlePop = usePop(0, 11, 140);

  const caption =
    key === 'hook'
      ? null
      : key === 'take'
        ? { text: script.take?.show ?? '', mark: '' }
        : key === 'vote' || key === 'outro'
          ? { text: script.outro.show, mark: '' }
          : (() => {
              const l = script.lines[Number(key.slice(4))];
              return l ? { text: l.show ?? l.say, mark: l.mark ?? '' } : null;
            })();

  return (
    <AbsoluteFill style={{ background: C.paper, fontFamily: FONT, color: C.ink }}>
      <Voice track={track} />
      {/* Title: the hook, always on top so a viewer who joins late knows the story. */}
      <div
        style={{
          position: 'absolute',
          top: 236,
          left: 50,
          right: 50,
          textAlign: 'center',
          ...HOOK,
          fontSize: hook.text.length > 14 ? 70 : 84,
          lineHeight: 1.18,
          wordBreak: 'keep-all',
          textWrap: 'balance',
          transform: `scale(${0.85 + 0.15 * titlePop})`,
          opacity: Math.min(1, titlePop * 1.5),
        }}
      >
        <Marked text={hook.text} mark={hook.highlight} accent={C.red} />
      </div>

      {'vote' in view ? (
        <VoteBoard
          question={script.vote?.question ?? ''}
          a={script.vote?.a ?? ''}
          b={script.vote?.b ?? ''}
          sides={sides}
          at={clipOf(track, 'vote')?.start ?? clip.start}
        />
      ) : (
        <Panel
          key={view.panel}
          file={photos[`line${view.panel}`]?.file}
          art={script.lines[view.panel]?.art}
          at={clipOf(track, key === 'hook' ? 'hook' : `line${view.panel}`)?.start ?? clip.start}
          bubbles={key !== 'hook' && key !== 'take'}
        />
      )}

      {caption && caption.text && (
        <Caption key={key} text={caption.text} mark={caption.mark} at={clip.start} />
      )}
      {!('vote' in view) && <Credit text={photos.line0?.credit ?? ''} now={now} />}
    </AbsoluteFill>
  );
}

function Panel({
  file,
  art,
  at,
  bubbles,
}: {
  file: string | undefined;
  art: Art | undefined;
  at: number;
  bubbles: boolean;
}) {
  const now = useSeconds();
  const pop = usePop(at, 12, 170);
  const zoom = 1 + 0.06 * Math.min(1, Math.max(0, now - at) / 4);
  const list = bubbles ? (art?.bubbles ?? []) : [];
  return (
    <div
      style={{
        position: 'absolute',
        left: PANEL.left,
        top: PANEL.top,
        width: PANEL.size,
        height: PANEL.size,
        borderRadius: 44,
        border: `8px solid ${C.ink}`,
        overflow: 'hidden',
        background: C.white,
        boxShadow: '0 14px 0 rgba(42,38,34,0.16)',
        transform: `scale(${0.92 + 0.08 * pop}) rotate(${(1 - pop) * -2}deg)`,
        opacity: Math.min(1, pop * 1.8),
      }}
    >
      {file && (
        <Img
          src={staticFile(file)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})` }}
        />
      )}
      {list.map((b, i) => {
        const side =
          list.length === 1 && (art?.cast.length ?? 0) === 1
            ? 'center'
            : art?.cast.indexOf(b.who) === 0
              ? 'left'
              : 'right';
        return <Bubble key={i} text={b.text} side={side} at={at + 0.15 + i * 0.45} />;
      })}
    </div>
  );
}

function Bubble({
  text,
  side,
  at,
}: {
  text: string;
  side: 'left' | 'right' | 'center';
  at: number;
}) {
  const pop = usePop(at, 10, 200);
  const pos =
    side === 'left'
      ? { left: 26 }
      : side === 'right'
        ? { right: 26 }
        : { left: '50%', marginLeft: -230 };
  const tail = side === 'right' ? { right: 90 } : side === 'left' ? { left: 90 } : { left: 205 };
  return (
    <div
      style={{
        position: 'absolute',
        top: 28,
        maxWidth: 430,
        ...pos,
        background: C.bubble,
        border: `7px solid ${C.ink}`,
        borderRadius: 54,
        padding: '22px 34px',
        fontWeight: 800,
        fontSize: 52,
        lineHeight: 1.22,
        letterSpacing: '-0.02em',
        textAlign: 'center',
        wordBreak: 'keep-all',
        boxShadow: '0 8px 0 rgba(42,38,34,0.14)',
        transform: `scale(${pop})`,
        transformOrigin: side === 'right' ? 'bottom right' : 'bottom left',
        opacity: Math.min(1, pop * 2),
      }}
    >
      {text}
      <div
        style={{
          position: 'absolute',
          bottom: -26,
          width: 40,
          height: 40,
          ...tail,
          background: C.bubble,
          borderRight: `7px solid ${C.ink}`,
          borderBottom: `7px solid ${C.ink}`,
          transform: 'rotate(45deg)',
        }}
      />
    </div>
  );
}

function Caption({ text, mark, at }: { text: string; mark: string; at: number }) {
  const pop = usePop(at, 12, 180);
  return (
    <div
      style={{
        position: 'absolute',
        top: CAPTION_TOP,
        left: 70,
        right: 70,
        display: 'flex',
        justifyContent: 'center',
        transform: `translateY(${(1 - pop) * 30}px)`,
        opacity: Math.min(1, pop * 1.6),
      }}
    >
      <div
        style={{
          background: C.ink,
          color: C.white,
          borderRadius: 70,
          padding: '20px 44px',
          fontWeight: 800,
          fontSize: 54,
          letterSpacing: '-0.02em',
          textAlign: 'center',
          wordBreak: 'keep-all',
        }}
      >
        <Marked text={text} mark={mark} accent="#ffd84d" />
      </div>
    </div>
  );
}

function VoteBoard({
  question,
  a,
  b,
  sides,
  at,
}: {
  question: string;
  a: string;
  b: string;
  sides: string[];
  at: number;
}) {
  const pop = usePop(at, 12, 160);
  const card = (n: 1 | 2, label: string, id: string | undefined, delay: number) => {
    const p = usePop(at + delay, 10, 190);
    return (
      <div
        style={{
          flex: 1,
          background: n === 1 ? C.one : C.two,
          border: `7px solid ${C.ink}`,
          borderRadius: 40,
          padding: '26px 16px 30px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          transform: `translateY(${(1 - p) * 80}px) scale(${0.9 + 0.1 * p})`,
          opacity: Math.min(1, p * 1.6),
        }}
      >
        <div style={{ ...HOOK, fontSize: 96, color: n === 1 ? C.oneText : C.twoText }}>{n}</div>
        {id && (
          <Img
            src={staticFile(castFile(id as CastId))}
            style={{
              width: 260,
              height: 260,
              objectFit: 'cover',
              borderRadius: 130,
              border: `6px solid ${C.ink}`,
              background: C.white,
            }}
          />
        )}
        <div style={{ fontWeight: 800, fontSize: 50, textAlign: 'center', wordBreak: 'keep-all' }}>
          {label}
        </div>
      </div>
    );
  };
  return (
    <div
      style={{
        position: 'absolute',
        left: PANEL.left,
        top: PANEL.top,
        width: PANEL.size,
        height: PANEL.size,
        display: 'flex',
        flexDirection: 'column',
        gap: 36,
      }}
    >
      <div
        style={{
          alignSelf: 'center',
          background: '#fff3b8',
          border: `7px solid ${C.ink}`,
          borderRadius: 60,
          padding: '24px 48px',
          ...HOOK,
          fontSize: 66,
          transform: `scale(${pop})`,
        }}
      >
        {question}
      </div>
      <div style={{ display: 'flex', gap: 30, flex: 1 }}>
        {card(1, a, sides[0], 0.25)}
        {card(2, b, sides[1], 0.45)}
      </div>
      <div
        style={{
          textAlign: 'center',
          fontWeight: 800,
          fontSize: 46,
          color: C.sub,
          opacity: interpolate(pop, [0, 1], [0, 1]),
        }}
      >
        댓글로 1 또는 2!
      </div>
    </div>
  );
}

function Credit({ text, now }: { text: string; now: number }) {
  if (!text) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: PANEL.left + 16,
        top: PANEL.top + PANEL.size - 44,
        padding: '3px 10px',
        borderRadius: 8,
        background: 'rgba(0,0,0,0.55)',
        color: 'rgba(255,255,255,0.85)',
        fontSize: 20,
        opacity: now > 0 ? 1 : 0,
      }}
    >
      {text}
    </div>
  );
}
