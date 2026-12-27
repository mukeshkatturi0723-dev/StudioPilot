import { useState } from 'react';
import { Check, FolderOpen, Images, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useStudio } from '../../state/StudioContext';
import { MediaResultCard } from '../workspace/MediaResultCard';

export function ProjectsView() {
  const {
    projects,
    allCreations,
    createProject,
    renameProject,
    deleteProject,
    addCreationToProject,
    removeCreationFromProject,
    setActiveView,
    showToast,
  } = useStudio();

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) ?? null;
  const projectToDelete = projects.find((p) => p.id === deleteConfirmId) ?? null;

  const handleCreate = () => {
    if (!newName.trim()) return;
    const created = createProject(newName, newDesc);
    setNewName('');
    setNewDesc('');
    setCreating(false);
    setSelectedProjectId(created.id);
  };

  const startRename = (id: string, name: string, desc: string) => {
    setEditingProjectId(id);
    setEditName(name);
    setEditDesc(desc);
  };

  const commitRename = () => {
    if (!editingProjectId || !editName.trim()) return;
    renameProject(editingProjectId, editName, editDesc);
    showToast('Project updated.', 'success');
    setEditingProjectId(null);
  };

  const confirmDelete = () => {
    if (!deleteConfirmId) return;
    deleteProject(deleteConfirmId);
    if (selectedProjectId === deleteConfirmId) {
      setSelectedProjectId(null);
    }
    setDeleteConfirmId(null);
  };

  if (selectedProject) {
    const projectItems = allCreations.filter((c) =>
      selectedProject.itemIds.includes(c.id)
    );
    const availableToAdd = allCreations.filter(
      (c) => !selectedProject.itemIds.includes(c.id)
    );
    const isEditing = editingProjectId === selectedProject.id;

    return (
      <div className="flex-1 overflow-y-auto px-5 py-7 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setSelectedProjectId(null)}
                className="mb-2 text-xs transition-opacity hover:opacity-80"
                style={{ color: 'var(--sp-accent)' }}
              >
                ← All Projects
              </button>

              {isEditing ? (
                <div className="max-w-lg space-y-2">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename();
                      if (e.key === 'Escape') setEditingProjectId(null);
                    }}
                    placeholder="Project name"
                    className="w-full rounded-lg border px-3 py-2 text-base font-medium focus:outline-none"
                    style={{
                      backgroundColor: 'var(--sp-elevated)',
                      borderColor: 'var(--sp-accent-border)',
                      color: 'var(--sp-text)',
                    }}
                  />
                  <input
                    type="text"
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    placeholder="Description (optional)"
                    className="w-full rounded-lg border px-3 py-1.5 text-xs focus:outline-none"
                    style={{
                      backgroundColor: 'var(--sp-elevated)',
                      borderColor: 'var(--sp-border)',
                      color: 'var(--sp-text)',
                    }}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={commitRename}
                      className="sp-accent-btn inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingProjectId(null)}
                      className="sp-hover rounded-lg px-3 py-1.5 text-xs"
                      style={{ color: 'var(--sp-text-secondary)' }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <h1
                    className="font-serif-display text-3xl tracking-tight"
                    style={{ color: 'var(--sp-text)' }}
                  >
                    {selectedProject.name}
                  </h1>
                  {selectedProject.description && (
                    <p className="mt-1 text-sm" style={{ color: 'var(--sp-text-secondary)' }}>
                      {selectedProject.description}
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {allCreations.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAddModalOpen(true)}
                  className="sp-accent-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Creations
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  startRename(
                    selectedProject.id,
                    selectedProject.name,
                    selectedProject.description
                  )
                }
                className="sp-hover inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium"
                style={{
                  borderColor: 'var(--sp-border)',
                  color: 'var(--sp-text)',
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                Rename
              </button>
              <button
                type="button"
                onClick={() => setDeleteConfirmId(selectedProject.id)}
                className="sp-hover inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium"
                style={{
                  borderColor: 'var(--sp-border)',
                  color: 'var(--sp-danger)',
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          </div>

          {projectItems.length === 0 ? (
            <div
              className="rounded-2xl border py-16 text-center text-sm"
              style={{
                backgroundColor: 'var(--sp-surface)',
                borderColor: 'var(--sp-border)',
                color: 'var(--sp-text-muted)',
              }}
            >
              No images added yet.{' '}
              {allCreations.length > 0
                ? 'Click "Add Creations" above to organize existing artwork here.'
                : 'Generate an image first, then add it to this project.'}
            </div>
          ) : (
            <div className="columns-1 gap-5 space-y-5 sm:columns-2 lg:columns-3">
              {projectItems.map((item) => (
                <div key={item.id} className="relative break-inside-avoid">
                  <MediaResultCard result={item} compact />
                  <button
                    type="button"
                    onClick={() => removeCreationFromProject(selectedProject.id, item.id)}
                    title="Remove from project"
                    aria-label="Remove from project"
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md"
                    style={{
                      backgroundColor: 'rgba(12,12,15,0.72)',
                      color: '#f4f3f1',
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add existing creations modal */}
        {addModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add creations to project"
            onClick={() => setAddModalOpen(false)}
            className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
            style={{ backgroundColor: 'var(--sp-overlay)' }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border"
              style={{
                backgroundColor: 'var(--sp-elevated)',
                borderColor: 'var(--sp-border-strong)',
                boxShadow: 'var(--sp-shadow-lg)',
              }}
            >
              <div
                className="flex items-center justify-between border-b px-5 py-4"
                style={{ borderColor: 'var(--sp-border)' }}
              >
                <h2 className="text-sm font-semibold" style={{ color: 'var(--sp-text)' }}>
                  Add Creations to {selectedProject.name}
                </h2>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="sp-hover flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{ color: 'var(--sp-text-muted)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5">
                {availableToAdd.length === 0 ? (
                  <p className="py-10 text-center text-sm" style={{ color: 'var(--sp-text-muted)' }}>
                    All of your existing creations are already in this project.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {availableToAdd.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => addCreationToProject(selectedProject.id, item.id)}
                        className="group overflow-hidden rounded-xl border text-left transition-all hover:opacity-90"
                        style={{
                          borderColor: 'var(--sp-border)',
                          backgroundColor: 'var(--sp-surface)',
                        }}
                      >
                        {item.url && (
                          <img
                            src={item.url}
                            alt={item.title}
                            className="aspect-square w-full object-cover"
                          />
                        )}
                        <div className="flex items-center justify-between gap-2 px-2.5 py-2 text-[11px]">
                          <span className="truncate font-medium" style={{ color: 'var(--sp-text)' }}>
                            {item.title}
                          </span>
                          <Plus className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--sp-accent)' }} />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Delete confirmation modal */}
        {projectToDelete && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Delete project confirmation"
            onClick={() => setDeleteConfirmId(null)}
            className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
            style={{ backgroundColor: 'var(--sp-overlay)' }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border p-6"
              style={{
                backgroundColor: 'var(--sp-elevated)',
                borderColor: 'var(--sp-border-strong)',
                boxShadow: 'var(--sp-shadow-lg)',
              }}
            >
              <h2 className="text-base font-semibold" style={{ color: 'var(--sp-text)' }}>
                Delete “{projectToDelete.name}”?
              </h2>
              <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>
                This removes the project folder only. Your generated creations will remain safe in Creations.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmId(null)}
                  className="sp-hover rounded-lg px-3.5 py-2 text-xs font-medium"
                  style={{ color: 'var(--sp-text-secondary)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  className="rounded-lg px-3.5 py-2 text-xs font-medium text-white"
                  style={{ backgroundColor: 'var(--sp-danger)' }}
                >
                  Delete Project
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-5 py-7 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1
              className="font-serif-display text-3xl tracking-tight sm:text-4xl"
              style={{ color: 'var(--sp-text)' }}
            >
              Projects
            </h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--sp-text-secondary)' }}>
              Organize campaigns, festivals, and client artwork into focused collections.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveView('creations')}
              className="sp-hover inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium"
              style={{ borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
            >
              <Images className="h-3.5 w-3.5" style={{ color: 'var(--sp-accent)' }} />
              All Creations ({allCreations.length})
            </button>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="sp-accent-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              New Project
            </button>
          </div>
        </div>

        {creating && (
          <div
            className="animate-fade-in space-y-3 rounded-2xl border p-5"
            style={{
              backgroundColor: 'var(--sp-surface)',
              borderColor: 'var(--sp-border-strong)',
            }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreate();
                }}
                placeholder="Project name (e.g., Diwali Campaign)"
                className="rounded-lg border px-3 py-2 text-sm focus:outline-none"
                style={{
                  backgroundColor: 'var(--sp-elevated)',
                  borderColor: 'var(--sp-border)',
                  color: 'var(--sp-text)',
                }}
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short description (optional)"
                className="rounded-lg border px-3 py-2 text-sm focus:outline-none"
                style={{
                  backgroundColor: 'var(--sp-elevated)',
                  borderColor: 'var(--sp-border)',
                  color: 'var(--sp-text)',
                }}
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCreate}
                disabled={!newName.trim()}
                className="sp-accent-btn rounded-lg px-3.5 py-1.5 text-xs font-medium disabled:opacity-40"
              >
                Create Project
              </button>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="sp-hover rounded-lg px-3 py-1.5 text-xs"
                style={{ color: 'var(--sp-text-secondary)' }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {projects.length === 0 && !creating ? (
          <div
            className="flex flex-col items-center justify-center rounded-2xl border py-20 text-center"
            style={{
              backgroundColor: 'var(--sp-surface)',
              borderColor: 'var(--sp-border)',
            }}
          >
            <FolderOpen className="mb-3 h-8 w-8" style={{ color: 'var(--sp-text-muted)' }} />
            <h2 className="text-base font-medium" style={{ color: 'var(--sp-text)' }}>
              No projects yet
            </h2>
            <p className="mt-1 max-w-sm text-sm" style={{ color: 'var(--sp-text-muted)' }}>
              Create a project to group related creations for a campaign or event.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((proj) => {
              const previewUrl = allCreations.find((c) =>
                proj.itemIds.includes(c.id)
              )?.url;
              return (
                <div
                  key={proj.id}
                  className="group flex flex-col overflow-hidden rounded-xl border transition-all"
                  style={{
                    backgroundColor: 'var(--sp-elevated)',
                    borderColor: 'var(--sp-border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProjectId(proj.id)}
                    className="flex flex-1 flex-col text-left focus:outline-none"
                  >
                    <div
                      className="flex aspect-[16/9] w-full items-center justify-center overflow-hidden"
                      style={{ backgroundColor: 'var(--sp-surface)' }}
                    >
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt={proj.name}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <FolderOpen className="h-7 w-7" style={{ color: 'var(--sp-text-muted)' }} />
                      )}
                    </div>
                    <div className="w-full p-4">
                      <h2 className="text-sm font-medium" style={{ color: 'var(--sp-text)' }}>
                        {proj.name}
                      </h2>
                      <p className="mt-1 text-xs" style={{ color: 'var(--sp-text-muted)' }}>
                        {proj.itemIds.length} creation{proj.itemIds.length === 1 ? '' : 's'}
                        {proj.description ? ` · ${proj.description}` : ''}
                      </p>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
