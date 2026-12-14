import type { Photos } from '../photos.ts';
import type { Script } from '../script.ts';
import type { Track } from '../track.ts';

/** Props of every reel composition. Card, story and TOP3 reels are all drawn by Feed.tsx (#313, #476). */
export type ReelProps = {
  script: Script;
  track: Track;
  photos: Photos;
};
