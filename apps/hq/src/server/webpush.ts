/**
 * Web Push with WebCrypto only (works in Workers and Node): RFC 8291 message encryption
 * (aes128gcm) and RFC 8292 VAPID. No library, no paid service.
 */

export interface PushSubscriptionKeys {
  endpoint: string;
  /** Browser's P-256 public key, base64url. */
  p256dh: string;
  /** Browser's auth secret, base64url. */
  auth: string;
}

export interface VapidKeys {
  /** Uncompressed P-256 point, base64url (what the browser's applicationServerKey wants). */
  publicKey: string;
  /** Private key as JWK (kept in D1, never sent out). */
  privateJwk: JsonWebKey;
}

export interface PushMessage {
  title: string;
  body: string;
  url: string;
}

const enc = new TextEncoder();
const RECORD_SIZE = 4096;
/** Our address for push services, as RFC 8292 asks (no e-mail on purpose). */
const SUBJECT = 'https://mingdom-hq.supersfel.workers.dev';

export function b64url(bytes: Uint8Array | ArrayBuffer): string {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64url(value: string): Uint8Array<ArrayBuffer> {
  const s = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

const concat = (...parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) {
    out.set(p, i);
    i += p.length;
  }
  return out;
};

async function hmac(
  key: Uint8Array<ArrayBuffer>,
  data: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

export async function createVapidKeys(): Promise<VapidKeys> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  return {
    publicKey: b64url(await crypto.subtle.exportKey('raw', pair.publicKey)),
    privateJwk: await crypto.subtle.exportKey('jwk', pair.privateKey),
  };
}

/** `Authorization` header value: a 12-hour ES256 JWT for the push service's origin. */
export async function vapidHeader(endpoint: string, keys: VapidKeys, now = new Date()) {
  const header = b64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64url(
    enc.encode(
      JSON.stringify({
        aud: new URL(endpoint).origin,
        exp: Math.floor(now.getTime() / 1000) + 12 * 3600,
        sub: SUBJECT,
      }),
    ),
  );
  const key = await crypto.subtle.importKey(
    'jwk',
    keys.privateJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  // WebCrypto returns r||s, which is exactly the JWS ES256 signature format.
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    enc.encode(`${header}.${claims}`),
  );
  return `vapid t=${header}.${claims}.${b64url(sig)}, k=${keys.publicKey}`;
}

/** One aes128gcm record readable only by the browser that made `sub` (RFC 8291). */
export async function encryptPayload(
  sub: PushSubscriptionKeys,
  text: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublic = fromB64url(sub.p256dh);
  const authSecret = fromB64url(sub.auth);
  const local = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey(
    'raw',
    uaPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const ecdh = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256),
  );

  const prkKey = await hmac(authSecret, ecdh);
  const ikm = await hmac(
    prkKey,
    concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])),
  );
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, enc.encode('Content-Encoding: aes128gcm\0\x01'))).slice(0, 16);
  const nonce = (await hmac(prk, enc.encode('Content-Encoding: nonce\0\x01'))).slice(0, 12);

  const plain = concat(enc.encode(text), new Uint8Array([2]));
  if (plain.length + 16 > RECORD_SIZE - 86) throw new Error('push message too long');
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, plain),
  );

  const head = new Uint8Array(21);
  head.set(salt, 0);
  new DataView(head.buffer).setUint32(16, RECORD_SIZE);
  head[20] = asPublic.length;
  return concat(head, asPublic, ct);
}

/** 'gone' = the browser unsubscribed (delete it); 'failed' = try again next time. */
export async function sendPush(
  sub: PushSubscriptionKeys,
  message: PushMessage,
  keys: VapidKeys,
  fetchImpl: typeof fetch = fetch,
): Promise<'sent' | 'gone' | 'failed'> {
  const body = await encryptPayload(sub, JSON.stringify(message));
  const res = await fetchImpl(sub.endpoint, {
    method: 'POST',
    headers: {
      authorization: await vapidHeader(sub.endpoint, keys),
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      ttl: '86400',
      urgency: 'normal',
    },
    body,
  });
  if (res.status === 404 || res.status === 410) return 'gone';
  return res.ok ? 'sent' : 'failed';
}
