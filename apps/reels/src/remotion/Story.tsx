import { AbsoluteFill, interpolate } from 'remotion';
import { clipOf, type Track } from '../track.ts';
import { SAFE } from '../video.ts';
import { captions } from '../voice.ts';
import type { ReelProps } from './Card.tsx';
import { BODY_FONT, HOOK_FONT, INK, usePop, useSeconds, Voice } from './common.tsx';

/** Each beat gets its own color so every cut is felt. */
const HUES = [205, 330, 25, 160, 265, 45, 190, 350];

/** B. Story: a big emoji scene per beat and one-or-two-word captions in time with the voice. */
export function Story({ script, track }: ReelProps) {
  const t = useSeconds();
  const hook = clipOf(track, 'hook')!;
  const outro = clipOf(track, 'outro')!;
  const beats = [
    { key: 'hook', emoji: '👀', c: hook },
    ...script.lines.map((l, i) => ({
      key: `line${i}`,
      emoji: l.emoji ?? '💬',
      c: clipOf(track, `line${i}`)!,
    })),
    { key: 'outro', emoji: '🤔', c: outro },
  ];
  const now = beats.findLast((b) => t >= b.c.start - 0.05) ?? beats[0]!;
  const index = beats.indexOf(now);
  const hue = HUES[index % HUES.length]!;
  const since = t - now.c.start;
  // A quick punch-in on every cut, then a slow drift.
  const zoom = 1.08 - 0.08 * Math.min(1, since / 0.35) + 0.04 * Math.min(1, since / 4);

  return (
    <AbsoluteFill style={{ fontFamily: BODY_FONT, color: INK.white, background: '#0b0b0f' }}>
      <AbsoluteFill
        style={{
          transform: `scale(${zoom})`,
          background: `radial-gradient(80% 60% at 50% 35%, hsl(${hue} 70% 42%), hsl(${(hue + 30) % 360} 60% 14%) 70%, #07070a)`,
        }}
      >
        <Scene emoji={now.emoji} at={now.c.start} hue={hue} />
      </AbsoluteFill>
      {/* Bottom fade so captions always sit on dark */}
      <AbsoluteFill
        style={{ background: 'linear-gradient(to bottom, transparent 45%, rgba(0,0,0,0.55) 75%)' }}
      />

      <Label text={script.sources.length >= 2 ? '오늘 커뮤 화제 썰' : '오늘의 썰'} />

      {now.key === 'outro' ? (
        <Question text={script.outro.show} at={outro.start} />
      ) : (
        <Caption beat={now.c} mark={now.key === 'hook' ? script.hook.highlight : ''} />
      )}
      <Voice track={track} />
    </AbsoluteFill>
  );
}

function Scene({ emoji, at, hue }: { emoji: string; at: number; hue: number }) {
  const pop = usePop(at, 9);
  const t = useSeconds();
  const float = Math.sin((t - at) * 2.2) * 14;
  return (
    <AbsoluteFill style={{ alignItems: 'center', top: 380 }}>
      <div
        style={{
          width: 560,
          height: 560,
          borderRadius: '50%',
          background: `hsl(${hue} 90% 70% / 0.18)`,
          position: 'absolute',
          top: 40,
          transform: `scale(${0.6 + 0.4 * pop})`,
        }}
      />
      <div
        style={{
          fontSize: 400,
          lineHeight: 1,
          marginTop: 120,
          transform: `translateY(${float}px) scale(${pop}) rotate(${(1 - pop) * 25}deg)`,
          filter: 'drop-shadow(0 30px 40px rgba(0,0,0,0.45))',
        }}
      >
        {emoji}
      </div>
    </AbsoluteFill>
  );
}

function Label({ text }: { text: string }) {
  const pop = usePop(0, 12);
  return (
    <div
      style={{ position: 'absolute', top: SAFE.top - 30, left: 0, right: 0, textAlign: 'center' }}
    >
      <span
        style={{
          display: 'inline-block',
          padding: '14px 30px',
          borderRadius: 18,
          background: 'rgba(0,0,0,0.72)',
          fontSize: 42,
          fontWeight: 900,
          transform: `scale(${pop})`,
        }}
      >
        {text}
      </span>
    </div>
  );
}

const STROKE = {
  WebkitTextStroke: '14px #000',
  paintOrder: 'stroke fill',
} as const;

/** The caption being said right now: one or two words, big, popping in on every change. */
function Caption({ beat, mark }: { beat: Track['clips'][number]; mark: string }) {
  const t = useSeconds() - beat.start;
  const list = captions(beat.words, 7);
  const cur = list.findLast((c) => t >= c.start - 0.03) ?? list[0];
  const pop = usePop(beat.start + (cur?.start ?? 0), 10);
  if (!cur) return null;
  const marked =
    mark !== '' && cur.text.split(' ').some((w) => mark.includes(w.replace(/[?!.,]/g, '')));
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.left,
        right: SAFE.right - 100,
        top: 1150,
        textAlign: 'center',
        fontFamily: HOOK_FONT,
        fontSize: 132,
        lineHeight: 1.1,
        wordBreak: 'keep-all',
        color: marked ? INK.yellow : INK.white,
        transform: `scale(${interpolate(pop, [0, 1], [0.7, 1])})`,
        ...STROKE,
      }}
    >
      {cur.text}
    </div>
  );
}

function Question({ text, at }: { text: string; at: number }) {
  const pop = usePop(at, 11);
  const t = useSeconds();
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.left,
        right: SAFE.right - 100,
        top: 1080,
        textAlign: 'center',
        transform: `scale(${0.8 + 0.2 * pop})`,
        opacity: pop,
      }}
    >
      <div
        style={{
          fontFamily: HOOK_FONT,
          fontSize: 104,
          lineHeight: 1.15,
          wordBreak: 'keep-all',
          ...STROKE,
        }}
      >
        {text}
      </div>
      <div
        style={{
          display: 'inline-block',
          marginTop: 40,
          padding: '18px 34px',
          borderRadius: 99,
          background: INK.yellow,
          color: '#15151a',
          fontSize: 44,
          fontWeight: 900,
          transform: `translateY(${Math.sin((t - at) * 5) * 8}px)`,
        }}
      >
        댓글로 알려 주세요 👇
      </div>
    </div>
  );
}
