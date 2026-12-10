// One-time: let this PC upload to my YouTube channel (#394).
//   pnpm --filter reels youtube:auth
// Needs YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET in %USERPROFILE%\.mingdom\secrets.env (a free
// Google Cloud "Desktop app" OAuth client). Prints a Google consent link; after I approve, the
// refresh token is saved next to the secrets (outside the repo) and never printed.
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { authUrl } from '../youtube.ts';
import { exchangeCode, loadSecrets, saveToken } from './youtube-io.ts';

const PORT = 8765;
const redirect = `http://127.0.0.1:${PORT}`;
const { clientId, clientSecret } = await loadSecrets();
const state = randomBytes(16).toString('hex');

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', redirect);
  const code = url.searchParams.get('code');
  if (url.searchParams.get('state') !== state || !code) {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end('잘못된 요청이에요.');
    return;
  }
  void exchangeCode({ clientId, clientSecret, code, redirect })
    .then(saveToken)
    .then(() => {
      res
        .writeHead(200, { 'content-type': 'text/plain; charset=utf-8' })
        .end('연결됐어요. 이 창은 닫아도 돼요.');
      console.log('youtube: connected (token saved outside the repo)');
    })
    .catch((e: unknown) => {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end('연결에 실패했어요.');
      console.error('youtube: auth failed', e instanceof Error ? e.message : e);
    })
    .finally(() => server.close());
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(
    `Open this link, pick the reels channel and allow:\n${authUrl(clientId, redirect, state)}`,
  );
});
