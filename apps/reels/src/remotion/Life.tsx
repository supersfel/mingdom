import { useMemo, type CSSProperties } from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import type { Photo } from '../photos.ts';
import {
  frameOf,
  glue,
  lifeShots,
  scheduleShots,
  OPENING,
  promiseOf,
  pushOf,
  REVEAL,
  revealCut,
  sheetShots,
  shotPhoto,
  titleSize,
  type Shot,
} from '../shots.ts';
import { SAFE, VIDEO } from '../video.ts';
import type { ReelProps } from './Card.tsx';
import { HOOK, Marked, useBeat, usePop, useSeconds, Voice } from './common.tsx';

/**
 * 실화 인물 (#749): one real person, told over their own photographs. The title stays on top so
 * anyone arriving mid-way knows the story; frame 0 already shows the face and the title, because
 * 70~90% of our viewers swiped away on the old dark, nearly empty opening.
 */
const GOLD = '#ffd46b';
const PHOTO = { top: 450, height: 900 } as const;
const CAPTION_TOP = PHOTO.top + PHOTO.height + 20;
const SHADOW = '0 4px 18px rgba(0,0,0,0.85)';

const fill: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };

export function Life({ script, track, photos }: ReelProps) {
  const t = useSeconds();
  const { key, clip } = useBeat(script, track);
  // Each new framing starts its own slow push-in.
  const shots = useMemo(() => scheduleShots(lifeShots(script), track.clips), [script, track]);
  const shot = shots.findLast((s) => t >= s.start - 0.05) ?? shots[0]!;
  const order = shots.map((s) => s.key);
  const photo = shotPhoto(photos, order, shot.key);
  const title = glue(script.hook.text);
  const titleMark = glue(script.hook.highlight);
  const line = captionOf(script, key);
  const hook = key === 'hook';
  // The title's second half lands as the photo jumps, where the captions go next.
  const text = glue(line.text);
  const mark = glue(line.mark);
  const spoken = (t - clip.start) / Math.max(0.1, (clip.end - clip.start) * REVEAL);
  const cutAt = hook ? text.length : revealCut(text, mark, spoken);
  const pop = usePop(hook ? OPENING.jump : clip.start, 18, 170);
  return (
    <AbsoluteFill style={{ background: '#17120c' }}>
      {photo && (
        <Img
          src={staticFile(photo.file)}
          style={{
            ...fill,
            objectFit: 'cover',
            filter: 'blur(38px) brightness(0.36) sepia(0.35)',
            transform: 'scale(1.15)',
          }}
        />
      )}
      <div
        style={{
          ...HOOK,
          position: 'absolute',
          top: SAFE.top,
          left: SAFE.left,
          right: SAFE.left,
          height: PHOTO.top - SAFE.top - 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          fontSize: titleSize(title, titleMark, VIDEO.width - SAFE.left * 2),
          lineHeight: 1.12,
          wordBreak: 'keep-all',
          textWrap: 'balance',
          color: '#fff',
          textShadow: SHADOW,
        }}
      >
        <div>
          <Marked text={title} mark={titleMark} accent={GOLD} />
        </div>
      </div>
      <div style={{ position: 'absolute', top: PHOTO.top, boxShadow: '0 0 60px rgba(0,0,0,0.6)' }}>
        <PhotoFrame photo={photo} shot={shot} {...pushOf(shot, t)} />
      </div>
      {line.text && (
        <div
          style={{
            ...HOOK,
            position: 'absolute',
            top: CAPTION_TOP,
            left: SAFE.left,
            right: SAFE.left,
            textAlign: 'center',
            fontWeight: 800,
            fontSize: hook ? 88 : 68,
            lineHeight: 1.24,
            wordBreak: 'keep-all',
            textWrap: 'balance',
            color: '#fff',
            textShadow: SHADOW,
            opacity: Math.min(1, pop * 1.5),
            transform: `translateY(${(1 - pop) * 18}px)`,
          }}
        >
          <Marked text={text.slice(0, cutAt)} mark={mark} accent={GOLD} />
          {/* The words to come keep their place, so the lines never re-break. */}
          <span style={{ visibility: 'hidden' }}>
            <Marked text={text.slice(cutAt)} mark={mark} accent={GOLD} />
          </span>
        </div>
      )}
      <Voice track={track} format={script.format} />
    </AbsoluteFill>
  );
}

