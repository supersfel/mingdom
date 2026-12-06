import {
  AbsoluteFill,
  Composition,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { frames, VIDEO } from '../video.ts';

/** A placeholder reel so the pipeline can render end to end before the real formats land. */
function Hello() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(160deg,#1b1b22,#0b0b0f)',
        color: '#fff',
        fontFamily: 'Pretendard, "Malgun Gothic", sans-serif',
        justifyContent: 'center',
        padding: 80,
      }}
    >
      <div
        style={{
          fontSize: 96,
          fontWeight: 900,
          lineHeight: 1.2,
          transform: `scale(${0.8 + 0.2 * pop})`,
          opacity: interpolate(frame, [0, 8], [0, 1], { extrapolateRight: 'clamp' }),
        }}
      >
        오늘의 릴스
      </div>
    </AbsoluteFill>
  );
}

export function Root() {
  return (
    <Composition
      id="Hello"
      component={Hello}
      durationInFrames={frames(3)}
      fps={VIDEO.fps}
      width={VIDEO.width}
      height={VIDEO.height}
    />
  );
}
