import { Composition } from 'remotion';
import { SAMPLES } from '../script.ts';
import { fakeTrack } from '../track.ts';
import { frames, VIDEO } from '../video.ts';
import { Card, type ReelProps } from './Card.tsx';
import { Story } from './Story.tsx';
import { Top3 } from './Top3.tsx';

const size = { fps: VIDEO.fps, width: VIDEO.width, height: VIDEO.height };
const length = ({ props }: { props: ReelProps }) => ({
  durationInFrames: frames(props.track.duration),
});

export function Root() {
  return (
    <>
      <Composition
        id="Card"
        component={Card}
        {...size}
        durationInFrames={frames(30)}
        defaultProps={{ script: SAMPLES.card, track: fakeTrack(SAMPLES.card), photos: {} }}
        calculateMetadata={length}
      />
      <Composition
        id="Story"
        component={Story}
        {...size}
        durationInFrames={frames(30)}
        defaultProps={{ script: SAMPLES.story, track: fakeTrack(SAMPLES.story), photos: {} }}
        calculateMetadata={length}
      />
      <Composition
        id="Top3"
        component={Top3}
        {...size}
        durationInFrames={frames(30)}
        defaultProps={{ script: SAMPLES.top3, track: fakeTrack(SAMPLES.top3), photos: {} }}
        calculateMetadata={length}
      />
    </>
  );
}
