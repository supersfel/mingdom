import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AbsoluteFill, Img, interpolate, staticFile } from 'remotion';
import type { Photo } from '../photos.ts';
import { commentThread, threadCount } from '../comments.ts';
import {
  feedItems,
  ITEM_STYLE,
  itemHeight,
  PANELS,
  panelHeight,
  scrollTo,
  shownUpTo,
  type FeedItem,
} from '../feed.ts';
import { voteFirst, type Script } from '../script.ts';
import { beatLook, ON_ACCENT, openingPop, pickTheme, punch, type Theme } from '../theme.ts';
import { clipOf, type Track } from '../track.ts';
import { HOOK_TEXT, hookLayout, SAFE, titleFontSize } from '../video.ts';
import type { ReelProps } from './Card.tsx';
import {
  FONT,
  HOOK,
  INK,
  Marked,
  PhotoView,
  STROKE,
  beatsOf,
  entryStyle,
  useBeat,
  usePhoto,
  usePop,
  useSeconds,
  Voice,
} from './common.tsx';

/** TOP3 medal colors (#476); the number on them is dark, ≥ 7:1 on all three. */
const MEDAL = { 1: '#ffd34d', 2: '#d9e2ec', 3: '#f0a46b' } as const;

/** The thread panel: under the title, above the bottom safe area, wide like a phone capture. */
const PANEL = { top: 410, left: 40, width: 920, bottom: 1920 - SAFE.bottom + 20 } as const;
const PANEL_HEIGHT = PANEL.bottom - PANEL.top;
const PAD = 36;
const INNER = PANEL.width - PAD * 2;
/** Panel padding above and below the items while it is still growing (#536). */
const ROOM = PAD - 8 + PAD;
/** Share of the unused panel height kept above a short capture (0 = under the title, 0.5 = centered). */
const LIFT = 0.3;
/** Room kept under the newest item (estimates are rough; never cut the line being read). */
const SLACK = 60;
/** Less of a scrolled-away item than this in the top padding is a stray strip: scroll it away (#706). */
const MIN_PART = 100;

/**
 * Card, story and TOP3 (#476) reels as one scrolling community thread (#313): a big hook first, then the post,
 * its body read line by line, the comments piling up, the vote and the question. Blurred photo
 * behind so the screen is always full. Colors, tilt and entries come from the reel's theme (#300).
 */
