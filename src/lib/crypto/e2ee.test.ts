import { describe, expect, it } from 'vitest';

import {
  CryptoError,
  decryptDirect,
  decryptFile,
  decryptGroup,
  encryptDirect,
  encryptFile,
  encryptGroup,
  generateGroupKey,
  generateKeyPair,
  keyFingerprint,
  openDirect,
  publicKeyFromSecret,
  safetyNumber,
  sealDirect,
  unwrapGroupKey,
  wrapGroupKey,
} from './e2ee';

describe('direct X25519 messages', () => {
  const alice = generateKeyPair();
  const bob = generateKeyPair();

  it('lets the recipient and the sender read the same ciphertext', () => {
    const envelope = encryptDirect('See you at the trailhead.', alice.secretKey, bob.publicKey);
    expect(decryptDirect(envelope, bob.secretKey, alice.publicKey)).toBe('See you at the trailhead.');
    expect(decryptDirect(envelope, alice.secretKey, bob.publicKey)).toBe('See you at the trailhead.');
  });

  it('rejects a third party and a tampered ciphertext', () => {
    const carol = generateKeyPair();
    const envelope = encryptDirect('private', alice.secretKey, bob.publicKey);
    expect(() => decryptDirect(envelope, carol.secretKey, alice.publicKey)).toThrow(CryptoError);

    const tampered = { ...envelope, ciphertext: flipBase64(envelope.ciphertext) };
    expect(() => decryptDirect(tampered, bob.secretKey, alice.publicKey)).toThrow(CryptoError);
  });

  it('round-trips a sealed payload and recovers the public key from the secret', () => {
    const body = sealDirect({ text: 'Locked.' }, alice.secretKey, bob.publicKey);
    expect(openDirect(body, bob.secretKey, alice.publicKey).text).toBe('Locked.');
    expect(publicKeyFromSecret(alice.secretKey)).toBe(alice.publicKey);
  });
});

describe('group session keys', () => {
  it('distributes one key that every member can unwrap', () => {
    const admin = generateKeyPair();
    const members = [generateKeyPair(), generateKeyPair(), generateKeyPair()];
    const groupKey = generateGroupKey();

    const wrapped = members.map((member) => wrapGroupKey(groupKey, admin.secretKey, member.publicKey));
    wrapped.forEach((copy, index) => {
      expect(unwrapGroupKey(copy, members[index].secretKey, admin.publicKey)).toBe(groupKey);
    });

    const outsider = generateKeyPair();
    expect(() => unwrapGroupKey(wrapped[0], outsider.secretKey, admin.publicKey)).toThrow(CryptoError);

    const envelope = encryptGroup('Saturday still works.', groupKey);
    members.forEach((member) => {
      const key = unwrapGroupKey(
        wrapGroupKey(groupKey, admin.secretKey, member.publicKey),
        member.secretKey,
        admin.publicKey,
      );
      expect(decryptGroup(envelope, key)).toBe('Saturday still works.');
    });
  });
});

describe('file encryption', () => {
  it('round-trips bytes with a fresh file key', () => {
    const original = naclRandom(64);
    const encrypted = encryptFile(original);
    const opened = decryptFile(encrypted.ciphertext, encrypted.fileKey, encrypted.nonce);
    expect(Array.from(opened)).toEqual(Array.from(original));
    expect(() => decryptFile(encrypted.ciphertext, generateGroupKey(), encrypted.nonce)).toThrow(CryptoError);
  });
});

describe('safety numbers', () => {
  const alice = generateKeyPair();
  const bob = generateKeyPair();

  it('is stable, symmetric, and grouped into 5-digit blocks', () => {
    const number = safetyNumber(alice.publicKey, bob.publicKey);
    expect(number).toBe(safetyNumber(bob.publicKey, alice.publicKey));
    expect(number).toMatch(/^(\d{5} ){11}\d{5}$/);
    expect(safetyNumber(alice.publicKey, generateKeyPair().publicKey)).not.toBe(number);
    expect(keyFingerprint(alice.publicKey)).toMatch(/^(\d{5} ){5}\d{5}$/);
  });
});

function flipBase64(value: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const index = value.search(/[A-Za-z0-9+/]/);
  const current = value[index];
  const next = alphabet[(alphabet.indexOf(current) + 17) % alphabet.length];
  return `${value.slice(0, index)}${next}${value.slice(index + 1)}`;
}

function naclRandom(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  for (let index = 0; index < size; index += 1) bytes[index] = (index * 17 + 3) % 256;
  return bytes;
}
