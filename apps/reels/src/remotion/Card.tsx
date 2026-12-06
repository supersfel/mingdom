import { AbsoluteFill, interpolate } from 'remotion';
import type { Script } from '../script.ts';
import { clipOf, type Track } from '../track.ts';
import { SAFE } from '../video.ts';
import {
  Backdrop,
  BODY_FONT,
  HOOK_FONT,
  INK,
  Spoken,
  useInOut,
  usePop,
  useSeconds,
  Voice,
} from './common.tsx';

export type ReelProps = {
  script: Script;
  track: Track;
};

const W = 1080 - SAFE.left - SAFE.right;

/** A. Issue card: a big hook that becomes the title, one statement per line, reaction bubbles, a question. */
export function Card({ script, track }: ReelProps) {
  const t = useSeconds();
  const hook = clipOf(track, 'hook')!;
  const outro = clipOf(track, 'outro')!;
  const lines = script.lines.map((l, i) => ({ l, c: clipOf(track, `line${i}`)! }));
  const reactions = (script.reactions ?? []).map((r, i) => ({
    r,
    c: clipOf(track, `reaction${i}`)!,
  }));
  const firstReaction = reactions[0]?.c.start ?? outro.start;

  // The hook starts huge in the middle, then shrinks into a title at the top while the story goes on.
  const settle = interpolate(t, [hook.end - 0.1, hook.end + 0.35], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const hookOut = interpolate(t, [outro.start - 0.2, outro.start + 0.2], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // A slow push-in that restarts at every beat keeps the frame moving.
  const beat =
    [hook, ...lines.map((x) => x.c), ...reactions.map((x) => x.c), outro].findLast(
      (c) => t >= c.start,
    ) ?? hook;
  const push = 1 + 0.035 * Math.min(1, (t - beat.start) / 3);
  const tagPop = usePop(0.05);

  return (
    <AbsoluteFill style={{ fontFamily: BODY_FONT, color: INK.white }}>
      <Backdrop hue={345} />
      <AbsoluteFill style={{ transform: `scale(${push})` }}>
        {/* Tag */}
        <div
          style={{
            position: 'absolute',
            top: SAFE.top - 20,
            left: SAFE.left,
            padding: '12px 26px',
            borderRadius: 18,
            background: INK.pink,
            fontSize: 40,
            fontWeight: 900,
            transform: `scale(${tagPop})`,
            transformOrigin: 'left center',
            opacity: hookOut,
          }}
        >
          {script.sources.length >= 2 ? `커뮤 ${script.sources.length}곳 동시 화제` : '오늘의 이슈'}
        </div>

        {/* Hook → title */}
        <div
          style={{
            position: 'absolute',
            left: SAFE.left,
            width: W,
            top: interpolate(settle, [0, 1], [620, SAFE.top + 70]),
            fontFamily: HOOK_FONT,
            fontSize: interpolate(settle, [0, 1], [118, 70]),
            lineHeight: 1.18,
            letterSpacing: -1,
            opacity: hookOut,
            textShadow: '0 6px 24px rgba(0,0,0,0.45)',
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

        {/* One statement per line */}
        {lines.map(({ l, c }, i) => {
          const next = lines[i + 1]?.c.start ?? firstReaction;
          return (
            <Statement
              key={i}
              text={l.show ?? l.say}
              emoji={l.emoji}
              words={c.words}
              from={c.start}
              to={next}
            />
          );
        })}

        {/* Reactions pile up as they are read */}
        {reactions.length > 0 && <Reactions items={reactions} until={outro.start} />}

        {/* Question */}
        <Outro text={script.outro.show} from={outro.start} words={outro.words} />

        <div
          style={{
            position: 'absolute',
            left: SAFE.left,
            bottom: SAFE.bottom - 70,
            fontSize: 28,
            color: INK.dim,
            opacity: hookOut,
          }}
        >
          {`${script.sources.join(' · ')} 반응 요약`}
        </div>
      </AbsoluteFill>
      <Voice track={track} />
    </AbsoluteFill>
  );
}

function Statement({
  text,
  emoji,
  words,
  from,
  to,
}: {
  emoji?: string | undefined;
  text: string;
  words: Track['clips'][number]['words'];
  from: number;
  to: number;
}) {
  const io = useInOut(from, to);
  const pop = usePop(from + 0.05, 10);
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.left,
        width: W,
        top: 640,
        fontSize: 104,
        fontWeight: 900,
        lineHeight: 1.22,
        letterSpacing: -1.5,
        ...io,
      }}
    >
      {emoji && (
        <div
          style={{
            fontSize: 170,
            marginBottom: 30,
            transform: `scale(${pop}) rotate(${(1 - pop) * -20}deg)`,
            transformOrigin: 'left bottom',
          }}
        >
          {emoji}
        </div>
      )}
      <Spoken words={words} text={text} at={from} />
    </div>
  );
}

function Reactions({
  items,
  until,
}: {
  items: { r: { text: string }; c: Track['clips'][number] }[];
  until: number;
}) {
  const t = useSeconds();
  const label = useInOut(items[0]!.c.start - 0.1, until);
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          top: 700,
          fontSize: 36,
          fontWeight: 700,
          color: INK.dim,
          ...label,
        }}
      >
        사람들 반응은?
      </div>
      {items.map(({ r, c }, i) => (
        <Bubble
          key={i}
          text={r.text}
          at={c.start}
          until={until}
          index={i}
          active={t >= c.start && t < (items[i + 1]?.c.start ?? until)}
        />
      ))}
    </>
  );
}

