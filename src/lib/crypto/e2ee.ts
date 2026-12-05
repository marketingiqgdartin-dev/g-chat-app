import nacl from 'tweetnacl';
import naclUtil from 'tweetnacl-util';

/**
 * Client-side end-to-end encryption for G-Chat.
 *
 * 1:1 chats derive an X25519 shared secret with `nacl.box.before`
 * (crypto_box_beforenm) and seal the payload with `secretbox`. Both
 * participants can open the same ciphertext, including the sender.
 *
 * Group chats generate a random symmetric session key, seal messages with
 * `secretbox`, and distribute that key to each member with `nacl.box`.
 */

export class CryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CryptoError';
  }
}

export type KeyPair = {
  publicKey: string;
  secretKey: string;
};

export type DirectEnvelope = {
  v: 1;
  kind: 'direct';
  nonce: string;
  ciphertext: string;
};

export type GroupEnvelope = {
  v: 1;
  kind: 'group';
  nonce: string;
  ciphertext: string;
};

export type Envelope = DirectEnvelope | GroupEnvelope;

export type WrappedKey = {
  nonce: string;
  ciphertext: string;
};

export type PlainPayload = {
  text: string;
  media?: {
    mime: string;
    name: string;
    size: number;
    durationMs?: number;
    encrypted?: boolean;
  };
  fileKey?: string;
  fileNonce?: string;
};

function encode(bytes: Uint8Array): string {
  return naclUtil.encodeBase64(bytes);
}

function decode(value: string): Uint8Array {
  return naclUtil.decodeBase64(value);
}

export function generateKeyPair(): KeyPair {
  const pair = nacl.box.keyPair();
  return { publicKey: encode(pair.publicKey), secretKey: encode(pair.secretKey) };
}

export function publicKeyFromSecret(secretKey: string): string {
  const pair = nacl.box.keyPair.fromSecretKey(decode(secretKey));
  return encode(pair.publicKey);
}

export function sharedSecret(mySecretKey: string, theirPublicKey: string): Uint8Array {
  return nacl.box.before(decode(theirPublicKey), decode(mySecretKey));
}

export function encryptDirect(plaintext: string, mySecretKey: string, theirPublicKey: string): DirectEnvelope {
  const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
  const ciphertext = nacl.secretbox(naclUtil.decodeUTF8(plaintext), nonce, sharedSecret(mySecretKey, theirPublicKey));
  return { v: 1, kind: 'direct', nonce: encode(nonce), ciphertext: encode(ciphertext) };
}

export function decryptDirect(envelope: DirectEnvelope, mySecretKey: string, theirPublicKey: string): string {
  const opened = nacl.secretbox.open(
    decode(envelope.ciphertext),
    decode(envelope.nonce),
    sharedSecret(mySecretKey, theirPublicKey),
  );
  if (!opened) throw new CryptoError('Unable to decrypt message');
  return naclUtil.encodeUTF8(opened);
}

export function generateGroupKey(): string {
  return encode(nacl.randomBytes(nacl.secretbox.keyLength));
}

export function wrapGroupKey(groupKey: string, senderSecretKey: string, recipientPublicKey: string): WrappedKey {
  const nonce = nacl.randomBytes(nacl.box.nonceLength);
  const ciphertext = nacl.box(decode(groupKey), nonce, decode(recipientPublicKey), decode(senderSecretKey));
  return { nonce: encode(nonce), ciphertext: encode(ciphertext) };
}

export function unwrapGroupKey(wrapped: WrappedKey, recipientSecretKey: string, senderPublicKey: string): string {
  const opened = nacl.box.open(
    decode(wrapped.ciphertext),
    decode(wrapped.nonce),
    decode(senderPublicKey),
    decode(recipientSecretKey),
  );
  if (!opened) throw new CryptoError('Unable to unwrap group key');
  return encode(opened);
}

export function encryptGroup(plaintext: string, groupKey: string): GroupEnvelope {
  const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
  const ciphertext = nacl.secretbox(naclUtil.decodeUTF8(plaintext), nonce, decode(groupKey));
  return { v: 1, kind: 'group', nonce: encode(nonce), ciphertext: encode(ciphertext) };
}

