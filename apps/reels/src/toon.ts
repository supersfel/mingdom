/**
 * Cartoon-panel story reels (#545, 사용자 2026-12-16: 인스타 만화 사연 계정을 보고 "그게 더 캐릭터성있긴하겠다",
 * 귀여운 과일·야채 캐릭터 → "썰마다 맞게 계속 쓰면 될 듯").
 *
 * Eight recurring characters. Every panel is drawn fresh by an image model (FLUX.2 on Cloudflare
 * Workers AI, free 10,000 neurons a day) from the character's reference picture, so the cast looks
 * the same in every reel while the scene is new each time (YouTube does not pay for templated
 * repeats). Words are never drawn by the model: speech bubbles and captions are ours, on top.
 */
import type { Script } from './script.ts';

export type CastId =
  'strawberry' | 'broccoli' | 'peach' | 'potato' | 'tangerine' | 'onion' | 'avocado' | 'carrot';

export interface CastMember {
  /** Korean name, for captions and the vote. */
  name: string;
  /** Fixed English description; the same words every time keep the drawing steady. */
  look: string;
  /** Who they usually play, for whoever writes the script. */
  persona: string;
}

export const CAST: Record<CastId, CastMember> = {
  strawberry: {
    name: '딸기',
    look: 'a tiny red strawberry girl with a leafy green top like a hair bow and seeds on her cheeks',
    persona: '새침하고 잘 삐짐. 여친·며느리·신입',
  },
  broccoli: {
    name: '브로콜리',
    look: 'a fluffy green broccoli boy with a bushy floret head and a sleepy relaxed face',
    persona: '느긋하고 눈치 없음. 남친·남편·동료',
  },
  peach: {
    name: '복숭아',
    look: 'a round soft pink peach girl wearing a little pink cardigan',
    persona: '여리고 눈물 많음. 당하는 쪽',
  },
  potato: {
    name: '감자',
    look: 'a chubby brown potato boy with a small band-aid on his head',
    persona: '허당이고 사람 좋음. 실수하는 쪽',
  },
  tangerine: {
    name: '귤',
    look: 'a cheerful round orange tangerine girl with one small green leaf on top',
    persona: '해맑고 오지랖. 친구·이웃',
  },
  onion: {
    name: '양파',
    look: 'a purple onion boy with a pointy sprout top and thin papery layers',
    persona: '감정 과잉, 툭하면 오열. 시어머니·부모·집주인',
  },
  avocado: {
    name: '아보카도',
    look: 'a green avocado girl with round glasses and a brown seed belly',
    persona: '이성적이고 팩폭. 친구·선배·판정',
  },
  carrot: {
    name: '당근',
    look: 'a tall orange carrot boy with spiky green leaf hair and a cheeky grin',
    persona: '철없고 뻔뻔. 팀장·남친·진상',
  },
};

export const CAST_IDS = Object.keys(CAST) as CastId[];
export const isCastId = (x: unknown): x is CastId =>
  typeof x === 'string' && Object.hasOwn(CAST, x);
export const castOf = (id: CastId) => CAST[id];
/** A character's reference picture, in assets/cast/ and copied next to the voice clips. */
export const castFile = (id: CastId) => `cast-${id}.jpg`;

/** One panel's drawing: who is in it (left to right) and what happens. */
export interface Art {
  cast: CastId[];
  /** English, for the image model: place, action, faces. No words to draw. */
  scene: string;
  /** Up to two speech bubbles, each from someone in the panel. */
  bubbles?: { who: CastId; text: string }[];
}

export const TOON = {
  panels: [3, 5] as const,
  castPerPanel: 2,
  bubbles: 2,
  bubble: 16,
  scene: 300,
} as const;

/** One credit line for the video description. */
export const TOON_CREDIT = '그림: AI 생성 (FLUX.2), 캐릭터는 채널 고유';

