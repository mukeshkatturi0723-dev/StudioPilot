import { createFalClient } from '@fal-ai/client';
import crypto from 'node:crypto';
import { getFalApiKey } from '../config/env.ts';
import { AppConfigError } from './errorUtils.ts';

export interface UploadedAttachmentRecord {
  id: string;
  name: string;
  type: 'image';
  mimeType: string;
  sizeBytes: number;
  falUrl: string;
  createdAt: number;
}

const MAX_STORED_UPLOADS = 200;
const ATTACHMENT_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

/**
 * Strict HTTPS allowlist for fal.ai CDN hosts (prevents SSRF in editing & downloads).
 */
export function isAllowedFalMediaUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'fal.media' || host.endsWith('.fal.media');
  } catch {
    return false;
  }
}

export class StorageService {
  private readonly store = new Map<string, UploadedAttachmentRecord>();

  private pruneExpired(): void {
    const now = Date.now();
    for (const [key, record] of this.store) {
      if (now - record.createdAt > ATTACHMENT_TTL_MS) {
        this.store.delete(key);
      }
    }
    while (this.store.size >= MAX_STORED_UPLOADS) {
      const oldestKey = this.store.keys().next().value;
      if (!oldestKey) break;
      this.store.delete(oldestKey);
    }
  }

  public async uploadImage(file: {
    buffer: Buffer;
    originalname: string;
    mimetype: string;
    size: number;
  }): Promise<Omit<UploadedAttachmentRecord, 'createdAt'>> {
    const apiKey = getFalApiKey();
    if (!apiKey) {
      throw new AppConfigError(
        'FAL_KEY is not configured on the server. Add a valid FAL_KEY to your .env file and restart the backend.'
      );
    }

    const client = createFalClient({ credentials: apiKey });
    const blob = new Blob([new Uint8Array(file.buffer)], {
      type: file.mimetype,
    });

    const falUrl = await client.storage.upload(blob);
    const id = `att_${crypto.randomUUID()}`;

    this.pruneExpired();

    const record: UploadedAttachmentRecord = {
      id,
      name: file.originalname,
      type: 'image',
      mimeType: file.mimetype,
      sizeBytes: file.size,
      falUrl,
      createdAt: Date.now(),
    };

    this.store.set(id, record);

    return {
      id: record.id,
      name: record.name,
      type: record.type,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      falUrl: record.falUrl,
    };
  }

  public resolveAttachmentIds(ids: string[]): {
    found: UploadedAttachmentRecord[];
    missing: string[];
  } {
    this.pruneExpired();
    const found: UploadedAttachmentRecord[] = [];
    const missing: string[] = [];

    for (const id of ids) {
      const record = this.store.get(id);
      if (record) {
        found.push(record);
      } else {
        missing.push(id);
      }
    }

    return { found, missing };
  }
}

export const storageService = new StorageService();
