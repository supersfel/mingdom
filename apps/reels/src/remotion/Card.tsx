import type { CSSProperties } from 'react';
import { AbsoluteFill } from 'remotion';
import type { Photos } from '../photos.ts';
import type { Script } from '../script.ts';
import { pickTheme, type Layout, type Theme } from '../theme.ts';
import { clipOf, type Track } from '../track.ts';
import { SAFE } from '../video.ts';
import {
  FONT,
  CommentPill,
  HOOK,
  INK,
  Marked,
  PhotoView,
  STROKE,
  beatsOf,
  entryStyle,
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

/** Where things sit, per layout (#296: not every reel the same frame). */
const FRAMES: Record<
  Layout,
  {
    titleTop: number;
    titleSize: number;
    titleAlign: 'center' | 'left';
    photoTop: number;
    photoHeight: number;
    captionTop: number;
    /** Base darkening of the photo (the full layout writes on top of it). */
    dim: number;
  }
> = {
  classic: {
    titleTop: SAFE.top,
    titleSize: 100,
    titleAlign: 'center',
    photoTop: 500,
    photoHeight: 780,
    captionTop: 1320,
    dim: 0,
  },
  split: {
    titleTop: SAFE.top,
    titleSize: 86,
    titleAlign: 'left',
    photoTop: 450,
    photoHeight: 900,
    captionTop: 1390,
    dim: 0,
  },
  full: {
    titleTop: SAFE.top,
    titleSize: 84,
    titleAlign: 'center',
    photoTop: 0,
    photoHeight: 1920,
    captionTop: 1180,
    dim: 0.42,
  },
};
/** Kept for the other formats: the classic frame. */
export const FRAME = FRAMES.classic;
const W = 1080 - SAFE.left - SAFE.right;

/** A. Issue card: what happened, what people said, a question. */
export function Card({ script, track, photos }: ReelProps) {
  const theme = pickTheme(script.title);
  const frame = FRAMES[theme.layout];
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
  // Where comments, the vote and the question go: over the photo, or mid-screen on the full layout.
  const middle =
    theme.layout === 'full'
      ? { top: 480, height: 1000 }
      : { top: frame.photoTop, height: frame.photoHeight };

  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: INK.white, background: theme.background }}>
      <PhotoView
        photo={photo}
        at={at}
        beats={beatsOf(track)}
        dim={inOutro || inVote ? 0.65 : inReactions ? 0.5 : frame.dim}
        style={{ top: frame.photoTop, left: 0, width: 1080, height: frame.photoHeight }}
      />
      <Title text={script.hook.text} mark={script.hook.highlight} theme={theme} />
      {inReactions &&
        reactions
          .filter((r) => r.c.start <= clip.start)
          .map((r, i) => (
            <Comment key={i} text={r.text} at={r.c.start} index={i} top={middle.top} />
          ))}
      {inOutro ? (
        <Question text={script.outro.show} at={outro.start} theme={theme} {...middle} />
      ) : inVote ? (
        <VoteScene
          {...script.vote!}
          accent={theme.accent}
          at={clip.start}
          style={{ top: middle.top + 30, height: middle.height + 200, left: SAFE.left, width: W }}
        />
      ) : (
        caption && (
          <Caption key={key} text={caption} mark={line?.mark ?? ''} at={clip.start} theme={theme} />
        )
      )}
      <Voice track={track} />
    </AbsoluteFill>
  );
}

/** The title stays put for the whole reel, like a hand-made issue short. */
export function Title({
  text,
  mark,
  theme = pickTheme(''),
}: {
  text: string;
  mark: string;
  theme?: Theme;
}) {
  const frame = FRAMES[theme.layout];
  const pop = usePop(0, 12);
  const boxed = theme.layout === 'full';
  return (
    <div
      style={{
        position: 'absolute',
        top: frame.titleTop,
        left: SAFE.left,
        width: W,
        textAlign: frame.titleAlign,
        ...HOOK,
        fontSize: frame.titleSize,
        lineHeight: 1.2,
        wordBreak: 'keep-all',
        ...entryStyle(theme.entry, pop),
      }}
    >
      <span
        style={
          boxed
            ? {
                background: theme.accent,
                color: '#15151a',
                padding: '6px 18px',
                borderRadius: 18,
                boxDecorationBreak: 'clone',
                WebkitBoxDecorationBreak: 'clone',
              }
            : undefined
        }
      >
        <Marked
          text={text}
          mark={mark}
          accent={theme.accent}
          markStyle={boxed ? { background: '#ffffff', borderRadius: 10 } : undefined}
        />
      </span>
    </div>
  );
}

function Caption({
  text,
  mark,
  at,
  theme,
}: {
  text: string;
  mark: string;
  at: number;
  theme: Theme;
}) {
  const pop = usePop(at, 16);
  const frame = FRAMES[theme.layout];
  const look: Record<Theme['caption'], CSSProperties> = {
    plain: theme.layout === 'full' ? { ...STROKE } : {},
    box: {
      display: 'inline',
      background: theme.accent,
      color: '#15151a',
      padding: '8px 22px',
      borderRadius: 20,
      boxDecorationBreak: 'clone',
      WebkitBoxDecorationBreak: 'clone',
    },
    tilt: {
      display: 'inline-block',
      background: '#ffffff',
      color: '#15151a',
      padding: '16px 30px',
      borderRadius: 22,
      transform: 'rotate(-2deg)',
      boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
    },
  };
  const onLight = theme.caption !== 'plain';
  return (
    <div
      style={{
        position: 'absolute',
        top: frame.captionTop,
        left: SAFE.left,
        width: W,
        textAlign: 'center',
        ...HOOK,
        fontSize: 72,
        lineHeight: 1.4,
        wordBreak: 'keep-all',
        ...entryStyle(theme.entry, pop),
      }}
    >
      <span style={look[theme.caption]}>
        <Marked
          text={text}
          mark={mark}
          accent={theme.accent}
          markStyle={
            onLight
              ? { boxShadow: 'inset 0 -0.38em 0 rgba(255,255,255,0.75)', color: '#15151a' }
              : undefined
          }
        />
      </span>
    </div>
  );
}

/** A plain anonymous comment, in our own words (never copied from a site). */
function Comment({
  text,
  at,
  index,
  top,
}: {
  text: string;
  at: number;
  index: number;
  top: number;
}) {
  const pop = usePop(at, 12);
  const right = index % 2 === 1;
  return (
    <div
      style={{
        position: 'absolute',
        top: top + 70 + index * 230,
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
      <div style={{ fontSize: 28, fontWeight: 700, color: '#5b5b66', marginBottom: 6 }}>ㅇㅇ</div>
      <div style={{ fontSize: 44, fontWeight: 700, lineHeight: 1.35, wordBreak: 'keep-all' }}>
        {text}
      </div>
    </div>
  );
}

function Question({
  text,
  at,
  theme,
  top,
  height,
}: {
  text: string;
  at: number;
  theme: Theme;
  top: number;
  height: number;
}) {
  const pop = usePop(at, 11);
  const t = useSeconds();
  if (t < at - 0.05) return null;
  return (
    <div
      style={{
        position: 'absolute',
        top,
        height,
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
          ...STROKE,
          fontSize: 104,
          lineHeight: 1.18,
          wordBreak: 'keep-all',
          ...entryStyle(theme.entry, pop),
        }}
      >
        {text}
      </div>
      <CommentPill at={at + 0.2} accent={theme.accent} />
    </div>
  );
}
