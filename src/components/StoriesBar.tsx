import { useState } from 'react';
import { Plus, Loader2, X } from 'lucide-react';
import Avatar from '@/components/Avatar';
import StoryViewer from '@/components/StoryViewer';
import { useStories, uploadStoryImage, createStory, type StoryGroup } from '@/lib/stories';
import { useI18n } from '@/lib/i18n';

interface StoriesBarProps {
  currentUserId: string;
  currentUser: { username: string; displayName: string; avatarColor: string } | null;
  onOpenProfile: (userId: string) => void;
  onToast: (msg: string) => void;
}

export default function StoriesBar({ currentUserId, currentUser, onOpenProfile, onToast }: StoriesBarProps) {
  const { t } = useI18n();
  const { groups, loading, reload, deleteStory } = useStories(currentUserId);
  const [uploading, setUploading] = useState(false);
  const [viewerGroupIndex, setViewerGroupIndex] = useState<number | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreview, setPendingPreview] = useState<string | null>(null);
  const [pendingCaption, setPendingCaption] = useState('');
  const [posting, setPosting] = useState(false);

  const myGroupIndex = groups.findIndex((g) => g.userId === currentUserId);
  const hasMyStory = myGroupIndex >= 0;

  function handlePick(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Please choose an image file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onToast('Image is too large (max 10 MB).');
      return;
    }
    setPendingFile(file);
    setPendingPreview(URL.createObjectURL(file));
    setPendingCaption('');
  }

  async function handlePostStory() {
    if (!pendingFile) return;
    setPosting(true);
    try {
      const url = await uploadStoryImage(pendingFile);
      await createStory(url, pendingCaption);
      await reload();
      onToast(t('storyPosted'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post your story.');
    } finally {
      URL.revokeObjectURL(pendingPreview ?? '');
      setPendingFile(null);
      setPendingPreview(null);
      setPendingCaption('');
      setPosting(false);
    }
  }

  function cancelPending() {
    URL.revokeObjectURL(pendingPreview ?? '');
    setPendingFile(null);
    setPendingPreview(null);
    setPendingCaption('');
  }

  function openViewer(group: StoryGroup, indexInList: number) {
    setViewerGroupIndex(group.userId === currentUserId ? Math.max(0, myGroupIndex) : indexInList);
  }

  return (
    <>
      <div className="bg-white border-b border-slate-100">
        <div className="flex gap-4 overflow-x-auto px-4 py-3 scrollbar-hide">
          {/* My story: view own story if it exists, + badge starts the upload flow */}
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading || posting}
              id="my-story-upload"
              onChange={(e) => {
                handlePick(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
            <div className="relative">
              <button
                type="button"
                onClick={() => hasMyStory && setViewerGroupIndex(myGroupIndex)}
                className="block"
                aria-label={hasMyStory ? 'View your story' : 'No story yet'}
              >
                <Avatar
                  name={currentUser?.username ?? '?'}
                  color={currentUser?.avatarColor ?? 'from-teal-600 to-teal-800'}
                  size="lg"
                  ring={hasMyStory}
                />
              </button>
              <label
                htmlFor="my-story-upload"
                className={`absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full border-2 border-white flex items-center justify-center ${
                  posting ? 'bg-teal-600 cursor-wait' : 'bg-amber-500 cursor-pointer'
                }`}
              >
                {posting ? (
                  <Loader2 className="w-3 h-3 text-white animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
                )}
              </label>
            </div>
            <span className="text-[11px] text-slate-600 max-w-[64px] truncate">{t('yourStory')}</span>
          </div>

          {loading && (
            <div className="flex items-center">
              <Loader2 className="w-5 h-5 text-teal-600 animate-spin" />
            </div>
          )}

          {groups.map((group, i) =>
            group.userId === currentUserId ? null : (
              <button key={group.userId} onClick={() => openViewer(group, i)} className="flex flex-col items-center gap-1.5 shrink-0">
                <Avatar name={group.username} color={group.avatarColor} size="lg" ring />
                <span className="text-[11px] text-slate-600 max-w-[64px] truncate">{group.username}</span>
              </button>
            )
          )}
        </div>
      </div>

      {pendingPreview && (
        <div className="fixed inset-0 z-[60] bg-black flex flex-col" onClick={posting ? undefined : cancelPending}>
          <div
            className="flex-1 flex flex-col min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 pt-5 pb-3">
              <span className="text-sm font-semibold text-white">{t('newStory')}</span>
              <button onClick={cancelPending} className="p-2 rounded-full text-white/90 hover:bg-white/10 transition" aria-label="Cancel story">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="flex-1 min-h-0 flex items-center justify-center px-4">
              <img src={pendingPreview} alt="Story preview" className="max-h-[65vh] max-w-full object-contain rounded-xl" />
            </div>
            <div className="px-4 pb-8 pt-3 space-y-3">
              <input
                type="text"
                value={pendingCaption}
                onChange={(e) => setPendingCaption(e.target.value)}
                placeholder={t('addCaption')}
                maxLength={100}
                className="w-full rounded-full bg-white/10 border border-white/20 px-4 py-2.5 text-sm text-white placeholder:text-white/50 outline-none focus:border-white/40 transition"
              />
              <button
                onClick={handlePostStory}
                disabled={posting}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-teal-600 py-3 text-sm font-bold text-white shadow-lg transition active:scale-[0.98] hover:bg-teal-500 disabled:opacity-60"
              >
                {posting && <Loader2 className="w-4 h-4 animate-spin" />}
                {posting ? t('posting') : t('shareStory')}
              </button>
            </div>
          </div>
        </div>
      )}

      {viewerGroupIndex !== null && groups[viewerGroupIndex] && (
        <StoryViewer
          groups={groups}
          startGroupIndex={viewerGroupIndex}
          currentUserId={currentUserId}
          onDelete={async (id) => {
            await deleteStory(id);
            await reload();
          }}
          onOpenProfile={(uid) => {
            setViewerGroupIndex(null);
            onOpenProfile(uid);
          }}
          onClose={() => setViewerGroupIndex(null)}
        />
      )}
    </>
  );
}
