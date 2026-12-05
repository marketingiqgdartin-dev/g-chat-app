import { Platform } from 'react-native';

import { decryptFile, encryptFile } from '@/src/lib/crypto/e2ee';
import { createId } from '@/src/lib/id';
import { requireSupabase } from '@/src/lib/supabase';

export async function readUriBytes(uri: string): Promise<Uint8Array> {
  if (Platform.OS !== 'web' && (uri.startsWith('file:') || uri.startsWith('content:'))) {
    try {
      const filesystem = await import('expo-file-system');
      const file = new filesystem.File(uri);
      return await file.bytes();
    } catch {
      // Fall through to fetch for content the file API cannot open.
    }
  }
  const response = await fetch(uri);
  if (!response.ok) throw new Error('Could not read the attachment');
  return new Uint8Array(await response.arrayBuffer());
}

export async function bytesToLocalUri(bytes: Uint8Array, mime: string, name: string): Promise<string> {
  if (Platform.OS === 'web') {
    const copy = new Uint8Array(bytes);
    return URL.createObjectURL(new Blob([copy], { type: mime }));
  }
  const filesystem = await import('expo-file-system');
  const safeName = name.replace(/[^\w.-]+/g, '_') || `${createId()}.bin`;
  const file = new filesystem.File(filesystem.Paths.cache, safeName);
  if (!file.exists) file.create();
  await file.write(bytes);
  return file.uri;
}

export async function uploadEncryptedAttachment(
  ownerId: string,
  conversationId: string,
  bytes: Uint8Array,
): Promise<{ path: string; fileKey: string; fileNonce: string }> {
  const encrypted = encryptFile(bytes);
  const path = `${ownerId}/${conversationId}/${createId()}`;
  const client = requireSupabase();
  const body = new Uint8Array(encrypted.ciphertext);
  const { error } = await client.storage.from('media').upload(path, body, {
    contentType: 'application/octet-stream',
    upsert: false,
  });
  if (error) throw error;
  return { path, fileKey: encrypted.fileKey, fileNonce: encrypted.nonce };
}

export async function downloadDecryptedAttachment(
  storageUrl: string,
  fileKey: string,
  fileNonce: string,
  mime: string,
  name: string,
): Promise<string> {
  const path = storageUrl.replace(/^storage:\/\/media\//, '');
  const client = requireSupabase();
  const { data, error } = await client.storage.from('media').download(path);
  if (error || !data) throw error ?? new Error('Attachment missing');
  const cipher = new Uint8Array(await data.arrayBuffer());
  const plain = decryptFile(cipher, fileKey, fileNonce);
  return bytesToLocalUri(plain, mime, name);
}

export async function uploadAvatar(ownerId: string, bytes: Uint8Array, mime: string): Promise<string> {
  const extension = mime.includes('png') ? 'png' : 'jpg';
  const path = `${ownerId}/avatar.${extension}`;
  const client = requireSupabase();
  const { error } = await client.storage.from('avatars').upload(path, new Uint8Array(bytes), {
    contentType: mime,
    upsert: true,
  });
  if (error) throw error;
  const { data } = client.storage.from('avatars').getPublicUrl(path);
  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function uploadStatusImage(ownerId: string, bytes: Uint8Array, mime: string): Promise<string> {
  const path = `${ownerId}/${createId()}`;
  const client = requireSupabase();
  const { error } = await client.storage.from('status-media').upload(path, new Uint8Array(bytes), {
    contentType: mime,
    upsert: false,
  });
  if (error) throw error;
  const { data, error: signError } = await client.storage.from('status-media').createSignedUrl(path, 60 * 60 * 24);
  if (signError || !data) throw signError ?? new Error('Could not sign the status image');
  return data.signedUrl;
}
