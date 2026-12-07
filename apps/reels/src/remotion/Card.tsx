import type { CSSProperties } from 'react';
import { AbsoluteFill } from 'remotion';
import type { Photos } from '../photos.ts';
import { commentThread, type ThreadComment } from '../comments.ts';
import type { Script } from '../script.ts';
import { beatLook, ON_ACCENT, pickTheme, type BeatLook, type Theme } from '../theme.ts';
import { clipOf, type Track } from '../track.ts';
import { SAFE } from '../video.ts';
import {
  FONT,
  CommentPill,
  HOOK,
  INK,
  Marked,
  PhotoView,
  PostCapture,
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

/** The fixed list frame TOP3 still uses for its rows. */
export const FRAME = {
  titleTop: SAFE.top,
  photoTop: 500,
  photoHeight: 780,
  captionTop: 1320,
} as const;
const W = 1080 - SAFE.left - SAFE.right;

/** A. Issue card: what happened, what people said, a question. Every number comes from the reel's theme (#300). */
export function Card({ script, track, photos }: ReelProps) {
  const theme = pickTheme(script.title);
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
  const look = beatLook(theme, key);
  // Where comments, the vote and the question go: over the photo, or mid-screen when it fills the screen.
  const middle = theme.full
    ? { top: 480, height: 1000 }
    : { top: theme.photoTop, height: theme.photoHeight };

  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: INK.white, background: theme.background }}>
      <PhotoView
        photo={photo}
        at={at}
        beats={beatsOf(track)}
        strength={look.punch}
        dim={inOutro || inVote ? 0.65 : inReactions || key === 'post' ? 0.5 : theme.dim}
        style={{ top: theme.photoTop, left: 0, width: 1080, height: theme.photoHeight }}
      />
      <Title text={script.hook.text} mark={script.hook.highlight} theme={theme} />
      {key === 'post' && script.post && (
        <PostCapture
          post={script.post}
          at={clip.start}
          tilt={look.tilt / 2}
          style={{ top: middle.top + 40, left: SAFE.left - 10, width: W + 20 }}
        />
      )}
      {inReactions && (
        <Thread
          comments={commentThread(script.reactions ?? [], script.title)}
          starts={reactions.map((r) => r.c.start)}
          now={clip.start}
          top={middle.top}
          tilt={look.tilt / 2}
        />
      )}
      {inOutro ? (
        <Question text={script.outro.show} at={outro.start} theme={theme} look={look} {...middle} />
      ) : inVote ? (
        <VoteScene
          {...script.vote!}
          accent={theme.accent}
          at={clip.start}
          style={{ top: middle.top + 30, height: middle.height + 200, left: SAFE.left, width: W }}
        />
      ) : (
        caption && (
          <Caption
            key={key}
            text={caption}
            mark={line?.mark ?? ''}
            at={clip.start}
            theme={theme}
            look={look}
          />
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
  const pop = usePop(0, 12);
  const look = beatLook(theme, 'title');
  // On a full-screen photo the title needs a solid backing to stay readable.
  const boxed = theme.full;
  return (
    <div
      style={{
        position: 'absolute',
        top: SAFE.top,
        left: SAFE.left,
        width: W,
        textAlign: theme.titleAlign,
        ...HOOK,
        fontSize: theme.titleSize,
        lineHeight: 1.2,
        wordBreak: 'keep-all',
        rotate: `${theme.titleTilt}deg`,
        ...entryStyle(look.entry, pop, look.side),
      }}
    >
      <span
        style={
          boxed
            ? {
                background: theme.accent,
                color: ON_ACCENT,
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
  look,
}: {
  text: string;
  mark: string;
  at: number;
  theme: Theme;
  look: BeatLook;
}) {
  const pop = usePop(at, 16);
  const styles: Record<BeatLook['caption'], CSSProperties> = {
    plain: theme.full ? { ...STROKE } : {},
    box: {
      display: 'inline',
      background: theme.accent,
      color: ON_ACCENT,
      padding: '8px 22px',
      borderRadius: 20,
      boxDecorationBreak: 'clone',
      WebkitBoxDecorationBreak: 'clone',
    },
    tilt: {
      display: 'inline-block',
      background: '#ffffff',
      color: ON_ACCENT,
      padding: '16px 30px',
      borderRadius: 22,
      transform: `rotate(${look.tilt}deg)`,
      boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
    },
    under: {
      ...STROKE,
      textDecoration: 'underline',
      textDecorationColor: theme.accent,
      textDecorationThickness: 12,
      textUnderlineOffset: 14,
    },
  };
  const onLight = look.caption === 'box' || look.caption === 'tilt';
  return (
    <div
      style={{
        position: 'absolute',
        top: theme.captionTop,
        left: SAFE.left,
        width: W,
        textAlign: 'center',
        ...HOOK,
        fontSize: 72,
        lineHeight: 1.4,
        wordBreak: 'keep-all',
        ...entryStyle(look.entry, pop, look.side),
      }}
    >
      <span style={styles[look.caption]}>
        <Marked
          text={text}
          mark={mark}
          accent={theme.accent}
          markStyle={
            onLight
              ? { boxShadow: 'inset 0 -0.38em 0 rgba(255,255,255,0.75)', color: ON_ACCENT }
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
  tilt,
}: {
  comments: ThreadComment[];
  starts: number[];
  now: number;
  top: number;
  tilt: number;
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
        transform: `rotate(${tilt}deg) scale(${0.92 + 0.08 * panel})`,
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
  look,
  top,
  height,
}: {
  text: string;
  at: number;
  theme: Theme;
  look: BeatLook;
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
          ...entryStyle(look.entry, pop, look.side),
        }}
      >
        {text}
      </div>
      <CommentPill at={at + 0.2} accent={theme.accent} />
    </div>
  );
}
