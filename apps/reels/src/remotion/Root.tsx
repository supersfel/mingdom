import { Composition } from 'remotion';
import { SAMPLES } from '../script.ts';
import { fakeTrack } from '../track.ts';
import { frames, VIDEO } from '../video.ts';
import type { ReelProps } from './Card.tsx';
import { Feed } from './Feed.tsx';
import { Life, LifeSheet, sheetSize } from './Life.tsx';
import { Toon } from './Toon.tsx';
import { Long, LONG_VIDEO, type LongProps } from './Long.tsx';
import { TeaserVideo, type TeaserProps } from './Teaser.tsx';
import { SAMPLE_LONG } from '../long/long.ts';
import { planSim } from '../sim.ts';
import SAMPLE_SIM from '../../sims/0001-ramen.json';
import { Sim, type SimProps } from './Sim.tsx';
import { ClockSim, type ClockProps } from './ClockSim.tsx';
import { planClock, type ClockScript } from '../clock.ts';
import SAMPLE_CLOCK from '../../sims/0002-births.json';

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
        id="Teaser"
        component={TeaserVideo}
        {...size}
        durationInFrames={frames(50)}
        defaultProps={
          {
            teaser: { title: '', head: { text: '', mark: '' }, lines: [], end: '' },
            track: { clips: [], duration: 50 },
            photos: {},
          } as TeaserProps
        }
        calculateMetadata={({ props }: { props: TeaserProps }) => ({
          durationInFrames: Math.max(1, frames(props.track.duration)),
        })}
      />
      <Composition
        id="Sim"
        component={Sim}
        {...size}
        durationInFrames={frames(60)}
        defaultProps={{ script: SAMPLE_SIM, sound: false } as SimProps}
        calculateMetadata={({ props }: { props: SimProps }) => ({
          durationInFrames: frames(planSim(props.script).total),
        })}
      />
      <Composition
        id="Clock"
        component={ClockSim}
        {...size}
        durationInFrames={frames(60)}
        defaultProps={{ script: SAMPLE_CLOCK as ClockScript, sound: false } as ClockProps}
        calculateMetadata={({ props }: { props: ClockProps }) => ({
          durationInFrames: frames(planClock(props.script).total),
        })}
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
