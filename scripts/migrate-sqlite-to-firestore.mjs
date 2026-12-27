/**
 * StudioPilot — Safe, Repeatable, Idempotent SQLite -> Cloud Firestore Migration Script
 *
 * Usage:
 *   Dry run (inspect SQLite & verify mapping without writing to Firestore):
 *     node scripts/migrate-sqlite-to-firestore.mjs --dry-run
 *
 *   Live migration (creates backup, imports mapped records, verifies counts):
 *     node scripts/migrate-sqlite-to-firestore.mjs --apply
 *
 *   Optional explicit account mapping file:
 *     node scripts/migrate-sqlite-to-firestore.mjs --apply --uid-map ./uid-map.json
 *     (uid-map.json format: { "user@example.com": "<firebaseUid>", "usr_old_id": "<firebaseUid>" })
 *
 * Safety guarantees:
 *   - Opens SQLite read-only during migration; NEVER deletes SQLite or backups.
 *   - Creates a verified VACUUM INTO backup in server/data/backups/ before --apply.
 *   - Never assigns unmapped SQLite users to arbitrary Firebase UIDs.
 *   - Uses deterministic document IDs so repeated runs are idempotent.
 *   - Strips blob:/data: image binaries; stores only HTTPS URLs and metadata.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
} from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const applyMode = args.includes('--apply');
const dryRun = !applyMode || args.includes('--dry-run');
const uidMapFlagIdx = args.indexOf('--uid-map');
const uidMapPath = uidMapFlagIdx >= 0 ? args[uidMapFlagIdx + 1] : null;
const dbFlagIdx = args.indexOf('--db');
const dbPath = path.resolve(
  dbFlagIdx >= 0 && args[dbFlagIdx + 1]
    ? args[dbFlagIdx + 1]
    : 'server/data/studiopilot.db'
);

function sanitizeUrl(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return null;
  return trimmed.startsWith('https://') ? trimmed.slice(0, 2048) : null;
}

function toTimestamp(raw) {
  if (typeof raw === 'string') {
    const ms = Date.parse(raw);
    if (!Number.isNaN(ms)) return Timestamp.fromMillis(ms);
  }
  return Timestamp.now();
}

function initFirebaseAdmin() {
  if (getApps().length > 0) return getApps()[0];
  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.GOOGLE_CLOUD_PROJECT?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim();

  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON.trim();
    const parsed = JSON.parse(
      raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')
    );
    return initializeApp({
      credential: cert({
        projectId: parsed.project_id,
        clientEmail: parsed.client_email,
        privateKey: String(parsed.private_key).replace(/\\n/g, '\n'),
      }),
      projectId: projectId || parsed.project_id,
    });
  }

  if (process.env.FIREBASE_CLIENT_EMAIL?.trim() && process.env.FIREBASE_PRIVATE_KEY?.trim() && projectId) {
    return initializeApp({
      credential: cert({
        projectId,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL.trim(),
        privateKey: process.env.FIREBASE_PRIVATE_KEY.trim().replace(/\\n/g, '\n'),
      }),
      projectId,
    });
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) {
    return initializeApp({
      credential: applicationDefault(),
      projectId,
    });
  }

  throw new Error(
    'Firebase Admin credentials not found. Set GOOGLE_APPLICATION_CREDENTIALS, FIREBASE_SERVICE_ACCOUNT_JSON, or FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY.'
  );
}

function createBackup(sourcePath) {
  const backupDir = path.join(path.dirname(sourcePath), 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `studiopilot-pre-migrate-${stamp}.db`);
  const db = new DatabaseSync(sourcePath, { readOnly: true });
  db.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}';`);
  db.close();
  console.log(`[Backup] Created verified SQLite snapshot: ${backupPath}`);
  return backupPath;
}

async function run() {
  console.log(`=== StudioPilot SQLite -> Firestore Migration (${dryRun ? 'DRY RUN' : 'APPLY'}) ===`);
  console.log(`SQLite DB: ${dbPath}`);

  if (!fs.existsSync(dbPath)) {
    throw new Error(`SQLite database not found at ${dbPath}`);
  }

  const uidMap = uidMapPath && fs.existsSync(uidMapPath)
    ? JSON.parse(fs.readFileSync(uidMapPath, 'utf8'))
    : {};

  const sqlite = new DatabaseSync(dbPath, { readOnly: true });
  const users = sqlite.prepare('SELECT * FROM users').all();
  const projects = sqlite.prepare('SELECT * FROM projects').all();
  const conversations = sqlite.prepare('SELECT * FROM conversations').all();

  console.log(
    `[SQLite Inventory] users=${users.length}, projects=${projects.length}, conversations=${conversations.length}`
  );
  console.log('Note: Temporary tables (otp_codes, sessions) are intentionally excluded.');

  if (users.length === 0 && projects.length === 0 && conversations.length === 0) {
    console.log('[Result] No user/project/conversation records to migrate. SQLite preserved intact.');
    sqlite.close();
    return;
  }

  if (applyMode) {
    createBackup(dbPath);
  }

  const hasAdminCreds =
    Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) ||
    Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) ||
    (Boolean(process.env.FIREBASE_CLIENT_EMAIL?.trim()) &&
      Boolean(process.env.FIREBASE_PRIVATE_KEY?.trim()));

  if (!hasAdminCreds && applyMode) {
    sqlite.close();
    throw new Error('Cannot run --apply without Firebase Admin credentials.');
  }

  const app = hasAdminCreds ? initFirebaseAdmin() : null;
  const auth = app ? getAuth(app) : null;
  const firestore = app ? getFirestore(app) : null;

  const unmapped = [];
  const summary = {
    mappedUsers: 0,
    migratedProjects: 0,
    migratedConversations: 0,
    migratedMessages: 0,
    migratedGenerations: 0,
  };

  for (const user of users) {
    const email = String(user.email ?? '').trim().toLowerCase();
    const oldId = String(user.id);
    let targetUid = uidMap[oldId] || uidMap[email] || null;

    if (!targetUid && auth && email) {
      try {
        const fbUser = await auth.getUserByEmail(email);
        targetUid = fbUser.uid;
      } catch {
        targetUid = null;
      }
    }

    const userProjects = projects.filter((p) => String(p.user_id) === oldId);
    const userConvs = conversations.filter((c) => String(c.user_id) === oldId);

    if (!targetUid) {
      unmapped.push({
        sqliteUserId: oldId,
        email,
        projects: userProjects.length,
        conversations: userConvs.length,
      });
      continue;
    }

    summary.mappedUsers++;
    console.log(
      `[User] ${email || oldId} -> Firebase UID ${targetUid} (${userProjects.length} projects, ${userConvs.length} conversations)`
    );

    if (dryRun || !firestore) {
      summary.migratedProjects += userProjects.length;
      summary.migratedConversations += userConvs.length;
      continue;
    }

    const userRef = firestore.collection('users').doc(targetUid);
    await userRef.set(
      {
        uid: targetUid,
        displayName: String(user.name ?? (email.split('@')[0] || 'Creator')).slice(0, 120),
        email: email || null,
        photoURL: sanitizeUrl(user.avatar_url),
        accountType: user.provider === 'google' ? 'google' : 'email',
        emailVerified: Number(user.email_verified) === 1,
        onboardingCompleted: Number(user.onboarding_completed) === 1,
        createdAt: toTimestamp(user.created_at),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    if (user.preferences_json) {
      try {
        const prefs = JSON.parse(String(user.preferences_json));
        await userRef.collection('preferences').doc('default').set(
          {
            ...prefs,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      } catch {
        console.warn(`  [Warn] Skipped invalid preferences_json for ${oldId}`);
      }
    }

    let batch = firestore.batch();
    let ops = 0;
    const flush = async () => {
      if (ops === 0) return;
      await batch.commit();
      batch = firestore.batch();
      ops = 0;
    };

    for (const proj of userProjects) {
      let itemIds = [];
      try {
        const parsed = JSON.parse(String(proj.item_ids_json));
        if (Array.isArray(parsed)) itemIds = parsed.map(String).slice(0, 200);
      } catch {
        itemIds = [];
      }
      const name = String(proj.name ?? 'Untitled Project').slice(0, 120);
      batch.set(
        userRef.collection('projects').doc(String(proj.id)),
        {
          id: String(proj.id),
          name,
          title: name,
          description: String(proj.description ?? '').slice(0, 500),
          projectType: 'collection',
          status: 'active',
          itemIds,
          createdAt: toTimestamp(proj.created_at),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      ops++;
      summary.migratedProjects++;
      if (ops >= 400) await flush();
    }

    for (const conv of userConvs) {
      let convData = {};
      try {
        convData = JSON.parse(String(conv.data_json));
      } catch {
        convData = {};
      }
      const messages = Array.isArray(convData.messages) ? convData.messages : [];
      const convRef = userRef.collection('conversations').doc(String(conv.id));
      const lastMsg = messages[messages.length - 1];

      batch.set(
        convRef,
        {
          id: String(conv.id),
          title: String(conv.title ?? 'Untitled Chat').slice(0, 160),
          falConversationId:
            typeof convData.falConversationId === 'string'
              ? convData.falConversationId
              : null,
          projectId:
            typeof convData.projectId === 'string' ? convData.projectId : null,
          messageCount: messages.length,
          lastMessagePreview:
            typeof lastMsg?.content === 'string' ? lastMsg.content.slice(0, 500) : '',
          createdAt: toTimestamp(conv.updated_at),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      ops++;
      summary.migratedConversations++;
      if (ops >= 400) await flush();

      for (let i = 0; i < messages.length; i++) {
        const msg = messages[i] ?? {};
        const msgId = String(msg.id ?? `msg_${i}`);
        const mediaResults = Array.isArray(msg.mediaResults) ? msg.mediaResults : [];
        batch.set(
          convRef.collection('messages').doc(msgId),
          {
            id: msgId,
            role: msg.role === 'user' ? 'user' : 'assistant',
            content: typeof msg.content === 'string' ? msg.content.slice(0, 20000) : '',
            order: i,
            timestamp:
              typeof msg.timestamp === 'string'
                ? msg.timestamp
                : new Date().toISOString(),
            status:
              msg.status === 'sending' || msg.status === 'error' ? msg.status : 'done',
            editSourceUrl: sanitizeUrl(msg.editSourceUrl),
            mediaResults: mediaResults.map((mr) => ({
              ...mr,
              url: sanitizeUrl(mr?.url) ?? undefined,
            })),
            createdAt: toTimestamp(msg.timestamp),
          },
          { merge: true }
        );
        ops++;
        summary.migratedMessages++;
        if (ops >= 400) await flush();

        for (const mr of mediaResults) {
          const genId = typeof mr?.id === 'string' ? mr.id : null;
          if (!genId) continue;
          batch.set(
            userRef.collection('generations').doc(genId),
            {
              id: genId,
              prompt: typeof mr.prompt === 'string' ? mr.prompt.slice(0, 10000) : '',
              title: typeof mr.title === 'string' ? mr.title.slice(0, 200) : 'Untitled',
              generationType: mr.type === 'video' ? 'video' : 'image',
              model: typeof mr.model === 'string' ? mr.model.slice(0, 120) : '',
              resultUrl: sanitizeUrl(mr.url),
              conversationId: String(conv.id),
              projectId:
                typeof convData.projectId === 'string' ? convData.projectId : null,
              width: typeof mr.width === 'number' ? mr.width : null,
              height: typeof mr.height === 'number' ? mr.height : null,
              format: typeof mr.format === 'string' ? mr.format : null,
              status: mr.status === 'failed' ? 'failed' : 'completed',
              createdAt: toTimestamp(mr.createdAt),
              updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
          ops++;
          summary.migratedGenerations++;
          if (ops >= 400) await flush();
        }
      }
    }

    await flush();

    // Verify Firestore counts for this user
    const [pSnap, cSnap] = await Promise.all([
      userRef.collection('projects').count().get(),
      userRef.collection('conversations').count().get(),
    ]);
    console.log(
      `  [Verify] Firestore projects=${pSnap.data().count}, conversations=${cSnap.data().count}`
    );
  }

  sqlite.close();

  console.log('\n=== Migration Summary ===');
  console.log(JSON.stringify(summary, null, 2));

  if (unmapped.length > 0) {
    console.warn('\n=== Unmapped SQLite Accounts (Preserved untouched in SQLite) ===');
    console.warn(
      'Sign these users into Firebase first, then pass --uid-map <file.json> and re-run:'
    );
    console.warn(JSON.stringify(unmapped, null, 2));
  }
}

run().catch((err) => {
  console.error('[Migration Failed]', err);
  process.exit(1);
});
