import { Composition } from 'remotion';
import { SAMPLES } from '../script.ts';
import { fakeTrack } from '../track.ts';
import { frames, VIDEO } from '../video.ts';
import type { ReelProps } from './Card.tsx';
import { Feed } from './Feed.tsx';
import { Life, LifeSheet, sheetSize } from './Life.tsx';
import { LONG } from '../long.ts';
import { Long, LongSheet, longSheetSize, LongThumb, type LongProps } from './Long.tsx';
import { Toon } from './Toon.tsx';

const size = { fps: VIDEO.fps, width: VIDEO.width, height: VIDEO.height };
const length = ({ props }: { props: ReelProps }) => ({
  durationInFrames: frames(props.track.duration),
});

/** Studio opens on one line; the CLI always passes a real script. */
const LONG_PROPS: LongProps = {
  script: {
    title: '제목',
    thumb: { text: '제목', highlight: '제목' },
    chapters: [
      {
        title: '1장',
        lines: [{ say: '첫 줄', graphic: { kind: 'number', value: '1', label: '예시' } }],
      },
    ],
    facts: [],
  },
  track: { clips: [{ key: 'c0l0', file: '', start: 0, end: 3, words: [] }], duration: 3 },
  photos: {},
};
const wide = { fps: LONG.fps, width: LONG.width, height: LONG.height };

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
        {...wide}
        durationInFrames={90}
        defaultProps={LONG_PROPS}
        calculateMetadata={({ props }) => ({
          durationInFrames: Math.ceil(props.track.duration * LONG.fps),
        })}
      />
      <Composition
        id="LongThumb"
        component={LongThumb}
        {...wide}
        durationInFrames={1}
        defaultProps={LONG_PROPS}
      />
      <Composition
        id="LongSheet"
        component={LongSheet}
        {...wide}
        durationInFrames={1}
        defaultProps={LONG_PROPS}
        calculateMetadata={({ props }) => longSheetSize(props.script)}
      />
    </>
  );
}
