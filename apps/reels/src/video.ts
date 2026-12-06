/** One reel: vertical full HD at 30 fps, like every short-form app expects. */
export const VIDEO = { width: 1080, height: 1920, fps: 30 } as const;

/**
 * Where the app's own buttons and captions sit on top of a reel (Instagram/Shorts/TikTok overlap):
 * keep important text out of these margins.
 */
export const SAFE = { top: 220, bottom: 420, left: 60, right: 160 } as const;

export const frames = (seconds: number) => Math.max(0, Math.round(seconds * VIDEO.fps));