function Bubble({
  text,
  at,
  until,
  index,
  active,
}: {
  text: string;
  at: number;
  until: number;
  index: number;
  active: boolean;
}) {
  const pop = usePop(at, 12);
  const t = useSeconds();
  const out = interpolate(t, [until - 0.2, until], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const right = index % 2 === 1;
  return (
    <div
      style={{
        position: 'absolute',
        top: 780 + index * 230,
        left: right ? SAFE.left + 90 : SAFE.left,
        width: W - 90,
        padding: '30px 36px',
        borderRadius: 40,
        borderBottomLeftRadius: right ? 40 : 10,
        borderBottomRightRadius: right ? 10 : 40,
        background: '#ffffff',
        color: '#15151a',
        fontSize: 46,
        fontWeight: 700,
        lineHeight: 1.32,
        boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
        transform: `translateX(${(1 - pop) * (right ? 120 : -120)}px) scale(${0.9 + 0.1 * pop})`,
        opacity: Math.min(pop, out) * (active ? 1 : 0.82),
      }}
    >
      {text}
    </div>
  );
}

function Outro({
  text,
  from,
  words,
}: {
  text: string;
  from: number;
  words: Track['clips'][number]['words'];
}) {
  const pop = usePop(from, 11);
  const t = useSeconds();
  const bob = Math.sin((t - from) * 5) * 8;
  if (t < from - 0.05) return null;
  return (
    <AbsoluteFill
      style={{
        justifyContent: 'center',
        alignItems: 'flex-start',
        paddingLeft: SAFE.left,
        paddingRight: SAFE.right,
      }}
    >
      <div
        style={{
          fontFamily: HOOK_FONT,
          fontSize: 110,
          lineHeight: 1.18,
          transform: `scale(${0.85 + 0.15 * pop})`,
          opacity: pop,
        }}
      >
        <Spoken words={words} text={text} at={from} />
      </div>
      <div
        style={{
          marginTop: 50,
          padding: '18px 34px',
          borderRadius: 99,
          background: INK.yellow,
          color: '#15151a',
          fontSize: 44,
          fontWeight: 900,
          transform: `translateY(${bob}px)`,
          opacity: pop,
        }}
      >
        댓글로 알려 주세요 👇
      </div>
    </AbsoluteFill>
  );
}
