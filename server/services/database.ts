import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../data');
const dbPath = path.join(dataDir, 'studiopilot.db');

export interface StudioUserRecord {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  provider: 'email' | 'google';
  emailVerified: boolean;
  onboardingCompleted: boolean;
  preferencesJson: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudioUserDto {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  provider: 'email' | 'google';
  emailVerified: boolean;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface PersistedConversationRow {
  id: string;
  title: string;
  updatedAt: string;
  data: unknown;
}

export interface PersistedProjectRow {
  id: string;
  name: string;
  description: string;
  itemIds: string[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Persistent SQLite repository (Node 24 built-in `node:sqlite`).
 * Clean repository interface designed so swapping to Amazon DynamoDB
 * (`DB_PROVIDER=dynamodb` + `DYNAMODB_TABLE_NAME`) keeps all API routes unchanged.
 */
class StudioDatabase {
  private readonly db: DatabaseSync;

  constructor() {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        avatar_url TEXT,
        provider TEXT NOT NULL,
        email_verified INTEGER NOT NULL DEFAULT 0,
        onboarding_completed INTEGER NOT NULL DEFAULT 0,
        preferences_json TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS otp_codes (
        email TEXT PRIMARY KEY,
        code_hash TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        data_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        item_ids_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);
  }

  private hashValue(raw: string): string {
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  public toUserDto(row: StudioUserRecord): StudioUserDto {
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      avatarUrl: row.avatarUrl,
      provider: row.provider,
      emailVerified: row.emailVerified,
      onboardingCompleted: row.onboardingCompleted,
      createdAt: row.createdAt,
    };
  }

  private mapUserRow(raw: Record<string, unknown> | undefined): StudioUserRecord | null {
    if (!raw) return null;
    return {
      id: String(raw.id),
      email: String(raw.email),
      name: String(raw.name),
      avatarUrl: raw.avatar_url ? String(raw.avatar_url) : null,
      provider: raw.provider === 'google' ? 'google' : 'email',
      emailVerified: Number(raw.email_verified) === 1,
      onboardingCompleted: Number(raw.onboarding_completed) === 1,
      preferencesJson: raw.preferences_json ? String(raw.preferences_json) : null,
      createdAt: String(raw.created_at),
      updatedAt: String(raw.updated_at),
    };
  }

  public findUserByEmail(email: string): StudioUserRecord | null {
    const stmt = this.db.prepare('SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1');
    return this.mapUserRow(stmt.get(email.trim()) as Record<string, unknown> | undefined);
  }

  public findUserById(id: string): StudioUserRecord | null {
    const stmt = this.db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
    return this.mapUserRow(stmt.get(id) as Record<string, unknown> | undefined);
  }

  public upsertUser(input: {
    email: string;
    name?: string;
    avatarUrl?: string | null;
    provider: 'email' | 'google';
    emailVerified: boolean;
  }): StudioUserRecord {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = this.findUserByEmail(normalizedEmail);
    const now = new Date().toISOString();
    const defaultName =
      input.name?.trim() ||
      normalizedEmail.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

    if (existing) {
      const nextName = existing.name || defaultName;
      const nextAvatar = input.avatarUrl !== undefined ? input.avatarUrl : existing.avatarUrl;
      const stmt = this.db.prepare(`
        UPDATE users
        SET name = ?, avatar_url = ?, email_verified = ?, updated_at = ?
        WHERE id = ?
      `);
      stmt.run(
        nextName,
        nextAvatar ?? null,
        input.emailVerified || existing.emailVerified ? 1 : 0,
        now,
        existing.id
      );
      return this.findUserById(existing.id)!;
    }

    const id = `usr_${crypto.randomUUID()}`;
    this.db.prepare(`
      INSERT INTO users (id, email, name, avatar_url, provider, email_verified, onboarding_completed, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      id,
      normalizedEmail,
      defaultName,
      input.avatarUrl ?? null,
      input.provider,
      input.emailVerified ? 1 : 0,
      now,
      now
    );
    return this.findUserById(id)!;
  }

  public upsertUserById(input: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
    onboardingCompleted?: boolean;
  }): StudioUserRecord {
    const existing = this.findUserById(input.id);
    const now = new Date().toISOString();
    const normalizedEmail = input.email.trim().toLowerCase();
    const safeName =
      input.name.trim() ||
      existing?.name ||
      normalizedEmail.split('@')[0] ||
      'Creator';

    if (existing) {
      this.db.prepare(`
        UPDATE users
        SET email = ?, name = ?, email_verified = ?, onboarding_completed = ?, updated_at = ?
        WHERE id = ?
      `).run(
        normalizedEmail,
        safeName,
        input.emailVerified || existing.emailVerified ? 1 : 0,
        input.onboardingCompleted !== undefined
          ? input.onboardingCompleted
            ? 1
            : 0
          : existing.onboardingCompleted
            ? 1
            : 0,
        now,
        input.id
      );
      return this.findUserById(input.id)!;
    }

    this.db.prepare(`
      INSERT INTO users (id, email, name, avatar_url, provider, email_verified, onboarding_completed, created_at, updated_at)
      VALUES (?, ?, ?, NULL, 'email', ?, ?, ?, ?)
    `).run(
      input.id,
      normalizedEmail,
      safeName,
      input.emailVerified ? 1 : 0,
      input.onboardingCompleted ? 1 : 0,
      now,
      now
    );
    return this.findUserById(input.id)!;
  }

  public updateUserProfile(
    userId: string,
    patch: { name?: string; onboardingCompleted?: boolean; preferences?: Record<string, unknown> }
  ): StudioUserRecord | null {
    const existing = this.findUserById(userId);
    if (!existing) return null;
    const now = new Date().toISOString();
    const nextName = patch.name?.trim() || existing.name;
    const nextOnboarding =
      patch.onboardingCompleted !== undefined
        ? patch.onboardingCompleted
          ? 1
          : 0
        : existing.onboardingCompleted
          ? 1
          : 0;
    const nextPrefs =
      patch.preferences !== undefined
        ? JSON.stringify(patch.preferences)
        : existing.preferencesJson;

    const stmt = this.db.prepare(`
      UPDATE users
      SET name = ?, onboarding_completed = ?, preferences_json = ?, updated_at = ?
      WHERE id = ?
    `);
    stmt.run(nextName, nextOnboarding, nextPrefs, now, userId);
    return this.findUserById(userId);
  }

  public getOtpRecord(email: string): {
    codeHash: string;
    expiresAt: number;
    attempts: number;
    createdAt: number;
  } | null {
    const stmt = this.db.prepare('SELECT * FROM otp_codes WHERE email = ? LIMIT 1');
    const row = stmt.get(email.trim().toLowerCase()) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      codeHash: String(row.code_hash),
      expiresAt: Number(row.expires_at),
      attempts: Number(row.attempts),
      createdAt: Number(row.created_at),
    };
  }

  public saveOtp(email: string, code: string, ttlMs = 10 * 60 * 1000): void {
    const now = Date.now();
    const stmt = this.db.prepare(`
      INSERT INTO otp_codes (email, code_hash, expires_at, attempts, created_at)
      VALUES (?, ?, ?, 0, ?)
      ON CONFLICT(email) DO UPDATE SET
        code_hash = excluded.code_hash,
        expires_at = excluded.expires_at,
        attempts = 0,
        created_at = excluded.created_at
    `);
    stmt.run(email.trim().toLowerCase(), this.hashValue(code), now + ttlMs, now);
  }

  public verifyOtp(
    email: string,
    code: string
  ): { ok: true } | { ok: false; reason: string } {
    const key = email.trim().toLowerCase();
    const record = this.getOtpRecord(key);
    if (!record) {
      return { ok: false, reason: 'No verification code found for this email. Please request a new code.' };
    }
    if (Date.now() > record.expiresAt) {
      this.db.prepare('DELETE FROM otp_codes WHERE email = ?').run(key);
      return { ok: false, reason: 'This verification code has expired. Please request a new one.' };
    }
    if (record.attempts >= 5) {
      this.db.prepare('DELETE FROM otp_codes WHERE email = ?').run(key);
      return { ok: false, reason: 'Too many invalid attempts. Please request a new code.' };
    }

    const incomingHash = Buffer.from(this.hashValue(code.trim()), 'hex');
    const storedHash = Buffer.from(record.codeHash, 'hex');
    const matches =
      incomingHash.length === storedHash.length &&
      crypto.timingSafeEqual(incomingHash, storedHash);

    if (!matches) {
      this.db
        .prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE email = ?')
        .run(key);
      return { ok: false, reason: 'Incorrect verification code. Please check and try again.' };
    }

    this.db.prepare('DELETE FROM otp_codes WHERE email = ?').run(key);
    return { ok: true };
  }

  public createSession(userId: string, ttlMs = 30 * 24 * 60 * 60 * 1000): {
    rawToken: string;
    expiresAt: number;
  } {
    const now = Date.now();
    // Prune expired sessions opportunistically
    this.db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = this.hashValue(rawToken);
    const expiresAt = now + ttlMs;
    this.db
      .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .run(tokenHash, userId, expiresAt, now);
    return { rawToken, expiresAt };
  }

  public getSessionUser(rawToken: string): StudioUserRecord | null {
    if (!rawToken) return null;
    const tokenHash = this.hashValue(rawToken);
    const stmt = this.db.prepare(`
      SELECT s.expires_at, u.*
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
      LIMIT 1
    `);
    const row = stmt.get(tokenHash) as Record<string, unknown> | undefined;
    if (!row) return null;
    if (Date.now() > Number(row.expires_at)) {
      this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      return null;
    }
    return this.mapUserRow(row);
  }

  public deleteSession(rawToken: string): void {
    if (!rawToken) return;
    this.db
      .prepare('DELETE FROM sessions WHERE token_hash = ?')
      .run(this.hashValue(rawToken));
  }

  public getUserConversations(userId: string): unknown[] {
    const stmt = this.db.prepare(
      'SELECT data_json FROM conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 50'
    );
    const rows = stmt.all(userId) as Array<{ data_json: string }>;
    const results: unknown[] = [];
    for (const row of rows) {
      try {
        results.push(JSON.parse(row.data_json));
      } catch {
        // Ignore corrupted row
      }
    }
    return results;
  }

  public replaceUserConversations(userId: string, conversations: PersistedConversationRow[]): void {
    const del = this.db.prepare('DELETE FROM conversations WHERE user_id = ?');
    const ins = this.db.prepare(`
      INSERT INTO conversations (id, user_id, title, data_json, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        data_json = excluded.data_json,
        updated_at = excluded.updated_at
      WHERE conversations.user_id = excluded.user_id
    `);
    del.run(userId);
    for (const conv of conversations.slice(0, 50)) {
      ins.run(conv.id, userId, conv.title, JSON.stringify(conv.data), conv.updatedAt);
    }
  }

  public getUserProjects(userId: string): PersistedProjectRow[] {
    const stmt = this.db.prepare(
      'SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC'
    );
    const rows = stmt.all(userId) as Array<Record<string, unknown>>;
    return rows.map((r) => {
      let itemIds: string[] = [];
      try {
        const parsed = JSON.parse(String(r.item_ids_json));
        if (Array.isArray(parsed)) itemIds = parsed.map(String);
      } catch {
        itemIds = [];
      }
      return {
        id: String(r.id),
        name: String(r.name),
        description: String(r.description ?? ''),
        itemIds,
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      };
    });
  }

  public replaceUserProjects(userId: string, projects: PersistedProjectRow[]): void {
    const del = this.db.prepare('DELETE FROM projects WHERE user_id = ?');
    const ins = this.db.prepare(`
      INSERT INTO projects (id, user_id, name, description, item_ids_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        description = excluded.description,
        item_ids_json = excluded.item_ids_json,
        updated_at = excluded.updated_at
      WHERE projects.user_id = excluded.user_id
    `);
    del.run(userId);
    for (const proj of projects.slice(0, 50)) {
      ins.run(
        proj.id,
        userId,
        proj.name,
        proj.description ?? '',
        JSON.stringify(proj.itemIds ?? []),
        proj.createdAt,
        proj.updatedAt
      );
    }
  }

  public getStats(): { users: number; conversations: number; projects: number } {
    const users = Number(
      (this.db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c
    );
    const conversations = Number(
      (this.db.prepare('SELECT COUNT(*) as c FROM conversations').get() as { c: number }).c
    );
    const projects = Number(
      (this.db.prepare('SELECT COUNT(*) as c FROM projects').get() as { c: number }).c
    );
    return { users, conversations, projects };
  }
}

export const studioDb = new StudioDatabase();
