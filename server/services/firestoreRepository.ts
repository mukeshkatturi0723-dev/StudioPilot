import {
  FieldPath,
  FieldValue,
  Timestamp,
  type DocumentData,
  type Firestore,
  type WriteBatch,
} from 'firebase-admin/firestore';
import { getFirebaseAdminDb } from './firebaseAdmin.ts';
import type {
  PaginatedResult,
  PersistedConversationRow,
  PersistedGenerationRow,
  PersistedPreferencesDto,
  PersistedProjectRow,
  StudioAccountType,
  StudioUserDto,
} from './types.ts';

const MAX_BATCH_OPS = 400; // Firestore hard limit is 500 ops per batch
const MAX_CONVERSATIONS_SYNC = 50;
const MAX_PROJECTS_SYNC = 50;
const MAX_MESSAGES_PER_CONV = 200;

export class FirestoreNotConfiguredError extends Error {
  public readonly statusCode = 503;
  public readonly code = 'FIRESTORE_NOT_CONFIGURED';

  constructor(
    message = 'Cloud Firestore is not configured on the server. Set FIREBASE_PROJECT_ID and Firebase Admin credentials (GOOGLE_APPLICATION_CREDENTIALS or FIREBASE_SERVICE_ACCOUNT_JSON).'
  ) {
    super(message);
    this.name = 'FirestoreNotConfiguredError';
  }
}

function toIsoString(value: unknown, fallback?: string): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value && typeof value === 'object' && 'toDate' in value) {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      // fall through
    }
  }
  if (typeof value === 'string' && value.trim()) return value;
  return fallback ?? new Date().toISOString();
}

function toTimestamp(value: unknown): Timestamp {
  if (value instanceof Timestamp) return value;
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    if (!Number.isNaN(ms)) return Timestamp.fromMillis(ms);
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Timestamp.fromMillis(value);
  }
  return Timestamp.now();
}

/**
 * Ensures we never persist blob: URLs or base64 data: image binaries into Firestore.
 * Only safe HTTPS URLs and metadata are stored.
 */
function sanitizeMediaUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return null;
  if (trimmed.startsWith('https://')) return trimmed.slice(0, 2048);
  return null;
}

