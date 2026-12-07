import { AbsoluteFill } from 'remotion';
import type { Photos } from '../photos.ts';
import type { Script } from '../script.ts';
import { clipOf, type Track } from '../track.ts';
import { SAFE } from '../video.ts';
import {
  FONT,
  CommentPill,
  HOOK,
  INK,
  Marked,
  PhotoView,
  useBeat,
  usePhoto,
  usePop,
  useSeconds,
  Voice,
  VoteScene,
} from './common.tsx';

export type ReelProps = {
  script: Script;
  track: Track;
  photos: Photos;
};

/** The usual issue-shorts frame: fixed title on top, photo in the middle, one caption below. */
export const FRAME = {
  titleTop: SAFE.top,
  photoTop: 500,
  photoHeight: 780,
  captionTop: 1320,
} as const;
const W = 1080 - SAFE.left - SAFE.right;

/** A. Issue card: what happened, what people said, a question. */
export function Card({ script, track, photos }: ReelProps) {
  const { key, clip } = useBeat(script, track);
  const { photo, at } = usePhoto(script, track, photos);
  const outro = clipOf(track, 'outro')!;
  const reactions = (script.reactions ?? []).map((r, i) => ({
    text: r.text,
    c: clipOf(track, `reaction${i}`)!,
  }));
  const inReactions = key.startsWith('reaction');
  const inOutro = key === 'outro';
  const inVote = key === 'vote' && script.vote !== undefined;
  const line = key.startsWith('line') ? script.lines[Number(key.slice(4))] : undefined;
  const caption = line ? (line.show ?? line.say) : inReactions ? '댓글 반응은?' : '';

  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: INK.white, background: '#000' }}>
      <Title text={script.hook.text} mark={script.hook.highlight} />
      <PhotoView
        photo={photo}
        at={at}
        dim={inOutro || inVote ? 0.65 : inReactions ? 0.5 : 0}
        style={{ top: FRAME.photoTop, left: 0, width: 1080, height: FRAME.photoHeight }}
      />
      {inReactions &&
        reactions
          .filter((r) => r.c.start <= clip.start)
          .map((r, i) => <Comment key={i} text={r.text} at={r.c.start} index={i} />)}
      {inOutro ? (
        <Question text={script.outro.show} at={outro.start} />
      ) : inVote ? (
        <VoteScene
          {...script.vote!}
          at={clip.start}
          style={{
            top: FRAME.photoTop + 30,
            height: FRAME.photoHeight + 200,
            left: SAFE.left,
            width: W,
          }}
        />
      ) : (
        caption && <Caption key={key} text={caption} mark={line?.mark ?? ''} at={clip.start} />
      )}
      <Voice track={track} />
    </AbsoluteFill>
  );
}

/** The title stays put for the whole reel, like a hand-made issue short. */
export function Title({ text, mark }: { text: string; mark: string }) {
  const pop = usePop(0, 12);
  return (
    <div
      style={{
        position: 'absolute',
        top: FRAME.titleTop,
        left: SAFE.left,
        width: W,
        textAlign: 'center',
        ...HOOK,
        fontSize: 100,
        lineHeight: 1.2,
        wordBreak: 'keep-all',
        transform: `scale(${0.9 + 0.1 * pop})`,
        opacity: pop,
      }}
    >
      <Marked text={text} mark={mark} />
    </div>
  );
}

function Caption({ text, mark, at }: { text: string; mark: string; at: number }) {
  const pop = usePop(at, 14);
  return (
    <div
      style={{
        position: 'absolute',
        top: FRAME.captionTop,
        left: SAFE.left,
        width: W,
        textAlign: 'center',
        ...HOOK,
        fontSize: 72,
        lineHeight: 1.3,
        wordBreak: 'keep-all',
        transform: `scale(${0.92 + 0.08 * pop})`,
        opacity: Math.min(1, pop * 1.5),
      }}
    >
      <Marked text={text} mark={mark} />
    </div>
  );
}

/** A plain anonymous comment, in our own words (never copied from a site). */
function Comment({ text, at, index }: { text: string; at: number; index: number }) {
  const pop = usePop(at, 12);
  const right = index % 2 === 1;
  return (
    <div
      style={{
        position: 'absolute',
        top: FRAME.photoTop + 70 + index * 230,
        left: right ? SAFE.left + 80 : SAFE.left,
        width: W - 80,
        padding: '24px 30px',
        borderRadius: 26,
        background: '#ffffff',
        color: '#15151a',
        boxShadow: '0 16px 40px rgba(0,0,0,0.5)',
        transform: `rotate(${right ? 1.2 : -1.2}deg) translateY(${(1 - pop) * 60}px)`,
        opacity: pop,
      }}
    >
      <div style={{ fontSize: 28, fontWeight: 700, color: '#6b6b75', marginBottom: 6 }}>ㅇㅇ</div>
      <div style={{ fontSize: 44, fontWeight: 700, lineHeight: 1.35, wordBreak: 'keep-all' }}>
        {text}
      </div>
    </div>
  );
}

function Question({ text, at }: { text: string; at: number }) {
  const pop = usePop(at, 11);
  const t = useSeconds();
  if (t < at - 0.05) return null;
  return (
    <div
      style={{
        position: 'absolute',
        top: FRAME.photoTop,
        height: FRAME.photoHeight,
        left: SAFE.left,
        width: W,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 50,
        textAlign: 'center',
      }}
    >
      <div
        style={{
          ...HOOK,
          fontSize: 104,
          lineHeight: 1.18,
          wordBreak: 'keep-all',
          transform: `scale(${0.85 + 0.15 * pop})`,
          opacity: pop,
        }}
      >
        {text}
      </div>
      <CommentPill at={at + 0.2} />
    </div>
  );
}
