import { AbsoluteFill, Img, interpolate, staticFile } from 'remotion';
import type { Photo } from '../photos.ts';
import { clipOf } from '../track.ts';
import { SAFE } from '../video.ts';
import { FRAME, Title, type ReelProps } from './Card.tsx';
import { pickTheme } from '../theme.ts';
import {
  FONT,
  CommentPill,
  HOOK,
  INK,
  PhotoView,
  beatsOf,
  usePop,
  useSeconds,
  Voice,
} from './common.tsx';

const W = 1080 - SAFE.left - SAFE.right;
const MEDAL = { 1: '#ffd34d', 2: '#d9e2ec', 3: '#f0a46b' } as const;
const ROW = 230;

/** C. TOP3: a fixed title, then each rank opens (with its photo) as it is read; unread ranks stay blurred. */
export function Top3({ script, track, photos }: ReelProps) {
  const t = useSeconds();
  const outro = clipOf(track, 'outro')!;
  const items = [...(script.items ?? [])].sort((a, b) => a.rank - b.rank);
  // TOP3 keeps its list frame, but colors and motion still change per reel (#296).
  const theme = { ...pickTheme(script.title), layout: 'classic' as const };
  // The list leaves for the closing question.
  const away = interpolate(t, [outro.start - 0.2, outro.start + 0.2], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: INK.white, background: theme.background }}>
      <Title text={script.hook.text} mark={script.hook.highlight} theme={theme} />
      <AbsoluteFill style={{ opacity: away }}>
        {items.map((it, i) => {
          const c = clipOf(track, `item${it.rank}`);
          return c ? (
            <Row
              key={it.rank}
              rank={it.rank}
              title={it.title}
              note={it.note}
              photo={photos[`item${it.rank}`]}
              at={c.start}
              y={FRAME.photoTop + 60 + i * (ROW + 30)}
            />
          ) : null;
        })}
      </AbsoluteFill>
      {t >= outro.start - 0.2 && (
        <>
          <PhotoView
            photo={photos.hook}
            at={outro.start}
            beats={beatsOf(track)}
            dim={0.6}
            style={{ top: FRAME.photoTop, left: 0, width: 1080, height: FRAME.photoHeight }}
          />
          <Closing text={script.outro.show} at={outro.start} accent={theme.accent} />
        </>
      )}
      <Voice track={track} />
    </AbsoluteFill>
  );
}

function Row({
  rank,
  title,
  note,
  photo,
  at,
  y,
}: {
  rank: 1 | 2 | 3;
  title: string;
  note: string;
  photo: Photo | undefined;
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
        height: ROW,
        display: 'flex',
        alignItems: 'center',
        gap: 26,
        borderRadius: 28,
        overflow: 'hidden',
        background: '#17171c',
        border: `3px solid ${open ? MEDAL[rank] : 'rgba(255,255,255,0.1)'}`,
        transform: `scale(${open ? 0.96 + 0.04 * pop : 0.96})`,
      }}
    >
      <div
        style={{
          ...HOOK,
          fontSize: 96,
          color: MEDAL[rank],
          width: 90,
          textAlign: 'center',
          flex: 'none',
        }}
      >
        {rank}
      </div>
      <div
        style={{
          width: ROW,
          height: ROW,
          flex: 'none',
          background: '#26262c',
          overflow: 'hidden',
        }}
      >
        {photo && (
          <Img
            src={staticFile(photo.file)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: open ? 'none' : 'blur(18px) brightness(0.6)',
            }}
          />
        )}
      </div>
      <div style={{ flex: 1, paddingRight: 20, wordBreak: 'keep-all' }}>
        <div
          style={{
            fontSize: 54,
            fontWeight: 900,
            lineHeight: 1.2,
            filter: open ? 'none' : 'blur(14px)',
          }}
        >
          {open ? title : '???'}
        </div>
        <div style={{ marginTop: 10, fontSize: 36, fontWeight: 500, color: INK.dim }}>
          {open ? note : '끝까지 보면 공개'}
        </div>
      </div>
    </div>
  );
}

function Closing({ text, at, accent }: { text: string; at: number; accent: string }) {
  const pop = usePop(at, 11);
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
      <CommentPill at={at + 0.2} accent={accent} />
    </div>
  );
}