/** The style line every panel shares (the reference pictures carry the rest). */
export const TOON_STYLE =
  'Super cute kawaii chibi fruit and vegetable characters with tiny arms and legs, big glossy expressive eyes, rosy cheeks, soft rounded shapes, clean bold outlines, bright pastel flat colors with soft shading, sticker-like Korean webtoon style, very expressive funny faces.';

/** The prompt for one panel. */
export function artPrompt(art: Pick<Art, 'cast' | 'scene'>): string {
  const where =
    art.cast.length === 1
      ? [`In the CENTER: ${CAST[art.cast[0]!].look}.`]
      : art.cast.map((id, i) => `On the ${i === 0 ? 'LEFT' : 'RIGHT'}: ${CAST[id].look}.`);
  return [
    TOON_STYLE,
    'Keep each character exactly as in the reference pictures.',
    ...where,
    `Scene: ${art.scene}`,
    'Leave some empty space at the top for speech bubbles.',
    'No text, no letters, no speech bubbles, no captions. Any signs, menus or screens are blank.',
  ].join(' ');
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

/** Everything wrong with the panels of a toon script, in Korean. */
export function toonErrors(s: Pick<Script, 'lines'>): string[] {
  const errors: string[] = [];
  const lines = Array.isArray(s.lines) ? s.lines : [];
  const [min, max] = TOON.panels;
  if (lines.length < min || lines.length > max)
    errors.push(`만화형은 ${min}~${max}컷이에요 (본문 줄 하나가 한 컷)`);
  lines.forEach((l, i) => {
    const n = `${i + 1}번째 컷`;
    const art: unknown = isObj(l) ? l.art : undefined;
    if (!isObj(art)) {
      errors.push(`컷마다 그림(art)이 있어야 해요: ${n}`);
      return;
    }
    const cast = Array.isArray(art.cast) ? art.cast : [];
    if (
      cast.length < 1 ||
      cast.length > TOON.castPerPanel ||
      !cast.every(isCastId) ||
      new Set(cast).size !== cast.length
    )
      errors.push(
        `${n}: 캐릭터는 ${CAST_IDS.join('·')} 중 1~${TOON.castPerPanel}명, 왼쪽부터 적어요`,
      );
    const scene = art.scene;
    if (typeof scene !== 'string' || !scene.trim() || !/^[ -~]+$/.test(scene))
      errors.push(`${n}: 장면(scene)은 영어로 적어요 (그림 모델이 영어만 읽어요)`);
    else if (scene.length > TOON.scene) errors.push(`${n}: 장면은 ${TOON.scene}자 이하`);
    const bubbles = art.bubbles;
    if (bubbles !== undefined) {
      const ok =
        Array.isArray(bubbles) &&
        bubbles.length <= TOON.bubbles &&
        bubbles.every(
          (b) =>
            isObj(b) &&
            cast.includes(b.who) &&
            typeof b.text === 'string' &&
            b.text.trim().length > 0 &&
            b.text.length <= TOON.bubble,
        );
      if (!ok)
        errors.push(
          `${n}: 말풍선은 ${TOON.bubbles}개까지, 그 컷에 나온 캐릭터가, ${TOON.bubble}자 이하로`,
        );
    }
  });
  return errors;
}

/** What a toon reel shows on a beat: a panel (index into lines) or the vote board. */
export function toonView(lines: number, key: string): { panel: number } | { vote: true } {
  if (key === 'vote' || key === 'outro') return { vote: true };
  const m = /^line(\d+)$/.exec(key);
  if (m) return { panel: Math.min(Number(m[1]), lines - 1) };
  // hook → the first panel; take → stays on the last one.
  return { panel: key === 'take' ? lines - 1 : 0 };
}

/** The two sides of the vote: the first panel's characters, left = 1, right = 2. */
export function voteSides(s: Pick<Script, 'lines'>): CastId[] {
  const first = s.lines.find((l) => l.art)?.art?.cast ?? [];
  return first.length === 2 ? first : [];
}
