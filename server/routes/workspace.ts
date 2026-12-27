import { Router, type Response } from 'express';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.ts';
import { FirestoreNotConfiguredError } from '../services/firestoreRepository.ts';
import { getRepositoryStatus, getStudioRepository } from '../services/repository.ts';
import type {
  PersistedConversationRow,
  PersistedPreferencesDto,
  PersistedProjectRow,
} from '../services/types.ts';

export const workspaceRouter = Router();

function handleFirestoreError(res: Response, err: unknown, code: string, message: string) {
  if (err instanceof FirestoreNotConfiguredError) {
    res.status(503).json({ error: err.code, message: err.message });
    return;
  }
  console.error(`[Workspace] ${code}:`, err);
  res.status(500).json({ error: code, message });
}

function isValidDocId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 120 &&
    !value.includes('/')
  );
}

/**
 * All workspace endpoints require a cryptographically verified Firebase ID token.
 * User identity is strictly `req.authUser.uid` — never frontend-supplied user IDs.
 */
workspaceRouter.use(requireFirebaseAuth);

workspaceRouter.get('/sync', async (req, res) => {
  const uid = req.authUser!.uid;
  const repo = getStudioRepository();
  const repoStatus = getRepositoryStatus();
  const limit = Number(req.query.conversationsLimit) || 30;
  const cursor =
    typeof req.query.conversationsCursor === 'string'
      ? req.query.conversationsCursor.trim()
      : undefined;

  try {
    const [convPage, projects, preferences, genPage] = await Promise.all([
      repo.getUserConversations(uid, { limit, cursor }),
      repo.getUserProjects(uid),
      repo.getPreferences(uid),
      repo.listGenerations(uid, { limit: Number(req.query.generationsLimit) || 24 }),
    ]);

    res.json({
      conversations: convPage.items,
      conversationsPage: {
        nextCursor: convPage.nextCursor,
        hasMore: convPage.hasMore,
      },
      projects,
      preferences,
      generations: genPage.items,
      generationsPage: {
        nextCursor: genPage.nextCursor,
        hasMore: genPage.hasMore,
      },
      dbProvider: repoStatus.provider,
      dbPersistentCloud: repoStatus.persistentCloud,
    });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      'SYNC_READ_FAILED',
      'Could not load your saved workspace from Cloud Firestore.'
    );
  }
});

workspaceRouter.put('/sync', async (req, res) => {
  const uid = req.authUser!.uid;
  const repo = getStudioRepository();
  const repoStatus = getRepositoryStatus();

  const body = req.body as
    | {
        conversations?: Array<{
          id?: string;
          title?: string;
          updatedAt?: string;
          messages?: unknown[];
          falConversationId?: string;
          projectId?: string;
        }>;
        projects?: Array<{
          id?: string;
          name?: string;
          description?: string;
          itemIds?: string[];
          projectType?: string;
          status?: 'active' | 'archived';
          createdAt?: string;
          updatedAt?: string;
        }>;
        preferences?: Partial<PersistedPreferencesDto>;
      }
    | undefined;

  try {
    const tasks: Promise<unknown>[] = [];

    if (Array.isArray(body?.conversations)) {
      const rows: PersistedConversationRow[] = body.conversations
        .filter((c) => isValidDocId(c?.id))
        .slice(0, 50)
        .map((c) => ({
          id: String(c.id),
          title:
            typeof c.title === 'string' ? c.title.slice(0, 160) : 'Untitled Chat',
          falConversationId:
            typeof c.falConversationId === 'string' ? c.falConversationId : null,
          projectId: typeof c.projectId === 'string' ? c.projectId : null,
          updatedAt:
            typeof c.updatedAt === 'string' ? c.updatedAt : new Date().toISOString(),
          data: c as Record<string, unknown>,
        }));
      tasks.push(repo.replaceUserConversations(uid, rows));
    }

    if (Array.isArray(body?.projects)) {
      const rows: PersistedProjectRow[] = body.projects
        .filter((p) => isValidDocId(p?.id))
        .slice(0, 50)
        .map((p) => ({
          id: String(p.id),
          name:
            typeof p.name === 'string' ? p.name.slice(0, 120) : 'Untitled Project',
          description:
            typeof p.description === 'string' ? p.description.slice(0, 500) : '',
          projectType:
            typeof p.projectType === 'string' ? p.projectType.slice(0, 50) : 'collection',
          status: p.status === 'archived' ? 'archived' : 'active',
          itemIds: Array.isArray(p.itemIds)
            ? p.itemIds.map(String).slice(0, 200)
            : [],
          createdAt:
            typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
          updatedAt:
            typeof p.updatedAt === 'string' ? p.updatedAt : new Date().toISOString(),
        }));
      tasks.push(repo.replaceUserProjects(uid, rows));
    }

    if (body?.preferences && typeof body.preferences === 'object') {
      tasks.push(repo.savePreferences(uid, body.preferences));
    }

    await Promise.all(tasks);

    res.json({
      ok: true,
      dbProvider: repoStatus.provider,
      dbPersistentCloud: repoStatus.persistentCloud,
    });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      'SYNC_WRITE_FAILED',
      'Could not save your workspace changes to Cloud Firestore.'
    );
  }
});

// --- Projects CRUD ---
workspaceRouter.get('/projects', async (req, res) => {
  try {
    const projects = await getStudioRepository().getUserProjects(req.authUser!.uid);
    res.json({ projects });
  } catch (err) {
    handleFirestoreError(res, err, 'PROJECTS_READ_FAILED', 'Could not load projects.');
  }
});

