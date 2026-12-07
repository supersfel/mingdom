import { describe, expect, it, vi } from 'vitest';
import {
  b64url,
  createVapidKeys,
  encryptPayload,
  fromB64url,
  sendPush,
  vapidHeader,
} from './webpush.ts';

const enc = new TextEncoder();
const concat = (...a: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of a) (out.set(x, i), (i += x.length));
  return out;
};
const hmac = async (key: Uint8Array<ArrayBuffer>, data: Uint8Array<ArrayBuffer>) =>
  new Uint8Array(
    await crypto.subtle.sign(
      'HMAC',
      await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
      data,
    ),
  );

/** A browser's side: its keys, and RFC 8291 decryption (what the phone does). */
async function browser() {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])) as CryptoKeyPair;
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const decrypt = async (body: Uint8Array<ArrayBuffer>) => {
    const salt = body.slice(0, 16);
    const idlen = body[20]!;
    const asPub = body.slice(21, 21 + idlen);
    const ct = body.slice(21 + idlen);
    const asKey = await crypto.subtle.importKey(
      'raw',
      asPub,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      [],
    );
    const ecdh = new Uint8Array(
      await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, pair.privateKey, 256),
    );
    const prkKey = await hmac(auth, ecdh);
    const ikm = await hmac(
      prkKey,
      concat(enc.encode('WebPush: info\0'), pub, asPub, new Uint8Array([1])),
    );
    const prk = await hmac(salt, ikm);
    const cek = (await hmac(prk, enc.encode('Content-Encoding: aes128gcm\0\x01'))).slice(0, 16);
    const nonce = (await hmac(prk, enc.encode('Content-Encoding: nonce\0\x01'))).slice(0, 12);
    const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
    const plain = new Uint8Array(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, ct),
    );
    expect(plain[plain.length - 1]).toBe(2); // last-record delimiter
    return new TextDecoder().decode(plain.slice(0, -1));
  };
  return {
    sub: {
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
      p256dh: b64url(pub),
      auth: b64url(auth),
    },
    decrypt,
  };
}

describe('encryptPayload (RFC 8291 aes128gcm)', () => {
  it('can only be read by the subscribed browser, and reads back the same message', async () => {
    const b = await browser();
    const body = await encryptPayload(b.sub, '{"title":"새 릴스가 나왔어요"}');
    expect(new DataView(body.buffer, body.byteOffset).getUint32(16)).toBe(4096);
    expect(await b.decrypt(body)).toBe('{"title":"새 릴스가 나왔어요"}');
  });
});

describe('vapidHeader', () => {
  it('is a JWT for the push service origin, signed by our key, with our public key', async () => {
    const keys = await createVapidKeys();
    const h = await vapidHeader(
      'https://fcm.googleapis.com/fcm/send/abc',
      keys,
      new Date('2026-12-07T00:00:00Z'),
    );
    const m = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(h);
    expect(m).not.toBeNull();
    const claims = JSON.parse(new TextDecoder().decode(fromB64url(m![2]!)));
    expect(claims.aud).toBe('https://fcm.googleapis.com');
    expect(claims.exp).toBe(Date.parse('2026-12-07T12:00:00Z') / 1000);
    expect(m![4]).toBe(keys.publicKey);
    const pub = await crypto.subtle.importKey(
      'raw',
      fromB64url(keys.publicKey),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pub,
      fromB64url(m![3]!),
      enc.encode(`${m![1]}.${m![2]}`),
    );
    expect(ok).toBe(true);
  });
});

describe('sendPush', () => {
  it('posts the encrypted message and says when the subscription is gone', async () => {
    const b = await browser();
    const keys = await createVapidKeys();
    const fetchImpl = vi.fn(async () => new Response(null, { status: 410 }));
    const r = await sendPush(b.sub, { title: 't', body: 'b', url: '/' }, keys, fetchImpl as never);
    expect(r).toBe('gone');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(b.sub.endpoint);
    const headers = init.headers as Record<string, string>;
    expect(headers['content-encoding']).toBe('aes128gcm');
    expect(headers.ttl).toBe('86400');
    expect(headers.authorization).toMatch(/^vapid t=/);
    expect(JSON.parse(await b.decrypt(init.body as Uint8Array<ArrayBuffer>))).toEqual({
      title: 't',
      body: 'b',
      url: '/',
    });
  });
});