export function Feed({ script, track, photos }: ReelProps) {
  const theme = pickTheme(script.title);
  const { key, order } = useBeat(script, track);
  const { photo, at } = usePhoto(script, track, photos);
  const now = useSeconds();
  const items = feedItems(script);
  const art = hookLayout(script.hook.text);
  const startOf = (beat: string) => clipOf(track, beat)?.start ?? 0;
  // The post capture rides the hook beat (#558), so the thread comes in with the first body line.
  const threadAt = startOf(order[1] ?? 'hook');
  const inHook = now < threadAt - 0.05;

  // Real heights of the items on screen, measured after layout (transforms do not change offsetHeight);
  // the estimate only stands in before the first measure.
  const list = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<number[]>([]);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const hs = [...el.children].map((c) => (c as HTMLElement).offsetHeight);
    if (hs.join() !== measured.join()) setMeasured(hs);
  });
  const heights = items.map((it, i) => measured[i] ?? itemHeight(it, INNER));
  const shown = shownUpTo(items, order, key);
  const prevKey = order[order.indexOf(key) - 1] ?? key;
  const prevShown = shownUpTo(items, order, prevKey);
  const from = scrollTo(heights, prevShown, PANEL_HEIGHT - SLACK, PAD - 8, MIN_PART);
  const to = scrollTo(heights, shown, PANEL_HEIGHT - SLACK, PAD - 8, MIN_PART);
  const ease = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
  const span = [startOf(key), startOf(key) + 0.22];
  const scroll = interpolate(now, span, [from, to], ease);
  // The capture grows with what is on it, so the first seconds never show a big empty panel (#536).
  const height = interpolate(
    now,
    span,
    [
      panelHeight(heights, prevShown, PANEL_HEIGHT, ROOM),
      panelHeight(heights, shown, PANEL_HEIGHT, ROOM),
    ],
    ease,
  );
  const { bump } = punch(now, beatsOf(track), 0.04);
  const tone = PANELS[theme.panel];
  const comments = commentThread(script.reactions ?? [], script.title);
  const commentCount = threadCount(script.post?.comments, comments.length);
  let c = 0;

  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: INK.white, background: theme.background }}>
      {photo?.kind === 'illust' ? (
        // いらすとや drawings are never blurred into a backdrop: a soft glow of the accent instead (#316).
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 38%, ${theme.accent}33, transparent 62%)`,
          }}
        />
      ) : (
        <PhotoView
          photo={photo}
          at={at}
          beats={beatsOf(track)}
          dim={inHook ? 0.25 : 0.55}
          blur={inHook ? 0 : 14}
          style={{ inset: 0 }}
        />
      )}
      {inHook && photos.hook?.kind === 'illust' && (
        <HookArt photo={photos.hook} theme={theme} layout={art} />
      )}
      <Header
        script={script}
        theme={theme}
        at={threadAt}
        inHook={inHook}
        hookTop={photos.hook?.kind === 'illust' ? art.hookTop : 760}
      />
      {!inHook && (
        <Panel at={threadAt} theme={theme} bump={bump} tone={tone} height={height}>
          <div ref={list} style={{ transform: `translateY(${-scroll}px)` }}>
            {items.slice(0, shown).map((it, i) => {
              const comment = it.kind === 'comment' ? comments[c++] : undefined;
              return (
                <div key={i} style={{ display: 'flow-root' }}>
                  <Item
                    item={it}
                    script={script}
                    theme={theme}
                    tone={tone}
                    at={startOf(it.beat)}
                    current={it.beat === key}
                    comment={comment}
                    count={commentCount}
                    pic={
                      it.kind === 'post'
                        ? photos.hook
                        : it.kind === 'line' || it.kind === 'rank'
                          ? photos[it.beat]
                          : undefined
                    }
                  />
                </div>
              );
            })}
          </div>
        </Panel>
      )}
      {photo?.kind === 'illust' && (
        <div
          style={{
            position: 'absolute',
            right: 14,
            bottom: 10,
            padding: '4px 10px',
            borderRadius: 8,
            background: 'rgba(0,0,0,0.55)',
            color: INK.dim,
            fontSize: 20,
          }}
        >
          {photo.credit}
        </div>
      )}
      <Voice track={track} />
    </AbsoluteFill>
  );
}

/** The hook: huge in the middle first, then it shrinks up into the title bar when the thread comes in. */
function Header({
  script,
  theme,
  at,
  inHook,
  hookTop,
}: {
  script: Script;
  theme: Theme;
  at: number;
  inHook: boolean;
  /** Where the big hook sits before it shrinks (lower when a drawing stands above it). */
  hookTop: number;
}) {
  const now = useSeconds();
  const pop = openingPop(usePop(0, 11));
  const look = beatLook(theme, 'hook');
  const move = interpolate(now, [at - 0.05, at + 0.22], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const { width } = HOOK_TEXT;
  const size = interpolate(move, [0, 1], [HOOK_TEXT.size, titleFontSize(script.hook.text, width)]);
  const top = interpolate(move, [0, 1], [hookTop, SAFE.top - 10]);
  const site = script.post?.site;
  return (
    <div
      style={{
        position: 'absolute',
        top,
        left: SAFE.left,
        width,
        textAlign: inHook ? 'center' : theme.titleAlign,
        rotate: `${theme.titleTilt * (1 - move * 0.5)}deg`,
        ...(inHook ? entryStyle(look.entry, pop, look.side) : {}),
      }}
    >
      {site && move > 0.5 && (
        <span
          style={{
            display: 'inline-block',
            marginBottom: 10,
            padding: '6px 18px',
            borderRadius: 99,
            background: theme.accent,
            color: ON_ACCENT,
            fontWeight: 800,
            fontSize: 30,
          }}
        >
          {site} 인기글
        </span>
      )}
      <div
        style={{
          ...HOOK,
          ...STROKE,
          fontSize: size,
          lineHeight: HOOK_TEXT.lineHeight,
          wordBreak: 'keep-all',
          textWrap: 'balance',
        }}
      >
        <Marked text={script.hook.text} mark={script.hook.highlight} accent={theme.accent} />
      </div>
    </div>
  );
}

function Panel({
  at,
  theme,
  bump,
  tone,
  height,
  children,
}: {
  at: number;
  height: number;
  theme: Theme;
  bump: number;
  tone: (typeof PANELS)[keyof typeof PANELS];
  children: ReactNode;
}) {
  const pop = usePop(at, 16, 240);
  return (
    <div
      style={{
        position: 'absolute',
        // A short capture sits a little above the middle of the screen, not stuck under the title.
        top: PANEL.top + (PANEL_HEIGHT - height) * LIFT,
        left: PANEL.left,
        width: PANEL.width,
        height,
        overflow: 'hidden',
        borderRadius: 34,
        background: tone.bg,
        color: tone.text,
        padding: `${PAD - 8}px ${PAD}px 0`,
        boxSizing: 'border-box',
        boxShadow: '0 30px 80px rgba(0,0,0,0.6)',
        transform: `translateY(${(1 - pop) * 260}px) rotate(${theme.titleTilt / 3}deg) scale(${1 + bump * 0.5})`,
        opacity: Math.min(1, pop * 1.6),
      }}
    >
      {children}
    </div>
  );
}

function Item({
  item,
  script,
  theme,
  tone,
  at,
  current,
  comment,
  count,
  pic,
}: {
  /** The drawing or photo attached under this post title or story line (#316). */
  pic?: Photo | undefined;
  item: FeedItem;
  script: Script;
  theme: Theme;
  tone: (typeof PANELS)[keyof typeof PANELS];
  at: number;
  current: boolean;
  comment: ReturnType<typeof commentThread>[number] | undefined;
  count: number;
}) {
  const pop = usePop(at, 16, 260);
  const t = useSeconds();
  const look = beatLook(theme, item.beat);
  const st = ITEM_STYLE[item.kind];
  // Inside the list only sideways or scaling entries: a vertical drop would overlap the item above.
  const entry = look.entry === 'drop' ? 'slide' : look.entry;
  const enter: CSSProperties = item.kind === 'post' ? {} : entryStyle(entry, pop, look.side);
  // The comment being read gets an accent bar on its left.
  const bar: CSSProperties = current
    ? { boxShadow: `inset 10px 0 0 ${theme.accent}`, paddingLeft: 26 }
    : {};

  if (item.kind === 'post')
    return (
      <div style={{ paddingBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 28 }}>
          <span
            style={{
              padding: '6px 16px',
              borderRadius: 99,
              background: tone.chip,
              fontWeight: 800,
            }}
          >
            {script.post?.site ?? '커뮤니티'}
          </span>
          {/* The author's name is hidden, like a careful capture. */}
          <span style={{ width: 140, height: 24, borderRadius: 8, background: tone.line }} />
          <span style={{ color: tone.sub }}>오늘 · 재구성</span>
        </div>
        <div
          style={{
            marginTop: 18,
            fontSize: st.font,
            fontWeight: 900,
            lineHeight: 1.25,
            letterSpacing: '-0.02em',
            wordBreak: 'keep-all',
          }}
        >
          {item.text}
        </div>
        {pic && <Attached photo={pic} at={at} />}
      </div>
    );

  if (item.kind === 'line') {
    const line = script.lines[Number(item.beat.slice(4))];
    return (
      <div
        style={{
          padding: '6px 0 14px',
          fontSize: st.font,
          fontWeight: current ? 700 : 500,
          lineHeight: 1.38,
          color: current ? tone.text : tone.sub,
          wordBreak: 'keep-all',
          ...enter,
        }}
      >
        <Marked
          text={item.text}
          mark={line?.mark ?? ''}
          accent={theme.accent}
          markStyle={{
            background: theme.accent,
            color: ON_ACCENT,
            borderRadius: 8,
            padding: '0 6px',
          }}
        />
        {pic && <Attached photo={pic} at={at} />}
      </div>
    );
  }

  if (item.kind === 'comment' && comment) {
    const first = item.beat === 'reaction0';
    return (
      <>
        {first && (
          <div
            style={{
              marginTop: 10,
              padding: '18px 0 6px',
              borderTop: `2px solid ${tone.line}`,
              fontSize: 30,
              fontWeight: 800,
            }}
          >
            댓글 {count.toLocaleString('ko-KR')}
          </div>
        )}
        <div
          style={{
            display: 'flex',
            gap: 20,
            padding: '18px 0',
            marginLeft: item.reply ? 70 : 0,
            borderBottom: `2px solid ${tone.line}`,
            ...bar,
            ...enter,
          }}
        >
          {item.reply && <div style={{ fontSize: 40, color: tone.sub, marginLeft: -50 }}>ㄴ</div>}
          <div
            style={{
              width: 72,
              height: 72,
              flex: 'none',
              borderRadius: '50%',
              background: comment.avatar,
              color: '#ffffff',
              display: 'grid',
              placeItems: 'center',
              fontSize: 32,
              fontWeight: 800,
            }}
          >
            {comment.nick.slice(0, 1)}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 28 }}>
              <span style={{ fontWeight: 800 }}>{comment.nick}</span>
              <span style={{ color: tone.sub, marginLeft: 12 }}>{comment.ago}</span>
            </div>
            <div
              style={{
                marginTop: 4,
                fontSize: st.font,
                fontWeight: 700,
                lineHeight: 1.35,
                wordBreak: 'keep-all',
              }}
            >
              {item.text}
            </div>
          </div>
        </div>
      </>
    );
  }

  // A TOP3 rank (#476): medal, title and its short note, with a thumbnail of its picture.
  if (item.kind === 'rank' && item.rank)
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 22,
          padding: '20px 0',
          borderBottom: `2px solid ${tone.line}`,
          ...bar,
          ...enter,
        }}
      >
        <div
          style={{
            ...HOOK,
            width: 88,
            height: 88,
            flex: 'none',
            borderRadius: '50%',
            background: MEDAL[item.rank],
            color: '#15151a',
            fontSize: 54,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {item.rank}
        </div>
        <div style={{ flex: 1, minWidth: 0, wordBreak: 'keep-all' }}>
          <div style={{ fontSize: st.font, fontWeight: 900, lineHeight: 1.2 }}>{item.text}</div>
          {item.note && (
            <div style={{ marginTop: 6, fontSize: 36, fontWeight: 600, color: tone.sub }}>
              {item.note}
            </div>
          )}
        </div>
        {pic && <Thumb photo={pic} at={at} />}
      </div>
    );

  // Our own view (#395): set apart from the comments so it reads as the channel talking.
  if (item.kind === 'take')
    return (
      <div
        style={{
          margin: '18px 0 8px',
          padding: '18px 24px 22px',
          borderRadius: 22,
          border: `4px solid ${theme.accent}`,
          ...enter,
        }}
      >
        <div style={{ fontSize: 28, fontWeight: 800, color: tone.sub }}>🎙️ 내 생각</div>
        <div
          style={{
            marginTop: 8,
            fontSize: st.font,
            fontWeight: 900,
            lineHeight: 1.25,
            wordBreak: 'keep-all',
          }}
        >
          {item.text}
        </div>
      </div>
    );

  if (item.kind === 'vote' && script.vote) {
    const choice = (n: 1 | 2, text: string, color: string, delay: number) => (
      <Choice key={n} n={n} at={at + delay} border={tone.line}>
        <div
          style={{
            ...HOOK,
            width: 74,
            height: 74,
            flex: 'none',
            borderRadius: '50%',
            background: color,
            color: '#ffffff',
            fontSize: 48,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {n}
        </div>
        <div style={{ ...HOOK, fontSize: 52, lineHeight: 1.15, wordBreak: 'keep-all' }}>{text}</div>
      </Choice>
    );
    return (
      <div style={{ padding: '26px 0 20px', ...enter }}>
        <div style={{ ...HOOK, fontSize: st.font, lineHeight: 1.2 }}>🗳️ {script.vote.question}</div>
        {choice(1, script.vote.a, '#2f6bff', 0.25)}
        {choice(2, script.vote.b, '#d6294a', 0.5)}
      </div>
    );
  }

  // The question that ends the reel, with the "comment below" call.
  return (
    <div style={{ padding: '30px 0 40px', textAlign: 'center', ...enter }}>
      <div style={{ ...HOOK, fontSize: st.font, lineHeight: 1.2, wordBreak: 'keep-all' }}>
        {item.text}
      </div>
      {voteFirst(script) && script.vote && (
        // The vote was asked up front (#702) and has scrolled away: name the two choices again.
        <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 20 }}>
          {(
            [
              [1, script.vote.a, '#2f6bff'],
              [2, script.vote.b, '#d6294a'],
            ] as const
          ).map(([n, text, color]) => (
            <div
              key={n}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                maxWidth: 400,
                padding: '10px 20px 10px 10px',
                borderRadius: 99,
                background: tone.chip,
                color: tone.text,
                ...HOOK,
                fontSize: 36,
                lineHeight: 1.15,
                wordBreak: 'keep-all',
                textAlign: 'left',
              }}
            >
              <span
                style={{
                  flex: 'none',
                  width: 50,
                  height: 50,
                  borderRadius: '50%',
                  background: color,
                  color: '#ffffff',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {n}
              </span>
              {text}
            </div>
          ))}
        </div>
      )}
      <div
        style={{
          display: 'inline-block',
          marginTop: 26,
          padding: '16px 32px',
          borderRadius: 99,
          background: theme.accent,
          color: ON_ACCENT,
          ...HOOK,
          fontSize: 42,
          transform: `translateY(${Math.sin((t - at) * 5) * 6}px)`,
        }}
      >
        댓글로 알려 주세요 👇
      </div>
    </div>
  );
}

/** A vote choice row that slides in from its side. */
function Choice({
  n,
  at,
  border,
  children,
}: {
  n: 1 | 2;
  at: number;
  border: string;
  children: ReactNode;
}) {
  const p = usePop(at, 14, 240);
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 22,
        marginTop: 16,
        padding: '18px 24px',
        borderRadius: 22,
        border: '3px solid ' + border,
        transform: 'translateX(' + (1 - p) * (n === 1 ? -120 : 120) + 'px)',
        opacity: p,
      }}
    >
      {children}
    </div>
  );
}

/**
 * A picture attached to the post, like an image in a community post (#316). いらすとや drawings sit
 * whole on white (they are drawn for white paper); photos fill a rounded frame.
 */
function Attached({ photo, at }: { photo: Photo; at: number }) {
  const pop = usePop(at + 0.08, 14, 220);
  const illust = photo.kind === 'illust';
  return (
    <div
      style={{
        marginTop: 14,
        height: 360,
        borderRadius: 22,
        overflow: 'hidden',
        background: illust ? '#ffffff' : '#000000',
        display: 'grid',
        placeItems: 'center',
        transform: `scale(${0.9 + 0.1 * pop})`,
        opacity: Math.min(1, pop * 1.5),
      }}
    >
      <Img
        src={staticFile(photo.file)}
        style={
          illust
            ? { maxHeight: 330, maxWidth: '86%', objectFit: 'contain' }
            : { width: '100%', height: '100%', objectFit: 'cover' }
        }
      />
    </div>
  );
}

/** A small square picture beside a TOP3 rank (#476). */
function Thumb({ photo, at }: { photo: Photo; at: number }) {
  const pop = usePop(at + 0.08, 14, 220);
  return (
    <div
      style={{
        width: 170,
        height: 170,
        flex: 'none',
        borderRadius: 20,
        overflow: 'hidden',
        background: photo.kind === 'illust' ? '#ffffff' : '#000000',
        display: 'grid',
        placeItems: 'center',
        transform: `scale(${0.85 + 0.15 * pop})`,
        opacity: Math.min(1, pop * 1.5),
      }}
    >
      <Img
        src={staticFile(photo.file)}
        style={
          photo.kind === 'illust'
            ? { maxWidth: '88%', maxHeight: '88%', objectFit: 'contain' }
            : { width: '100%', height: '100%', objectFit: 'cover' }
        }
      />
    </div>
  );
}

/** The hook's drawing, big above the hook line, bobbing a little (#316). */
function HookArt({
  photo,
  theme,
  layout,
}: {
  photo: Photo;
  theme: Theme;
  layout: ReturnType<typeof hookLayout>;
}) {
  const pop = openingPop(usePop(0, 12, 200));
  const t = useSeconds();
  return (
    <div
      style={{
        position: 'absolute',
        top: layout.artTop,
        left: layout.artLeft,
        width: layout.artWidth,
        height: layout.artHeight,
        borderRadius: 48,
        background: '#ffffff',
        display: 'grid',
        placeItems: 'center',
        boxShadow: `0 0 0 10px ${theme.accent}, 0 30px 80px rgba(0,0,0,0.55)`,
        transform: `rotate(${theme.titleTilt}deg) translateY(${Math.sin(t * 4) * 8}px) scale(${0.7 + 0.3 * pop})`,
        opacity: Math.min(1, pop * 1.5),
      }}
    >
      <Img
        src={staticFile(photo.file)}
        style={{ maxWidth: '84%', maxHeight: '84%', objectFit: 'contain' }}
      />
    </div>
  );
}
