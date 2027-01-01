/**
 * The author's name for a Commons photo (#950). CC BY only allows reuse with the author named, and
 * the author field is free text: "The original uploader was X at Korean Wikipedia." or
 * "The user's homepage" went on screen as if it were a name.
 */
export interface Author {
  artist?: string | undefined;
  attribution?: string | undefined;
  /** Commons calls it "Credit": where the file came from. */
  source?: string | undefined;
  user?: string | undefined;
  /** Public domain. */
  free?: boolean;
}

/** Room for a name in the corner of the frame. */
const MAX = 40;
/** More than any real field; keeps the patterns below quick. */
const READ = 4000;

export const plain = (html: string) =>
  html
    .replace(/<span style="display: ?none;?">[^<]*<\/span>/g, '')
    .replace(/<[^<>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Text that names nobody. */
const NOBODY =
  /^(null|저자|미상.*|anonymous|unknown( author)?|the user's homepage|own work|not (researched|recorded)|n\/a)$|unknown|미상|\bnotified if you use\b|^you may select the license\b/i;

/** Sentences around a name: a file that was moved here by someone else. */
const MOVED = [
  /^(?:the )?original uploader was (.+?) at \S.*$/i,
  /^no machine-readable author provided\. (.+?) assumed\b.*$/i,
];

/** A picture put together from others lists them as "<a>file.jpg</a>: <a>author</a>" (#1164). */
const PART = /\.(?:jpe?g|png|tiff?|svg|gif)<\/a>: ?(?:<a [^<>]*>)?([^<>]+)/gi;

const partNames = (html: string) =>
  [...new Set([...html.matchAll(PART)].map((m) => m[1]!.trim()))].join(', ');

function nameIn(text: string): string {
  let s = text;
  for (const r of MOVED) s = s.replace(r, '$1');
  s = s
    .replace(/^\[?I, (.+?), took this photograph.*$/i, '$1')
    .replace(/^taken by (?:user:)?(.+?) and released into\b.*$/i, '$1')
    .replace(/\. original uploader was .*$/i, '')
    .replace(/ \(talk\) \d.*$/i, '')
    .replace(/ - user: .*$/i, '')
    .replace(/^(?:(?:image )?credit: ?|photo(?:graph)? by |by )/i, '')
    .replace(/ ?\(? ?https?:\/\/\S+/g, '')
    .trim();
  return NOBODY.test(s) ? '' : s;
}

/**
 * Cut after a whole name, marked "외" (and others). Public domain asks for no name, and its
 * signatures often end in the agency the description groups by: those are only cut to fit.
 */
function short(name: string, free: boolean): string {
  if (name.length <= MAX) return name;
  if (free) return name.slice(0, MAX).trim();
  const who = name.replace(/ \([^()]*\)$/, '').replace(/ from .*$/, '');
  if (who.length <= MAX) return who;
  const head = who.slice(0, MAX + 1);
  const at = Math.max(head.lastIndexOf(', '), head.lastIndexOf(' ('), head.lastIndexOf('/'));
  const cut = at > 8 ? at : head.lastIndexOf(' ');
  return `${head.slice(0, cut > 8 ? cut : MAX).replace(/[,;/ ]+$/, '')} 외`;
}

/** Who to name, or '' when nobody is known. */
export function creditName({ artist, attribution, source, user, free = false }: Author): string {
  const raw = (artist ?? '').slice(0, READ);
  const by = partNames(raw) || plain(raw);
  const asked = nameIn(plain((attribution ?? '').slice(0, READ)));
  const name = nameIn(by);
  if (name) return short(asked && MOVED.some((r) => r.test(by)) ? asked : name, free);
  if (asked) return short(asked, free);
  const from = (source ?? '').slice(0, READ);
  const flickr = /flickr\.com\/photos\/([\w@.-]{1,40})\//.exec(from)?.[1];
  if (flickr) return `${flickr} (Flickr)`;
  if (/\/\/wellcome(collection|images)\.org\//.test(from)) return 'Wellcome Collection';
  // Whoever put it on Commons is the author only when they say so.
  return /^own work\b/i.test(plain(from)) ? short(user ?? '', free) : '';
}
