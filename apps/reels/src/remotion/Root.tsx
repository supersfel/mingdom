import { Composition } from 'remotion';
import { SAMPLES } from '../script.ts';
import { fakeTrack } from '../track.ts';
import { frames, VIDEO } from '../video.ts';
import type { ReelProps } from './Card.tsx';
import { Feed } from './Feed.tsx';
import { Life, LifeSheet, sheetSize } from './Life.tsx';
import { Toon } from './Toon.tsx';
import { Long, LONG_VIDEO, type LongProps } from './Long.tsx';
import { SAMPLE_LONG } from '../long/long.ts';

const size = { fps: VIDEO.fps, width: VIDEO.width, height: VIDEO.height };
const length = ({ props }: { props: ReelProps }) => ({
  durationInFrames: frames(props.track.duration),
});

export function Root() {
  return (
    <>
      <Composition
        id="Card"
        component={Feed}
        {...size}
        durationInFrames={frames(30)}
        defaultProps={{ script: SAMPLES.card, track: fakeTrack(SAMPLES.card), photos: {} }}
        calculateMetadata={length}
      />
      <Composition
        id="Story"
        component={Feed}
        {...size}
        durationInFrames={frames(30)}
        defaultProps={{ script: SAMPLES.story, track: fakeTrack(SAMPLES.story), photos: {} }}
        calculateMetadata={length}
      />
      <Composition
        id="Top3"
        component={Feed}
        {...size}
        durationInFrames={frames(30)}
        defaultProps={{ script: SAMPLES.top3, track: fakeTrack(SAMPLES.top3), photos: {} }}
        calculateMetadata={length}
      />
      <Composition
        id="Life"
        component={Life}
        {...size}
        durationInFrames={frames(60)}
        defaultProps={{ script: SAMPLES.life, track: fakeTrack(SAMPLES.life), photos: {} }}
        calculateMetadata={length}
      />
      <Composition
        id="LifeSheet"
        component={LifeSheet}
        {...size}
        durationInFrames={1}
        defaultProps={{ script: SAMPLES.life, track: fakeTrack(SAMPLES.life), photos: {} }}
        calculateMetadata={({ props }) => sheetSize(props.script)}
      />
      <Composition
        id="Toon"
        component={Toon}
        {...size}
        durationInFrames={frames(30)}
        defaultProps={{ script: SAMPLES.toon, track: fakeTrack(SAMPLES.toon), photos: {} }}
        calculateMetadata={length}
      />
      <Composition
        id="Long"
        component={Long}
        width={LONG_VIDEO.width}
        height={LONG_VIDEO.height}
        fps={LONG_VIDEO.fps}
        durationInFrames={frames(60)}
        defaultProps={
          { script: SAMPLE_LONG, track: { clips: [], duration: 60 }, photos: {} } as LongProps
        }
        calculateMetadata={({ props }: { props: LongProps }) => ({
          durationInFrames: Math.max(1, Math.round(props.track.duration * LONG_VIDEO.fps)),
        })}
      />
    </>
  );
}