function sanitizeMessageForFirestore(
  rawMsg: Record<string, unknown>,
  order: number
): Record<string, unknown> {
  const id = String(rawMsg.id ?? `msg_${order}`);
  const attachments = Array.isArray(rawMsg.attachments)
    ? rawMsg.attachments.slice(0, 10).map((att) => {
        const a = (att ?? {}) as Record<string, unknown>;
        return {
          id: String(a.id ?? ''),
          uploadedId: typeof a.uploadedId === 'string' ? a.uploadedId : null,
          falUrl: sanitizeMediaUrl(a.falUrl),
          name: typeof a.name === 'string' ? a.name.slice(0, 160) : 'image',
          type: a.type === 'video' ? 'video' : 'image',
          mimeType: typeof a.mimeType === 'string' ? a.mimeType.slice(0, 80) : 'image/png',
          sizeBytes: typeof a.sizeBytes === 'number' ? a.sizeBytes : 0,
          previewUrl: sanitizeMediaUrl(a.previewUrl) ?? '',
          uploadStatus:
            a.uploadStatus === 'uploaded' || a.uploadStatus === 'error'
              ? a.uploadStatus
              : 'uploaded',
          uploadError: typeof a.uploadError === 'string' ? a.uploadError.slice(0, 300) : null,
        };
      })
    : undefined;

  const mediaResults = Array.isArray(rawMsg.mediaResults)
    ? rawMsg.mediaResults.slice(0, 20).map((mr) => {
        const r = (mr ?? {}) as Record<string, unknown>;
        return {
          id: String(r.id ?? ''),
          type: r.type === 'video' ? 'video' : 'image',
          status:
            r.status === 'queued' ||
            r.status === 'generating' ||
            r.status === 'completed' ||
            r.status === 'failed'
              ? r.status
              : 'completed',
          url: sanitizeMediaUrl(r.url) ?? undefined,
          title: typeof r.title === 'string' ? r.title.slice(0, 200) : 'Untitled',
          prompt: typeof r.prompt === 'string' ? r.prompt.slice(0, 10000) : '',
          model: typeof r.model === 'string' ? r.model.slice(0, 120) : '',
          width: typeof r.width === 'number' ? r.width : undefined,
          height: typeof r.height === 'number' ? r.height : undefined,
          durationSeconds:
            typeof r.durationSeconds === 'number' ? r.durationSeconds : undefined,
          format: typeof r.format === 'string' ? r.format.slice(0, 20) : undefined,
          createdAt: toIsoString(r.createdAt),
        };
      })
    : undefined;

  const sanitized: Record<string, unknown> = {
    id,
    role: rawMsg.role === 'user' ? 'user' : 'assistant',
    content: typeof rawMsg.content === 'string' ? rawMsg.content.slice(0, 20000) : '',
    order,
    timestamp: toIsoString(rawMsg.timestamp),
    status:
      rawMsg.status === 'sending' || rawMsg.status === 'error' ? rawMsg.status : 'done',
    mode: rawMsg.mode === 'agent' || rawMsg.mode === 'standard' ? rawMsg.mode : null,
    modelUsed: typeof rawMsg.modelUsed === 'string' ? rawMsg.modelUsed.slice(0, 120) : null,
    selectionReason:
      typeof rawMsg.selectionReason === 'string'
        ? rawMsg.selectionReason.slice(0, 500)
        : null,
    warnings: Array.isArray(rawMsg.warnings)
      ? rawMsg.warnings.map((w) => String(w).slice(0, 300)).slice(0, 10)
      : [],
    responseId: typeof rawMsg.responseId === 'string' ? rawMsg.responseId.slice(0, 120) : null,
    editSourceUrl: sanitizeMediaUrl(rawMsg.editSourceUrl),
    pendingInputs: Array.isArray(rawMsg.pendingInputs) ? rawMsg.pendingInputs.slice(0, 5) : [],
    createdAt: toTimestamp(rawMsg.timestamp),
  };

  if (attachments && attachments.length > 0) sanitized.attachments = attachments;
  if (mediaResults && mediaResults.length > 0) sanitized.mediaResults = mediaResults;

  return sanitized;
}

class BatchQueue {
  private readonly db: Firestore;
  private batch: WriteBatch;
  private count = 0;
  private readonly batches: WriteBatch[] = [];

  constructor(db: Firestore) {
    this.db = db;
    this.batch = db.batch();
  }

  private ensureRoom(): void {
    if (this.count >= MAX_BATCH_OPS) {
      this.batches.push(this.batch);
      this.batch = this.db.batch();
      this.count = 0;
    }
  }

  public set(
    ref: FirebaseFirestore.DocumentReference,
    data: DocumentData,
    options?: FirebaseFirestore.SetOptions
  ): void {
    this.ensureRoom();
    if (options) {
      this.batch.set(ref, data, options);
    } else {
      this.batch.set(ref, data);
    }
    this.count++;
  }

  public delete(ref: FirebaseFirestore.DocumentReference): void {
    this.ensureRoom();
    this.batch.delete(ref);
    this.count++;
  }

  public async commit(): Promise<void> {
    if (this.count > 0) {
      this.batches.push(this.batch);
      this.count = 0;
    }
    for (const b of this.batches) {
      await b.commit();
    }
  }
}

/**
 * Cloud Firestore repository backed strictly by Firebase Admin SDK.
 *
 * Hierarchy (all strictly scoped under `users/{uid}`):
 *   users/{uid}
 *   users/{uid}/preferences/default
 *   users/{uid}/projects/{projectId}
 *   users/{uid}/conversations/{conversationId}
 *   users/{uid}/conversations/{conversationId}/messages/{messageId}
 *   users/{uid}/generations/{generationId}
 */
export class FirestoreRepository {
  public readonly provider = 'firestore' as const;

