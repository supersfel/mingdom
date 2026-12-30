/**
 * Keeps a road's shape for the maps (#1060): reads OpenStreetMap once, writes long/roads/<name>.json.
 *   pnpm --filter reels long:road seoul-yangyang E60 37.4,127.0,38.4,129.1
 * "E60" is expressway 60, "44" the ordinary road 44, "P5" the part of road 5 that is not built yet
 * (draw it with color "plan"). The box is south,west,north,east. A way that
 * changes numbers takes more pairs: long:road old-sokcho 44 <box> 46 <box> 56 <box>
 * Look at the result with `long:make … --look`.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { roadPairs, roadsOf, type OsmWay } from '../long/roads.ts';

const [name = '', ...rest] = process.argv.slice(2);
const pairs = roadPairs(rest);
if (!/^[a-z0-9-]+$/.test(name) || !pairs)
  throw new Error(
    '쓰는 법: long:road <영어-이름> <도로 번호, 고속도로는 E60, 계획만 있으면 P5> <남,서,북,동> …',
  );
// One request per road, one after another: the public server turns away parallel ones.
const lines = [];
for (const { ref, box } of pairs) {
  const query = `[out:json][timeout:50];way["highway"]["ref"~"(^|; ?)${ref.replace(/^[EP]/, '')}(;|$)"](${box});out tags geom;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'user-agent': 'mingdom-reels/1.0' },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(55_000),
  });
  if (!res.ok) throw new Error(`오픈스트리트맵이 바빠요 (${res.status}). 잠시 뒤 다시 해 보세요`);
  const found = roadsOf(((await res.json()) as { elements: OsmWay[] }).elements, ref);
  if (!found.length) throw new Error(`${ref} 도로를 ${box} 안에서 못 찾았어요`);
  lines.push(...found);
}
await mkdir('long/roads', { recursive: true });
await writeFile(`long/roads/${name}.json`, `${JSON.stringify(lines)}\n`);
console.log(`long/roads/${name}.json: 선 ${lines.length}개, 점 ${lines.flat().length}개`);
