import { useState, useEffect, useCallback, useRef } from 'react';
import { X, Trash2 } from 'lucide-react';
import Avatar from '@/components/Avatar';
import type { Story, StoryGroup } from '@/lib/stories';

interface StoryViewerProps {
  groups: StoryGroup[];
  startGroupIndex: number;
  currentUserId: string;
  onDelete: (storyId: string) => void;
  onOpenProfile: (userId: string) => void;
  onClose: () => void;
}

const STORY_DURATION = 5000;

export default function StoryViewer({ groups, startGroupIndex, currentUserId, onDelete, onOpenProfile, onClose }: StoryViewerProps) {
  const [groupIndex, setGroupIndex] = useState(startGroupIndex);
  const [storyIndex, setStoryIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<number | null>(null);

  const group = groups[groupIndex];
  const story: Story | undefined = group?.stories[storyIndex];

  const goNext = useCallback(() => {
    setProgress(0);
    if (!group) return;
    if (storyIndex < group.stories.length - 1) {
      setStoryIndex((i) => i + 1);
    } else if (groupIndex < groups.length - 1) {
      setGroupIndex((g) => g + 1);
      setStoryIndex(0);
    } else {
      onClose();
    }
  }, [group, groupIndex, groups.length, onClose, storyIndex]);

  const goPrev = useCallback(() => {
    setProgress(0);
    if (storyIndex > 0) {
      setStoryIndex((i) => i - 1);
    } else if (groupIndex > 0) {
      setGroupIndex((g) => g - 1);
      setStoryIndex(0);
    }
  }, [groupIndex, storyIndex]);

  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - startedAt) / STORY_DURATION) * 100);
      setProgress(pct);
      if (pct >= 100) goNext();
    }, 50);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [goNext, paused, storyIndex, groupIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, onClose]);

  if (!group || !story) return null;

  const isOwner = story.user_id === currentUserId;

  return (
    <div className="fixed inset-0 z-[60] bg-black flex flex-col">
      <div className="absolute top-0 left-0 right-0 z-10 flex gap-1 px-3 pt-3">
        {group.stories.map((s, i) => (
          <div key={s.id} className="flex-1 h-0.5 rounded-full bg-white/30 overflow-hidden">
            <div
              className="h-full bg-white transition-[width] duration-100 ease-linear"
              style={{ width: i < storyIndex ? '100%' : i === storyIndex ? `${progress}%` : '0%' }}
            />
          </div>
        ))}
      </div>

      <div className="absolute top-6 left-0 right-0 z-10 flex items-center justify-between px-3">
        <button
          onClick={() => onOpenProfile(group.userId)}
          className="flex items-center gap-2.5"
          aria-label={`View ${group.username}'s profile`}
        >
          <Avatar name={group.username} color={group.avatarColor} size="sm" />
          <span className="text-sm font-semibold text-white drop-shadow">{group.username}</span>
          <span className="text-[11px] text-white/70">
            {Math.max(1, Math.ceil((Date.now() - new Date(story.created_at).getTime()) / 3600000))}h ago
          </span>
        </button>
        <div className="flex items-center gap-1">
          {isOwner && (
            <button
              onClick={async () => {
                await onDelete(story.id);
                if (group.stories.length <= 1) {
                  onClose();
                } else {
                  goNext();
                }
              }}
              className="p-2 rounded-full text-white/90 hover:bg-white/10 transition"
              aria-label="Delete story"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
          <button onClick={onClose} className="p-2 rounded-full text-white/90 hover:bg-white/10 transition" aria-label="Close">
            <X className="w-6 h-6" />
          </button>
        </div>
      </div>

      <div className="flex-1 relative flex items-center justify-center" onClick={() => setPaused((p) => !p)}>
        <img src={story.image_url} alt={story.caption ?? 'Story'} className="max-h-[85vh] max-w-full object-contain" />

        <button
          onClick={(e) => {
            e.stopPropagation();
            goPrev();
          }}
          className="absolute left-0 top-0 bottom-0 w-1/3 text-left"
          aria-label="Previous story"
        />
        <button
          onClick={(e) => {
            e.stopPropagation();
            goNext();
          }}
          className="absolute right-0 top-0 bottom-0 w-1/3 text-right"
          aria-label="Next story"
        />

        {story.caption && (
          <div className="absolute bottom-16 left-4 right-4 text-center pointer-events-none">
            <p className="inline-block bg-black/50 backdrop-blur text-white text-sm px-4 py-2 rounded-xl max-w-full break-words">
              {story.caption}
            </p>
          </div>
        )}
      </div>

      {paused && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white/80 text-sm font-semibold pointer-events-none">
          Paused
        </div>
      )}
    </div>
  );
}