  private getDb(): Firestore {
    const db = getFirebaseAdminDb();
    if (!db) {
      throw new FirestoreNotConfiguredError();
    }
    return db;
  }

  private userRef(db: Firestore, uid: string) {
    return db.collection('users').doc(uid);
  }

  private mapUserDoc(uid: string, data: DocumentData): StudioUserDto {
    const rawType = data.accountType ?? data.provider;
    const accountType: StudioAccountType =
      rawType === 'google' || rawType === 'anonymous' ? rawType : 'email';
    const displayName = String(data.displayName ?? data.name ?? (accountType === 'anonymous' ? 'Guest Creator' : 'Creator'));
    const photoURL = sanitizeMediaUrl(data.photoURL ?? data.avatarUrl);
    const createdAt = toIsoString(data.createdAt);

    return {
      id: uid,
      uid,
      email: typeof data.email === 'string' ? data.email : '',
      name: displayName,
      displayName,
      avatarUrl: photoURL,
      photoURL,
      provider: accountType,
      accountType,
      emailVerified: Boolean(data.emailVerified),
      onboardingCompleted: Boolean(data.onboardingCompleted),
      createdAt,
      updatedAt: toIsoString(data.updatedAt, createdAt),
    };
  }

  public async getProfile(uid: string): Promise<StudioUserDto | null> {
    const db = this.getDb();
    const snap = await this.userRef(db, uid).get();
    if (!snap.exists) return null;
    return this.mapUserDoc(uid, snap.data() ?? {});
  }

  public async upsertProfile(input: {
    uid: string;
    email: string;
    displayName: string;
    photoURL?: string | null;
    accountType: StudioAccountType;
    emailVerified: boolean;
    onboardingCompleted?: boolean;
  }): Promise<StudioUserDto> {
    const db = this.getDb();
    const ref = this.userRef(db, input.uid);

    const saved = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const existing = snap.exists ? (snap.data() ?? {}) : null;
      const nowServer = FieldValue.serverTimestamp();

      const nextDisplayName =
        input.displayName.trim() ||
        String(existing?.displayName ?? '') ||
        (input.accountType === 'anonymous'
          ? 'Guest Creator'
          : input.email.split('@')[0] || 'Creator');

      const nextPhotoUrl =
        input.photoURL !== undefined
          ? sanitizeMediaUrl(input.photoURL)
          : sanitizeMediaUrl(existing?.photoURL);

      const nextOnboarding =
        input.onboardingCompleted !== undefined
          ? input.onboardingCompleted
          : Boolean(existing?.onboardingCompleted);

      const payload: Record<string, unknown> = {
        uid: input.uid,
        displayName: nextDisplayName.slice(0, 120),
        email: input.email ? input.email.trim().toLowerCase().slice(0, 200) : null,
        photoURL: nextPhotoUrl,
        accountType: input.accountType,
        emailVerified: input.emailVerified || Boolean(existing?.emailVerified),
        onboardingCompleted: nextOnboarding,
        updatedAt: nowServer,
      };

      if (!existing) {
        payload.createdAt = nowServer;
      }

      tx.set(ref, payload, { merge: true });

      return {
        uid: input.uid,
        displayName: nextDisplayName.slice(0, 120),
        email: input.email ? input.email.trim().toLowerCase() : '',
        photoURL: nextPhotoUrl,
        accountType: input.accountType,
        emailVerified: Boolean(payload.emailVerified),
        onboardingCompleted: nextOnboarding,
        createdAt: existing?.createdAt
          ? toIsoString(existing.createdAt)
          : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    });

