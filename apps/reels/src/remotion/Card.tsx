import type { Photos } from '../photos.ts';
import type { Script } from '../script.ts';
import { beatLook, ON_ACCENT, pickTheme, type Theme } from '../theme.ts';
import type { Track } from '../track.ts';
import { SAFE } from '../video.ts';
import { HOOK, Marked, entryStyle, usePop } from './common.tsx';

/** Props of every reel composition. Card and story reels are drawn by Feed.tsx (#313). */
export type ReelProps = {
  script: Script;
  track: Track;
  photos: Photos;
};

/** The fixed list frame TOP3 uses for its rows. */
export const FRAME = {
  titleTop: SAFE.top,
  photoTop: 500,
  photoHeight: 780,
  captionTop: 1320,
} as const;
const W = 1080 - SAFE.left - SAFE.right;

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
