import { useState } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import Avatar from '@/components/Avatar';
import StoryViewer from '@/components/StoryViewer';
import { useStories, uploadStoryImage, createStory, type StoryGroup } from '@/lib/stories';

interface StoriesBarProps {
  currentUserId: string;
  currentUser: { username: string; displayName: string; avatarColor: string } | null;
  onOpenProfile: (userId: string) => void;
  onToast: (msg: string) => void;
}

export default function StoriesBar({ currentUserId, currentUser, onOpenProfile, onToast }: StoriesBarProps) {
  const { groups, loading, reload, deleteStory } = useStories(currentUserId);
  const [uploading, setUploading] = useState(false);
  const [viewerGroupIndex, setViewerGroupIndex] = useState<number | null>(null);

  const myGroupIndex = groups.findIndex((g) => g.userId === currentUserId);
  const hasMyStory = myGroupIndex >= 0;

  async function handleUpload(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Please choose an image file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onToast('Image is too large (max 10 MB).');
      return;
    }
    setUploading(true);
    try {
      const url = await uploadStoryImage(file);
      await createStory(url, '');
      await reload();
      onToast('Story posted — visible for 24 hours');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post your story.');
    } finally {
      setUploading(false);
    }
  }

  function openViewer(group: StoryGroup, indexInList: number) {
    setViewerGroupIndex(group.userId === currentUserId ? Math.max(0, myGroupIndex) : indexInList);
  }

  return (
    <>
      <div className="bg-white border-b border-slate-100">
        <div className="flex gap-4 overflow-x-auto px-4 py-3 scrollbar-hide">
          {/* My story: view own story if it exists, + badge uploads a new one */}
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              id="my-story-upload"
              onChange={(e) => {
                handleUpload(e.target.files?.[0] ?? null);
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
                  uploading ? 'bg-teal-600 cursor-wait' : 'bg-amber-500 cursor-pointer'
                }`}
              >
                {uploading ? (
                  <Loader2 className="w-3 h-3 text-white animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
                )}
              </label>
            </div>
            <span className="text-[11px] text-slate-600 max-w-[64px] truncate">Your story</span>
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