export function decryptGroup(envelope: GroupEnvelope, groupKey: string): string {
  const opened = nacl.secretbox.open(decode(envelope.ciphertext), decode(envelope.nonce), decode(groupKey));
  if (!opened) throw new CryptoError('Unable to decrypt message');
  return naclUtil.encodeUTF8(opened);
}

export function encryptFile(data: Uint8Array): { fileKey: string; nonce: string; ciphertext: Uint8Array } {
  const key = nacl.randomBytes(nacl.secretbox.keyLength);
  const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
  const ciphertext = nacl.secretbox(data, nonce, key);
  return { fileKey: encode(key), nonce: encode(nonce), ciphertext };
}

export function decryptFile(ciphertext: Uint8Array, fileKey: string, nonce: string): Uint8Array {
  const opened = nacl.secretbox.open(ciphertext, decode(nonce), decode(fileKey));
  if (!opened) throw new CryptoError('Unable to decrypt file');
  return opened;
}

export function serializeEnvelope(envelope: Envelope): string {
  return JSON.stringify(envelope);
}

export function parseEnvelope(body: string): Envelope | null {
  try {
    const value = JSON.parse(body) as Partial<Envelope>;
    if (!value || value.v !== 1) return null;
    if (value.kind !== 'direct' && value.kind !== 'group') return null;
    if (typeof value.nonce !== 'string' || typeof value.ciphertext !== 'string') return null;
    if (!value.nonce || !value.ciphertext) return null;
    return value as Envelope;
  } catch {
    return null;
  }
}

export function encodePayload(payload: PlainPayload): string {
  return JSON.stringify(payload);
}

export function decodePayload(serialized: string): PlainPayload {
  try {
    const value = JSON.parse(serialized) as Partial<PlainPayload>;
    if (value && typeof value.text === 'string') {
      return {
        text: value.text,
        media: value.media,
        fileKey: value.fileKey,
        fileNonce: value.fileNonce,
      };
    }
  } catch {
    // Older or system rows may be raw text.
  }
  return { text: serialized };
}

export function sealDirect(payload: PlainPayload, mySecretKey: string, theirPublicKey: string): string {
  return serializeEnvelope(encryptDirect(encodePayload(payload), mySecretKey, theirPublicKey));
}

export function openDirect(body: string, mySecretKey: string, theirPublicKey: string): PlainPayload {
  const envelope = parseEnvelope(body);
  if (!envelope || envelope.kind !== 'direct') throw new CryptoError('Invalid direct envelope');
  return decodePayload(decryptDirect(envelope, mySecretKey, theirPublicKey));
}

export function sealGroup(payload: PlainPayload, groupKey: string): string {
  return serializeEnvelope(encryptGroup(encodePayload(payload), groupKey));
}

export function openGroup(body: string, groupKey: string): PlainPayload {
  const envelope = parseEnvelope(body);
  if (!envelope || envelope.kind !== 'group') throw new CryptoError('Invalid group envelope');
  return decodePayload(decryptGroup(envelope, groupKey));
}

function compareBytes(left: Uint8Array, right: Uint8Array): number {
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return left.length - right.length;
}

function digitsFromHash(hash: Uint8Array, count: number): string {
  let digits = '';
  for (let index = 0; index < count; index += 1) {
    digits += String(hash[index] % 10);
  }
  const groups: string[] = [];
  for (let index = 0; index < digits.length; index += 5) {
    groups.push(digits.slice(index, index + 5));
  }
  return groups.join(' ');
}

/** Numeric safety number. Order of the two public keys does not matter. */
export function safetyNumber(publicKeyA: string, publicKeyB: string): string {
  const left = decode(publicKeyA);
  const right = decode(publicKeyB);
  const [first, second] = compareBytes(left, right) <= 0 ? [left, right] : [right, left];
  const combined = new Uint8Array(first.length + second.length);
  combined.set(first, 0);
  combined.set(second, first.length);
  return digitsFromHash(nacl.hash(combined), 60);
}

export function keyFingerprint(publicKey: string): string {
  return digitsFromHash(nacl.hash(decode(publicKey)), 30);
}
