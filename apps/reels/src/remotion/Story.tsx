import { AbsoluteFill, interpolate } from 'remotion';
import { clipOf, type Track } from '../track.ts';
import { SAFE } from '../video.ts';
import { captions } from '../voice.ts';
import type { ReelProps } from './Card.tsx';
import {
  BODY_FONT,
  CommentPill,
  HOOK_FONT,
  INK,
  PhotoView,
  useBeat,
  usePhoto,
  usePop,
  useSeconds,
  Voice,
} from './common.tsx';

/** B. Story: a full-screen photo per beat and one-or-two-word captions in time with the voice. */
export function Story({ script, track, photos }: ReelProps) {
  const { key, clip } = useBeat(script, track);
  const { photo, at } = usePhoto(script, track, photos);
  const outro = clipOf(track, 'outro')!;

  return (
    <AbsoluteFill style={{ fontFamily: BODY_FONT, color: INK.white, background: '#000' }}>
      <PhotoView photo={photo} at={at} style={{ inset: 0 }} dim={key === 'outro' ? 0.5 : 0.1} />
      {/* Dark bottom so captions always sit on dark, whatever the photo */}
      <AbsoluteFill
        style={{
          background: 'linear-gradient(to bottom, transparent 40%, rgba(0,0,0,0.65) 78%)',
        }}
      />
      {key === 'outro' ? (
        <Question text={script.outro.show} at={outro.start} />
      ) : (
        <Caption beat={clip} mark={key === 'hook' ? script.hook.highlight : ''} />
      )}
      <Voice track={track} />
    </AbsoluteFill>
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
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.left,
        right: SAFE.right - 100,
        top: 1020,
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
          marginBottom: 40,
          ...STROKE,
        }}
      >
        {text}
      </div>
      <CommentPill at={at + 0.2} />
    </div>
  );
}
