// The weekly review's decision (#423), e.g.
//   pnpm --filter reels ops:decide --per-day 1 --formats story=0.6,card=0.3,top3=0.1 \
//     --experiment "훅을 질문형으로 3개" --decision "썰 비중↑" --why "썰 조회 중앙값이 2.1배"
// Saves strategy.json on the reels-ops release and comments on the 운영 일지 issue.
import { FORMAT_LABEL, FORMATS, applyDecision, parseDecide } from '../ops.ts';
import { commentJournal, strategyToUpdate, writeAsset } from './ops-store.ts';

const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const decision = parseDecide(process.argv.slice(2));
const next = applyDecision(await strategyToUpdate(), decision, today);
await writeAsset('strategy.json', next);
const mix = FORMATS.map((f) => `${FORMAT_LABEL[f]} ${Math.round(next.formats[f] * 100)}%`).join(
  ' · ',
);
const body = [
  `### ${today} 결정: ${decision.decision}`,
  `- 근거: ${decision.why}`,
  `- 이제: 하루 ${next.perDay}개 · ${mix}`,
  ...next.experiments.map((e) => `- 실험: ${e}`),
].join('\n');
await commentJournal(body);
console.log(body);
