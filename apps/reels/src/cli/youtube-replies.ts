// Answering viewer comments as the channel (#447):
//   pnpm --filter reels youtube:replies                       → viewer comments still waiting (JSON)
//   pnpm --filter reels youtube:replies reply <id> "<답글>"   → reply under that comment
// The autopilot reads each comment and writes its own short reply (no canned text). Spam, links
// and abuse never show up in the list, and a reply goes out only to a comment still in it, so the
// same comment is never answered twice.
import { checkReply, pendingComments, type PendingComment } from '../replies.ts';
import { accessToken, channelThreads, myChannelId, postReply } from './youtube-io.ts';

async function pending(token: string): Promise<PendingComment[]> {
  const channel = await myChannelId(token);
  return pendingComments(await channelThreads(token, channel), channel);
}

const [cmd, id, ...words] = process.argv.slice(2);
const token = await accessToken();

if (!cmd) {
  const list = await pending(token);
  console.log(list.length ? JSON.stringify(list, null, 2) : 'replies: nothing waiting');
} else if (cmd === 'reply' && id) {
  const text = words.join(' ').trim();
  const problems = checkReply(text);
  if (problems.length) {
    console.error(`replies: not sent (${problems.join(', ')})`);
    process.exit(2);
  }
  if (!(await pending(token)).some((c) => c.id === id)) {
    console.error(`replies: ${id} is not waiting (already answered, skipped, or unknown)`);
    process.exit(2);
  }
  await postReply(token, id, text);
  console.log(`replies: answered ${id}`);
} else {
  console.error('usage: youtube:replies | youtube:replies reply <commentId> "<text>"');
  process.exit(2);
}
