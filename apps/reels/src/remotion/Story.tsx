import { AbsoluteFill, interpolate } from 'remotion';
import { beatLook, pickTheme, type Theme } from '../theme.ts';
import { clipOf, type Track } from '../track.ts';
import { SAFE } from '../video.ts';
import { captions } from '../voice.ts';
import type { ReelProps } from './Card.tsx';
import {
  FONT,
  CommentPill,
  HOOK,
  INK,
  PhotoView,
  PostCapture,
  STROKE,
  beatsOf,
  useBeat,
  usePhoto,
  usePop,
  useSeconds,
  Voice,
  VoteScene,
} from './common.tsx';

/** B. Story: a full-screen photo per beat and one-or-two-word captions in time with the voice. */
export function Story({ script, track, photos }: ReelProps) {
  const { key, clip } = useBeat(script, track);
  const { photo, at } = usePhoto(script, track, photos);
  const outro = clipOf(track, 'outro')!;
  const line = key.startsWith('line') ? script.lines[Number(key.slice(4))] : undefined;
  const mark = key === 'hook' ? script.hook.highlight : (line?.mark ?? '');
  const theme = pickTheme(script.title);

  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: INK.white, background: theme.background }}>
      <PhotoView
        photo={photo}
        at={at}
        beats={beatsOf(track)}
        style={{ inset: 0 }}
        dim={key === 'outro' || key === 'vote' || key === 'post' ? 0.55 : 0.1}
      />
      {/* Dark bottom so captions always sit on dark, whatever the photo */}
      <AbsoluteFill
        style={{
          background: 'linear-gradient(to bottom, transparent 40%, rgba(0,0,0,0.65) 78%)',
        }}
      />
      {key === 'post' && script.post ? (
        <PostCapture
          post={script.post}
          at={clip.start}
          tilt={-1.2}
          style={{ top: 520, left: SAFE.left - 10, right: SAFE.right - 90 }}
        />
      ) : key === 'outro' ? (
        <Question text={script.outro.show} at={outro.start} accent={theme.accent} />
      ) : key === 'vote' && script.vote ? (
        <VoteScene
          {...script.vote}
          accent={theme.accent}
          at={clip.start}
          style={{ top: SAFE.top + 100, bottom: SAFE.bottom, left: SAFE.left, right: SAFE.right }}
        />
      ) : (
        <Caption beat={clip} mark={mark} theme={theme} />
      )}
      <Voice track={track} />
    </AbsoluteFill>
  );
}

/** The caption being said right now: one or two words, big, popping in on every change. */
function Caption({
  beat,
  mark,
  theme,
}: {
  beat: Track['clips'][number];
  mark: string;
  theme: Theme;
}) {
  const t = useSeconds() - beat.start;
  const list = captions(beat.words, 7);
  const cur = list.findLast((c) => t >= c.start - 0.03) ?? list[0];
  const pop = usePop(beat.start + (cur?.start ?? 0), 10);
  if (!cur) return null;
  // Each caption chunk leans and sits a little differently (#300).
  const look = beatLook(theme, beat.key + cur.start.toFixed(2));
  const marked =
    mark !== '' && cur.text.split(' ').some((w) => mark.includes(w.replace(/[?!.,]/g, '')));
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.left,
        right: SAFE.right - 100,
        top: theme.storyCaptionTop,
        textAlign: 'center',
        ...HOOK,
        fontSize: 132,
        lineHeight: 1.1,
        wordBreak: 'keep-all',
        color: marked ? theme.accent : INK.white,
        transform: `translateY(${look.tilt * 12}px) rotate(${look.tilt / 1.5}deg) scale(${interpolate(pop, [0, 1], [0.7, 1])})`,
        ...STROKE,
      }}
    >
      {cur.text}
    </div>
  );
}

function Question({ text, at, accent }: { text: string; at: number; accent: string }) {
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
          ...HOOK,
          fontSize: 104,
          lineHeight: 1.15,
          wordBreak: 'keep-all',
          marginBottom: 40,
          ...STROKE,
        }}
      >
        {text}
      </div>
      <CommentPill at={at + 0.2} accent={accent} />
    </div>
  );
}