    return this.mapUserDoc(input.uid, saved);
  }

  public async getPreferences(uid: string): Promise<PersistedPreferencesDto | null> {
    const db = this.getDb();
    const snap = await this.userRef(db, uid).collection('preferences').doc('default').get();
    if (!snap.exists) return null;
    const d = snap.data() ?? {};
    const theme =
      d.theme === 'light' || d.theme === 'system' ? d.theme : 'dark';
    const animationIntensity =
      d.animationIntensity === 'off' || d.animationIntensity === 'gentle'
        ? d.animationIntensity
        : 'subtle';
    return {
      theme,
      seasonalThemeEnabled:
        typeof d.seasonalThemeEnabled === 'boolean' ? d.seasonalThemeEnabled : true,
      animationIntensity,
      reducedMotion: Boolean(d.reducedMotion),
      winterModeEnabled: Boolean(d.winterModeEnabled),
      favoriteTemplateIds: Array.isArray(d.favoriteTemplateIds)
        ? d.favoriteTemplateIds.map(String).slice(0, 100)
        : [],
      recentTemplateIds: Array.isArray(d.recentTemplateIds)
        ? d.recentTemplateIds.map(String).slice(0, 30)
        : [],
      defaultModel: typeof d.defaultModel === 'string' ? d.defaultModel : 'auto',
      defaultAspectRatio:
        typeof d.defaultAspectRatio === 'string' ? d.defaultAspectRatio : '1:1',
      defaultQuality:
        d.defaultQuality === 'draft' || d.defaultQuality === 'high'
          ? d.defaultQuality
          : 'standard',
      defaultResolution:
        d.defaultResolution === '2K' || d.defaultResolution === '4K'
          ? d.defaultResolution
          : '1K',
      language: typeof d.language === 'string' ? d.language : 'English',
      notificationsEnabled:
        d.notificationsEnabled !== undefined ? Boolean(d.notificationsEnabled) : true,
      rememberLastUsed:
        d.rememberLastUsed !== undefined ? Boolean(d.rememberLastUsed) : true,
      updatedAt: toIsoString(d.updatedAt),
    };
  }

  public async savePreferences(
    uid: string,
    patch: Partial<PersistedPreferencesDto>
  ): Promise<PersistedPreferencesDto> {
    const db = this.getDb();
    const ref = this.userRef(db, uid).collection('preferences').doc('default');
    const existing = await this.getPreferences(uid);
    const merged: PersistedPreferencesDto = {
      theme: patch.theme ?? existing?.theme ?? 'dark',
      seasonalThemeEnabled:
        patch.seasonalThemeEnabled ?? existing?.seasonalThemeEnabled ?? true,
      animationIntensity:
        patch.animationIntensity ?? existing?.animationIntensity ?? 'subtle',
      reducedMotion: patch.reducedMotion ?? existing?.reducedMotion ?? false,
      winterModeEnabled:
        patch.winterModeEnabled ?? existing?.winterModeEnabled ?? false,
      favoriteTemplateIds: Array.isArray(patch.favoriteTemplateIds)
        ? patch.favoriteTemplateIds.map((s) => String(s).slice(0, 80)).slice(0, 100)
        : (existing?.favoriteTemplateIds ?? []),
      recentTemplateIds: Array.isArray(patch.recentTemplateIds)
        ? patch.recentTemplateIds.map((s) => String(s).slice(0, 80)).slice(0, 30)
        : (existing?.recentTemplateIds ?? []),
      defaultModel: (patch.defaultModel ?? existing?.defaultModel ?? 'auto').slice(0, 120),
      defaultAspectRatio: (
        patch.defaultAspectRatio ?? existing?.defaultAspectRatio ?? '1:1'
      ).slice(0, 20),
      defaultQuality: patch.defaultQuality ?? existing?.defaultQuality ?? 'standard',
      defaultResolution: patch.defaultResolution ?? existing?.defaultResolution ?? '1K',
      language: (patch.language ?? existing?.language ?? 'English').slice(0, 40),
      notificationsEnabled:
        patch.notificationsEnabled ?? existing?.notificationsEnabled ?? true,
      rememberLastUsed: patch.rememberLastUsed ?? existing?.rememberLastUsed ?? true,
    };

    await ref.set(
      {
        ...merged,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return {
      ...merged,
      updatedAt: new Date().toISOString(),
    };
  }

  public async getUserProjects(uid: string): Promise<PersistedProjectRow[]> {
    const db = this.getDb();
    const snap = await this.userRef(db, uid)
      .collection('projects')
      .orderBy('updatedAt', 'desc')
      .limit(100)
      .get();

    return snap.docs.map((doc) => {
      const d = doc.data();
      const name = String(d.name ?? d.title ?? 'Untitled Project');
      return {
        id: doc.id,
        name,
        title: String(d.title ?? name),
        description: String(d.description ?? ''),
        projectType: typeof d.projectType === 'string' ? d.projectType : 'collection',
        status: d.status === 'archived' ? 'archived' : 'active',
        itemIds: Array.isArray(d.itemIds) ? d.itemIds.map(String) : [],
        createdAt: toIsoString(d.createdAt),
        updatedAt: toIsoString(d.updatedAt),
      };
    });
  }

  public async createProject(
    uid: string,
    input: {
      id?: string;
      name: string;
      description?: string;
      projectType?: string;
      itemIds?: string[];
    }
  ): Promise<PersistedProjectRow> {
    const db = this.getDb();
    const col = this.userRef(db, uid).collection('projects');
    const ref = input.id ? col.doc(input.id) : col.doc();
    const name = input.name.trim().slice(0, 120) || 'Untitled Project';
    const description = (input.description ?? '').trim().slice(0, 500);
    const projectType = (input.projectType ?? 'collection').slice(0, 50);
    const itemIds = Array.isArray(input.itemIds)
      ? input.itemIds.map(String).slice(0, 200)
      : [];
    const nowIso = new Date().toISOString();

    await ref.set({
      id: ref.id,
      name,
      title: name,
      description,
      projectType,
      status: 'active',
      itemIds,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      id: ref.id,
      name,
      title: name,
      description,
      projectType,
      status: 'active',
      itemIds,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  public async updateProject(
    uid: string,
    projectId: string,
    patch: {
      name?: string;
      description?: string;
      status?: 'active' | 'archived';
      itemIds?: string[];
    }
  ): Promise<PersistedProjectRow | null> {
    const db = this.getDb();
    const ref = this.userRef(db, uid).collection('projects').doc(projectId);
    const snap = await ref.get();
    if (!snap.exists) return null;

    const existing = snap.data() ?? {};
    const update: Record<string, unknown> = {
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (typeof patch.name === 'string' && patch.name.trim()) {
      const nextName = patch.name.trim().slice(0, 120);
      update.name = nextName;
      update.title = nextName;
    }
    if (typeof patch.description === 'string') {
      update.description = patch.description.trim().slice(0, 500);
    }
    if (patch.status === 'active' || patch.status === 'archived') {
      update.status = patch.status;
    }
    if (Array.isArray(patch.itemIds)) {
      update.itemIds = patch.itemIds.map(String).slice(0, 200);
    }

    await ref.set(update, { merge: true });
    const nextName = String(update.name ?? existing.name ?? existing.title ?? 'Untitled Project');
    return {
      id: projectId,
      name: nextName,
      title: nextName,
      description: String(update.description ?? existing.description ?? ''),
      projectType: typeof existing.projectType === 'string' ? existing.projectType : 'collection',
      status: (update.status ?? existing.status) === 'archived' ? 'archived' : 'active',
      itemIds: Array.isArray(update.itemIds)
        ? (update.itemIds as string[])
        : Array.isArray(existing.itemIds)
          ? existing.itemIds.map(String)
          : [],
      createdAt: toIsoString(existing.createdAt),
      updatedAt: new Date().toISOString(),
    };
  }

  public async deleteProject(uid: string, projectId: string): Promise<boolean> {
    const db = this.getDb();
    const ref = this.userRef(db, uid).collection('projects').doc(projectId);
    const snap = await ref.get();
    if (!snap.exists) return false;
    await ref.delete();
    return true;
  }

  public async replaceUserProjects(
    uid: string,
    projects: PersistedProjectRow[]
  ): Promise<void> {
    const db = this.getDb();
    const col = this.userRef(db, uid).collection('projects');
    const existingSnap = await col.select().get();
    const incoming = projects.slice(0, MAX_PROJECTS_SYNC);
    const incomingIds = new Set(incoming.map((p) => p.id));
    const queue = new BatchQueue(db);

    for (const doc of existingSnap.docs) {
      if (!incomingIds.has(doc.id)) {
        queue.delete(doc.ref);
      }
    }

    for (const proj of incoming) {
      const name = proj.name.trim().slice(0, 120) || 'Untitled Project';
      queue.set(
        col.doc(proj.id),
        {
          id: proj.id,
          name,
          title: proj.title?.trim().slice(0, 120) || name,
          description: (proj.description ?? '').trim().slice(0, 500),
          projectType: (proj.projectType ?? 'collection').slice(0, 50),
          status: proj.status === 'archived' ? 'archived' : 'active',
          itemIds: Array.isArray(proj.itemIds) ? proj.itemIds.map(String).slice(0, 200) : [],
          createdAt: toTimestamp(proj.createdAt),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }

    await queue.commit();
  }

  public async getUserConversations(
    uid: string,
    options?: { limit?: number; cursor?: string }
  ): Promise<PaginatedResult<Record<string, unknown>>> {
    const db = this.getDb();
    const pageSize = Math.min(Math.max(options?.limit ?? 30, 1), 50);
    let query = this.userRef(db, uid)
      .collection('conversations')
      .orderBy('updatedAt', 'desc')
      .orderBy(FieldPath.documentId(), 'desc')
      .limit(pageSize + 1);

    if (options?.cursor) {
      const cursorDoc = await this.userRef(db, uid)
        .collection('conversations')
        .doc(options.cursor)
        .get();
      if (cursorDoc.exists) {
        query = query.startAfter(cursorDoc);
      }
    }

    const snap = await query.get();
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

    const items = await Promise.all(
      pageDocs.map(async (doc) => {
        const d = doc.data();
        const msgSnap = await doc.ref
          .collection('messages')
          .orderBy('order', 'asc')
          .limit(MAX_MESSAGES_PER_CONV)
          .get();

        const messages = msgSnap.docs.map((m) => {
          const md = m.data();
          const { createdAt: _createdAt, order: _order, ...rest } = md;
          return {
            ...rest,
            id: m.id,
            timestamp: toIsoString(md.timestamp),
          };
        });

        return {
          id: doc.id,
          title: String(d.title ?? 'Untitled Chat'),
          falConversationId:
            typeof d.falConversationId === 'string' ? d.falConversationId : undefined,
          projectId: typeof d.projectId === 'string' ? d.projectId : undefined,
          updatedAt: toIsoString(d.updatedAt),
          messages,
        };
      })
    );

    return {
      items,
      hasMore,
      nextCursor: hasMore ? pageDocs[pageDocs.length - 1]?.id ?? null : null,
    };
  }

  public async deleteConversation(uid: string, conversationId: string): Promise<boolean> {
    const db = this.getDb();
    const convRef = this.userRef(db, uid).collection('conversations').doc(conversationId);
    const snap = await convRef.get();
    if (!snap.exists) return false;

    const msgSnap = await convRef.collection('messages').select().get();
    const queue = new BatchQueue(db);
    for (const msgDoc of msgSnap.docs) {
      queue.delete(msgDoc.ref);
    }
    queue.delete(convRef);
    await queue.commit();
    return true;
  }

  public async replaceUserConversations(
    uid: string,
    conversations: PersistedConversationRow[]
  ): Promise<void> {
    const db = this.getDb();
    const col = this.userRef(db, uid).collection('conversations');
    const existingSnap = await col.select().get();
    const incoming = conversations.slice(0, MAX_CONVERSATIONS_SYNC);
    const incomingIds = new Set(incoming.map((c) => c.id));
    const queue = new BatchQueue(db);

    // Delete removed conversations and their message subcollections
    for (const doc of existingSnap.docs) {
      if (!incomingIds.has(doc.id)) {
        const msgSnap = await doc.ref.collection('messages').select().get();
        for (const msgDoc of msgSnap.docs) {
          queue.delete(msgDoc.ref);
        }
        queue.delete(doc.ref);
      }
    }

    const genCol = this.userRef(db, uid).collection('generations');

    for (const conv of incoming) {
      const convRef = col.doc(conv.id);
      const rawMessages = Array.isArray(conv.data.messages)
        ? (conv.data.messages as Array<Record<string, unknown>>).slice(0, MAX_MESSAGES_PER_CONV)
        : [];
      const lastMsg = rawMessages[rawMessages.length - 1];
      const lastPreview =
        typeof lastMsg?.content === 'string' ? lastMsg.content.slice(0, 500) : '';

      queue.set(
        convRef,
        {
          id: conv.id,
          title: conv.title.slice(0, 160) || 'Untitled Chat',
          falConversationId:
            typeof conv.data.falConversationId === 'string'
              ? conv.data.falConversationId.slice(0, 120)
              : null,
          projectId:
            typeof conv.data.projectId === 'string'
              ? conv.data.projectId.slice(0, 120)
              : null,
          messageCount: rawMessages.length,
          lastMessagePreview: lastPreview,
          createdAt: toTimestamp(conv.createdAt ?? conv.updatedAt),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      // Reconcile messages subcollection cleanly
      const existingMsgs = await convRef.collection('messages').select().get();
      const incomingMsgIds = new Set<string>();

      rawMessages.forEach((rawMsg, index) => {
        const sanitized = sanitizeMessageForFirestore(rawMsg, index);
        const msgId = String(sanitized.id);
        incomingMsgIds.add(msgId);
        queue.set(convRef.collection('messages').doc(msgId), sanitized);

        // Mirror completed/failed media results into users/{uid}/generations/{generationId}
        const mediaResults = Array.isArray(sanitized.mediaResults)
          ? (sanitized.mediaResults as Array<Record<string, unknown>>)
          : [];
        for (const mr of mediaResults) {
          const genId = typeof mr.id === 'string' ? mr.id.trim() : '';
          if (!genId) continue;
          const resultUrl = sanitizeMediaUrl(mr.url);
          const editSource = sanitizeMediaUrl(sanitized.editSourceUrl);
          queue.set(
            genCol.doc(genId),
            {
              id: genId,
              prompt: typeof mr.prompt === 'string' ? mr.prompt.slice(0, 10000) : '',
              title: typeof mr.title === 'string' ? mr.title.slice(0, 200) : 'Untitled',
              generationType: mr.type === 'video' ? 'video' : editSource ? 'edit' : 'image',
              model: typeof mr.model === 'string' ? mr.model.slice(0, 120) : '',
              resultUrl,
              conversationId: conv.id,
              projectId:
                typeof conv.data.projectId === 'string' ? conv.data.projectId : null,
              width: typeof mr.width === 'number' ? mr.width : null,
              height: typeof mr.height === 'number' ? mr.height : null,
              format: typeof mr.format === 'string' ? mr.format.slice(0, 20) : null,
              status:
                mr.status === 'queued' ||
                mr.status === 'generating' ||
                mr.status === 'failed'
                  ? mr.status
                  : 'completed',
              createdAt: toTimestamp(mr.createdAt),
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
      });

      for (const oldMsg of existingMsgs.docs) {
        if (!incomingMsgIds.has(oldMsg.id)) {
          queue.delete(oldMsg.ref);
        }
      }
    }

    await queue.commit();
  }

  public async saveGeneration(
    uid: string,
    record: PersistedGenerationRow
  ): Promise<void> {
    const db = this.getDb();
    const ref = this.userRef(db, uid).collection('generations').doc(record.id);
    await ref.set(
      {
        id: record.id,
        prompt: record.prompt.slice(0, 10000),
        title: record.title.slice(0, 200),
        generationType: record.generationType,
        model: record.model.slice(0, 120),
        resultUrl: sanitizeMediaUrl(record.resultUrl),
        conversationId: record.conversationId ?? null,
        projectId: record.projectId ?? null,
        width: record.width ?? null,
        height: record.height ?? null,
        format: record.format ?? null,
        status: record.status,
        createdAt: toTimestamp(record.createdAt),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }

  public async listGenerations(
    uid: string,
    options?: { limit?: number; cursor?: string; projectId?: string }
  ): Promise<PaginatedResult<PersistedGenerationRow>> {
    const db = this.getDb();
    const pageSize = Math.min(Math.max(options?.limit ?? 24, 1), 100);
    let query: FirebaseFirestore.Query = this.userRef(db, uid).collection('generations');

    if (options?.projectId) {
      query = query.where('projectId', '==', options.projectId);
    }

    query = query
      .orderBy('createdAt', 'desc')
      .orderBy(FieldPath.documentId(), 'desc')
      .limit(pageSize + 1);

    if (options?.cursor) {
      const cursorDoc = await this.userRef(db, uid)
        .collection('generations')
        .doc(options.cursor)
        .get();
      if (cursorDoc.exists) {
        query = query.startAfter(cursorDoc);
      }
    }

    const snap = await query.get();
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

    const items: PersistedGenerationRow[] = pageDocs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        prompt: String(d.prompt ?? ''),
        title: String(d.title ?? 'Untitled'),
        generationType:
          d.generationType === 'video' || d.generationType === 'edit'
            ? d.generationType
            : 'image',
        model: String(d.model ?? ''),
        resultUrl: sanitizeMediaUrl(d.resultUrl),
        conversationId: typeof d.conversationId === 'string' ? d.conversationId : null,
        projectId: typeof d.projectId === 'string' ? d.projectId : null,
        width: typeof d.width === 'number' ? d.width : null,
        height: typeof d.height === 'number' ? d.height : null,
        format: typeof d.format === 'string' ? d.format : null,
        status:
          d.status === 'queued' || d.status === 'generating' || d.status === 'failed'
            ? d.status
            : 'completed',
        createdAt: toIsoString(d.createdAt),
        updatedAt: toIsoString(d.updatedAt),
      };
    });

    return {
      items,
      hasMore,
      nextCursor: hasMore ? pageDocs[pageDocs.length - 1]?.id ?? null : null,
    };
  }

  /**
   * Deletes ONLY the authenticated user's conversations and nested messages.
   * Preserves user profile, preferences, account, and saved projects.
   */
  public async clearUserConversations(uid: string): Promise<number> {
    const db = this.getDb();
    const convCol = this.userRef(db, uid).collection('conversations');
    const convSnap = await convCol.select().get();
    if (convSnap.empty) return 0;

    const queue = new BatchQueue(db);
    for (const convDoc of convSnap.docs) {
      const msgSnap = await convDoc.ref.collection('messages').select().get();
      for (const msgDoc of msgSnap.docs) {
        queue.delete(msgDoc.ref);
      }
      queue.delete(convDoc.ref);
    }
    await queue.commit();
    return convSnap.size;
  }

  /**
   * Permanently deletes all Firestore data belonging to the authenticated user:
   * conversations + messages, projects, generations, preferences, and user profile doc.
   */
  public async deleteAllUserData(uid: string): Promise<void> {
    const db = this.getDb();
    const userDocRef = this.userRef(db, uid);
    const queue = new BatchQueue(db);

    const convSnap = await userDocRef.collection('conversations').select().get();
    for (const convDoc of convSnap.docs) {
      const msgSnap = await convDoc.ref.collection('messages').select().get();
      for (const msgDoc of msgSnap.docs) {
        queue.delete(msgDoc.ref);
      }
      queue.delete(convDoc.ref);
    }

    for (const subColName of ['projects', 'generations', 'preferences'] as const) {
      const subSnap = await userDocRef.collection(subColName).select().get();
      for (const doc of subSnap.docs) {
        queue.delete(doc.ref);
      }
    }

    queue.delete(userDocRef);
    await queue.commit();
  }
}

export const firestoreRepository = new FirestoreRepository();
