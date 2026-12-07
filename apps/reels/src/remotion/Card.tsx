import type { CSSProperties } from 'react';
import { AbsoluteFill } from 'remotion';
import type { Photos } from '../photos.ts';
import { commentThread, type ThreadComment } from '../comments.ts';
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
  // The comment thread carries its own "댓글" header, so no caption under it (#295).
  const caption = line ? (line.show ?? line.say) : '';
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
      {inReactions && (
        <Thread
          comments={commentThread(script.reactions ?? [], script.title)}
          starts={reactions.map((r) => r.c.start)}
          now={clip.start}
          top={middle.top}
        />
      )}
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

/**
 * What people said, drawn like a captured comment thread pasted on the reel (#295).
 * Our own summaries under generic nicknames: nothing is copied from a site, and no like counts.
 */
function Thread({
  comments,
  starts,
  now,
  top,
}: {
  comments: ThreadComment[];
  starts: number[];
  now: number;
  top: number;
}) {
  const panel = usePop(starts[0] ?? now, 14);
  return (
    <div
      style={{
        position: 'absolute',
        top: top + 40,
        left: SAFE.left - 10,
        width: W + 20,
        padding: '22px 30px 10px',
        borderRadius: 28,
        background: '#ffffff',
        color: '#15151a',
        boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
        transform: `rotate(-1.2deg) scale(${0.92 + 0.08 * panel})`,
        opacity: panel,
      }}
    >
      <div
        style={{
          fontSize: 30,
          fontWeight: 800,
          paddingBottom: 14,
          borderBottom: '2px solid #ececf0',
        }}
      >
        댓글
      </div>
      {comments.map((c, i) =>
        (starts[i] ?? Infinity) <= now ? <ThreadRow key={i} c={c} at={starts[i]!} /> : null,
      )}
    </div>
  );
}

function ThreadRow({ c, at }: { c: ThreadComment; at: number }) {
  const pop = usePop(at, 12);
  return (
    <div
      style={{
        display: 'flex',
        gap: 20,
        padding: '20px 0',
        borderBottom: '2px solid #ececf0',
        transform: `translateY(${(1 - pop) * 40}px)`,
        opacity: pop,
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          flex: 'none',
          borderRadius: '50%',
          background: c.avatar,
          color: '#ffffff',
          display: 'grid',
          placeItems: 'center',
          fontSize: 30,
          fontWeight: 800,
        }}
      >
        {c.nick.slice(0, 1)}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 28 }}>
          <span style={{ fontWeight: 800 }}>{c.nick}</span>
          <span style={{ color: '#6b6b76', marginLeft: 12 }}>{c.ago}</span>
        </div>
        <div
          style={{
            marginTop: 6,
            fontSize: 44,
            fontWeight: 700,
            lineHeight: 1.35,
            wordBreak: 'keep-all',
          }}
        >
          {c.text}
        </div>
        <div style={{ marginTop: 8, fontSize: 24, color: '#6b6b76' }}>답글 달기 · 공감</div>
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
