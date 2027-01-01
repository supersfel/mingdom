/**
 * The voice server sometimes drops most connections for a while (#1165, 7 of 10 on 2027-01-01), and
 * one dropped line used to stop a whole reel. A failed try closes the connection and opens another.
 */
export interface Renewing<C> {
  /** Runs `use` over the open connection. `attempt` counts from 0, so each try can write elsewhere. */
  run<R>(use: (connection: C, attempt: number) => Promise<R>): Promise<R>;
  close(): void;
}

const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function renewing<C>(
  open: () => Promise<C>,
  close: (connection: C) => void,
  { tries = 8, wait = 500, sleep = pause } = {},
): Renewing<C> {
  let live: { connection: C } | null = null;
  const drop = () => {
    if (live) close(live.connection);
    live = null;
  };
  return {
    async run(use) {
      for (let attempt = 0; ; attempt++) {
        try {
          live ??= { connection: await open() };
          return await use(live.connection, attempt);
        } catch (e) {
          drop();
          if (attempt + 1 >= tries) throw e;
          await sleep(wait * (attempt + 1));
        }
      }
    },
    close: drop,
  };
}
