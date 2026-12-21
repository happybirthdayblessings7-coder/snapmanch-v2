import { useState, type FormEvent } from 'react';
import { CornerDownRight, Loader2, Send } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export interface CommentNode {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  parent_id: string | null;
  created_at: string;
  replies: CommentNode[];
  profiles?: {
    id: string;
    username?: string | null;
    display_name?: string | null;
    avatar_color?: string | null;
    avatar_url?: string | null;
  } | null;
}

interface CommentThreadProps {
  postId: string;
  currentUserId: string;
  nodes: CommentNode[];
  onCreated: () => Promise<void> | void;
  onToast: (msg: string) => void;
  depth?: number;
}

export default function CommentThread({
  postId,
  currentUserId,
  nodes,
  onCreated,
  onToast,
  depth = 0,
}: CommentThreadProps) {
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleReplySubmit(e: FormEvent, parentId: string) {
    e.preventDefault();
    if (!currentUserId) {
      onToast('Please sign in to reply');
      return;
    }
    const clean = replyText.trim();
    if (!clean || submitting) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.from('comments').insert({
        post_id: postId,
        user_id: currentUserId,
        body: clean,
        parent_id: parentId,
      });
      if (error) throw error;

      setReplyText('');
      setReplyToId(null);
      await onCreated();
      onToast('Reply posted');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post reply');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={depth > 0 ? 'ml-4 pl-3 border-l border-slate-200 space-y-2.5' : 'space-y-3'}>
      {nodes.map((node) => {
        const isReplying = replyToId === node.id;
        const label =
          node.profiles?.display_name ||
          node.profiles?.username ||
          `@${node.user_id.slice(0, 8)}`;

        return (
          <div key={node.id} className="space-y-1.5">
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-teal-900 notranslate">
                  {label}
                </span>
                <span className="text-[10px] text-slate-400">
                  {new Date(node.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="text-sm text-slate-700 mt-0.5 break-words">{node.body}</p>
              <button
                type="button"
                onClick={() => setReplyToId(isReplying ? null : node.id)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline mt-1"
              >
                <CornerDownRight className="w-3 h-3" />
                {isReplying ? 'Cancel' : 'Reply'}
              </button>
            </div>

            {isReplying && (
              <form onSubmit={(e) => void handleReplySubmit(e, node.id)} className="flex gap-2 pl-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply..."
                  disabled={submitting}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-teal-500"
                />
                <button
                  type="submit"
                  disabled={submitting || !replyText.trim()}
                  className="rounded-xl bg-teal-700 px-3 py-1.5 text-white disabled:opacity-50"
                  aria-label="Send reply"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </form>
            )}

            {node.replies.length > 0 && (
              <CommentThread
                postId={postId}
                currentUserId={currentUserId}
                nodes={node.replies}
                onCreated={onCreated}
                onToast={onToast}
                depth={depth + 1}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