const tag: CSSProperties = {
  position: 'absolute',
  padding: '6px 14px',
  borderRadius: 10,
  background: 'rgba(0,0,0,0.72)',
  color: '#fff',
  fontFamily: HOOK.fontFamily,
};

/** The photo panel: cropped as the script asks, or the whole upright photo over its own blur. */
export function PhotoFrame({
  photo,
  shot,
  push = 0,
  punch = 0,
}: {
  photo: Photo | undefined;
  shot: Shot;
  push?: number;
  /** A second, sudden move closer; a whole photo takes most of it too, from its upper part. */
  punch?: number;
}) {
  const { whole, focus, zoom } = frameOf(shot, photo);
  return (
    <div
      style={{
        position: 'relative',
        width: VIDEO.width,
        height: PHOTO.height,
        overflow: 'hidden',
        background: '#000',
      }}
    >
      {photo && whole && (
        <Img
          src={staticFile(photo.file)}
          style={{
            ...fill,
            objectFit: 'cover',
            filter: 'blur(24px) brightness(0.55)',
            transform: 'scale(1.1)',
          }}
        />
      )}
      {photo && (
        <Img
          src={staticFile(photo.file)}
          style={{
            ...fill,
            objectFit: whole ? 'contain' : 'cover',
            objectPosition: whole ? '50% 50%' : focus,
            // The whole photo barely moves, so no edge is pushed out of the frame.
            transform: `scale(${whole ? 1 + push * (shot.since === 'hook' ? 0.6 : 0.2) + punch * 0.8 : zoom + push + punch})`,
            transformOrigin: whole ? '50% 20%' : focus,
          }}
        />
      )}
      {shot.who && (
        <span style={{ ...tag, left: 24, bottom: 22, fontSize: 34, fontWeight: 800 }}>
          {shot.who}
        </span>
      )}
      {photo && (
        <span style={{ ...tag, right: 16, top: 14, fontSize: 20, fontWeight: 700 }}>
          {photo.credit}
        </span>
      )}
    </div>
  );
}

/** Every beat's framing on one page (#755), to look at before a reel is made and uploaded. */
export const SHEET = { columns: 3, scale: 0.34, caption: 64 } as const;
export const sheetSize = (script: ReelProps['script']) => ({
  width: Math.ceil(VIDEO.width * SHEET.scale) * SHEET.columns,
  height:
    // One more: the opening is shown twice.
    Math.ceil((lifeShots(script).length + 1) / SHEET.columns) *
    (Math.ceil(PHOTO.height * SHEET.scale) + SHEET.caption),
});
export function LifeSheet({ script, track, photos }: ReelProps) {
  const shots = sheetShots(script, track.clips);
  const order = shots.slice(1).map((s) => s.shot.key);
  const width = Math.ceil(VIDEO.width * SHEET.scale);
  const height = Math.ceil(PHOTO.height * SHEET.scale);
  return (
    <AbsoluteFill style={{ background: '#17120c', flexDirection: 'row', flexWrap: 'wrap' }}>
      {shots.map(({ shot, push, punch }, i) => (
        <div key={i} style={{ width, height: height + SHEET.caption }}>
          <div style={{ width, height, overflow: 'hidden' }}>
            <div style={{ transform: `scale(${SHEET.scale})`, transformOrigin: '0 0' }}>
              <PhotoFrame
                photo={shotPhoto(photos, order, shot.key)}
                shot={shot}
                push={push}
                punch={punch}
              />
            </div>
          </div>
          <div style={{ ...HOOK, color: '#fff', fontSize: 19, padding: 6, fontWeight: 700 }}>
            {shot.key === 'hook'
              ? `${i ? '다가간 뒤' : '첫 화면'}: ${script.hook.text}`
              : captionOf(script, shot.key).text}
          </div>
        </div>
      ))}
    </AbsoluteFill>
  );
}

function captionOf(script: ReelProps['script'], key: string): { text: string; mark: string } {
  if (key === 'hook') {
    const promise = promiseOf(script.title);
    return { text: promise, mark: promise };
  }
  if (key === 'take') return { text: script.take?.show ?? '', mark: '' };
  if (key === 'outro') return { text: script.outro.show, mark: '' };
  const line = script.lines[parseInt(key.replace('line', ''), 10)];
  return { text: line?.show ?? line?.say ?? '', mark: line?.mark ?? '' };
}