workspaceRouter.post('/projects', async (req, res) => {
  const body = req.body as
    | { id?: string; name?: string; description?: string; projectType?: string; itemIds?: string[] }
    | undefined;
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name) {
    res.status(400).json({ error: 'INVALID_REQUEST', message: 'Project name is required.' });
    return;
  }
  try {
    const project = await getStudioRepository().createProject(req.authUser!.uid, {
      id: isValidDocId(body?.id) ? body.id : undefined,
      name,
      description: typeof body?.description === 'string' ? body.description : '',
      projectType: typeof body?.projectType === 'string' ? body.projectType : 'collection',
      itemIds: Array.isArray(body?.itemIds) ? body.itemIds.map(String) : [],
    });
    res.status(201).json({ project });
  } catch (err) {
    handleFirestoreError(res, err, 'PROJECT_CREATE_FAILED', 'Could not create project.');
  }
});

workspaceRouter.patch('/projects/:projectId', async (req, res) => {
  const { projectId } = req.params;
  if (!isValidDocId(projectId)) {
    res.status(400).json({ error: 'INVALID_PROJECT_ID', message: 'Invalid project ID.' });
    return;
  }
  const body = req.body as
    | { name?: string; description?: string; status?: 'active' | 'archived'; itemIds?: string[] }
    | undefined;
  try {
    const updated = await getStudioRepository().updateProject(req.authUser!.uid, projectId, {
      name: typeof body?.name === 'string' ? body.name : undefined,
      description: typeof body?.description === 'string' ? body.description : undefined,
      status:
        body?.status === 'active' || body?.status === 'archived' ? body.status : undefined,
      itemIds: Array.isArray(body?.itemIds) ? body.itemIds.map(String) : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Project not found.' });
      return;
    }
    res.json({ project: updated });
  } catch (err) {
    handleFirestoreError(res, err, 'PROJECT_UPDATE_FAILED', 'Could not update project.');
  }
});

workspaceRouter.delete('/projects/:projectId', async (req, res) => {
  const { projectId } = req.params;
  if (!isValidDocId(projectId)) {
    res.status(400).json({ error: 'INVALID_PROJECT_ID', message: 'Invalid project ID.' });
    return;
  }
  try {
    const deleted = await getStudioRepository().deleteProject(req.authUser!.uid, projectId);
    if (!deleted) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Project not found.' });
      return;
    }
    res.json({ ok: true, id: projectId });
  } catch (err) {
    handleFirestoreError(res, err, 'PROJECT_DELETE_FAILED', 'Could not delete project.');
  }
});

// --- Paginated Conversations ---
workspaceRouter.get('/conversations', async (req, res) => {
  const limit = Number(req.query.limit) || 20;
  const cursor =
    typeof req.query.cursor === 'string' ? req.query.cursor.trim() : undefined;
  try {
    const page = await getStudioRepository().getUserConversations(req.authUser!.uid, {
      limit,
      cursor,
    });
    res.json({
      conversations: page.items,
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      'CONVERSATIONS_READ_FAILED',
      'Could not load conversations.'
    );
  }
});

workspaceRouter.delete('/conversations', async (req, res) => {
  try {
    const deletedCount = await getStudioRepository().clearUserConversations(
      req.authUser!.uid
    );
    res.json({ ok: true, deletedCount });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      'CONVERSATIONS_CLEAR_FAILED',
      'Could not clear your chat history.'
    );
  }
});

workspaceRouter.delete('/conversations/:conversationId', async (req, res) => {
  const { conversationId } = req.params;
  if (!isValidDocId(conversationId)) {
    res
      .status(400)
      .json({ error: 'INVALID_CONVERSATION_ID', message: 'Invalid conversation ID.' });
    return;
  }
  try {
    const deleted = await getStudioRepository().deleteConversation(
      req.authUser!.uid,
      conversationId
    );
    if (!deleted) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Conversation not found.' });
      return;
    }
    res.json({ ok: true, id: conversationId });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      'CONVERSATION_DELETE_FAILED',
      'Could not delete conversation.'
    );
  }
});

// --- Paginated Generation History ---
workspaceRouter.get('/generations', async (req, res) => {
  const limit = Number(req.query.limit) || 24;
  const cursor =
    typeof req.query.cursor === 'string' ? req.query.cursor.trim() : undefined;
  const projectId =
    typeof req.query.projectId === 'string' && req.query.projectId.trim()
      ? req.query.projectId.trim()
      : undefined;
  try {
    const page = await getStudioRepository().listGenerations(req.authUser!.uid, {
      limit,
      cursor,
      projectId,
    });
    res.json({
      generations: page.items,
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
    });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      'GENERATIONS_READ_FAILED',
      'Could not load generation history.'
    );
  }
});

// --- Preferences ---
workspaceRouter.get('/preferences', async (req, res) => {
  try {
    const preferences = await getStudioRepository().getPreferences(req.authUser!.uid);
    res.json({ preferences });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      'PREFERENCES_READ_FAILED',
      'Could not load preferences.'
    );
  }
});

workspaceRouter.put('/preferences', async (req, res) => {
  const body = req.body as Partial<PersistedPreferencesDto> | undefined;
  if (!body || typeof body !== 'object') {
    res.status(400).json({ error: 'INVALID_REQUEST', message: 'Preferences body required.' });
    return;
  }
  try {
    const preferences = await getStudioRepository().savePreferences(
      req.authUser!.uid,
      body
    );
    res.json({ preferences });
  } catch (err) {
    handleFirestoreError(
      res,
      err,
      'PREFERENCES_WRITE_FAILED',
      'Could not save preferences.'
    );
  }
});
