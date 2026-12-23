import type { CSSProperties } from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { photoAt } from '../photos.ts';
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
  const { key, clip, order } = useBeat(script, track);
  const photo = photoAt(photos, order, key);
  // Each new framing starts its own slow push-in.
  const shot = shotOf(script, key);
  const cut = track.clips.find((c) => c.key === shot.key)?.start ?? 0;
  const since = Math.max(0, t - cut);
  const zoom = shot.zoom + 0.03 + Math.min(0.14, since * 0.018) + Math.max(0, 0.05 - since * 0.25);
  const line = captionOf(script, key);
  const pop = usePop(clip.start, 18, 170);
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
          fontSize: 100,
          lineHeight: 1.12,
          wordBreak: 'keep-all',
          textWrap: 'balance',
          color: '#fff',
          textShadow: SHADOW,
        }}
      >
        <div>
          <Marked text={script.hook.text} mark={script.hook.highlight} accent={GOLD} />
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          top: PHOTO.top,
          left: 0,
          width: VIDEO.width,
          height: PHOTO.height,
          overflow: 'hidden',
          background: '#000',
          boxShadow: '0 0 60px rgba(0,0,0,0.6)',
        }}
      >
        {photo && (
          <Img
            src={staticFile(photo.file)}
            style={{
              ...fill,
              objectFit: 'cover',
              objectPosition: shot.focus,
              transform: `scale(${zoom})`,
              transformOrigin: shot.focus,
            }}
          />
        )}
        {script.who && (
          <span style={{ ...tag, left: 24, bottom: 22, fontSize: 34, fontWeight: 800 }}>
            {script.who}
          </span>
        )}
        {photo && (
          <span style={{ ...tag, right: 16, top: 14, fontSize: 20, fontWeight: 700 }}>
            {photo.credit}
          </span>
        )}
      </div>
      {key !== 'hook' && (
        <div
          style={{
            ...HOOK,
            position: 'absolute',
            top: CAPTION_TOP,
            left: SAFE.left,
            right: SAFE.left,
            textAlign: 'center',
            fontWeight: 800,
            fontSize: 68,
            lineHeight: 1.24,
            wordBreak: 'keep-all',
            textWrap: 'balance',
            color: '#fff',
            textShadow: SHADOW,
            opacity: Math.min(1, pop * 1.5),
            transform: `translateY(${(1 - pop) * 18}px)`,
          }}
        >
          <Marked text={line.text} mark={line.mark} accent={GOLD} />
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

/** The framing on screen during a beat: the last line (or the hook) that set a photo or a focus. */
function shotOf(
  script: ReelProps['script'],
  key: string,
): { key: string; focus: string; zoom: number } {
  const shots = [
    { key: 'hook', photo: script.hook.photo, focus: script.hook.focus, zoom: script.hook.zoom },
    ...script.lines.map((l, i) => ({
      key: `line${i}`,
      photo: l.photo,
      focus: l.focus,
      zoom: l.zoom,
    })),
  ];
  const at = shots.findIndex((s) => s.key === key);
  const shot = shots
    .slice(0, at < 0 ? shots.length : at + 1)
    .findLast((s) => s.photo || s.focus || s.zoom);
  return { key: shot?.key ?? 'hook', focus: shot?.focus ?? '50% 10%', zoom: shot?.zoom ?? 1 };
}

function captionOf(script: ReelProps['script'], key: string): { text: string; mark: string } {
  if (key === 'take') return { text: script.take?.show ?? '', mark: '' };
  if (key === 'outro') return { text: script.outro.show, mark: '' };
  const line = script.lines[Number(key.replace('line', ''))];
  return { text: line?.show ?? line?.say ?? '', mark: line?.mark ?? '' };
}
