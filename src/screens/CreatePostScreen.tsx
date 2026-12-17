import { useState, useRef, type ChangeEvent } from 'react';
import { ImagePlus, Loader2, Type, Image as ImageIcon, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import Avatar from '@/components/Avatar';
import type { Sanstha } from '@/lib/types';

interface CreatePostScreenProps {
  sansthas: Sanstha[];
  onClose: () => void;
  onPosted: () => void;
}

type TabKey = 'photo' | 'text';

export default function CreatePostScreen({ sansthas, onClose, onPosted }: CreatePostScreenProps) {
  const { profile } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<TabKey>('photo');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [sansthaId, setSansthaId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchTab(next: TabKey) {
    setTab(next);
    setError(null);
    if (next === 'photo' && !file) {
      // text can be written in either tab; keep it, nothing to clear
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setError('Please choose an image file.');
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError('Image is too large (max 10 MB).');
      return;
    }
    setError(null);
    setFile(f);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(f);
    });
  }

  function clearPhoto() {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function handlePostNow() {
    const text = caption.trim();
    if (busy) return;
    if (tab === 'photo' && !file) {
      setError('Please choose a photo first.');
      return;
    }
    if (tab === 'text' && !text) {
      setError('Write something before posting.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (!userId) throw new Error('Not signed in');

      let imageUrl: string | null = null;
      if (tab === 'photo' && file) {
        const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: uploadError } = await supabase.storage.from('posts').upload(path, file, {
          contentType: file.type,
          upsert: false,
        });
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('posts').getPublicUrl(path);
        imageUrl = urlData.publicUrl;
      }

      const { error: insertError } = await supabase.from('posts').insert({
        image_url: imageUrl,
        caption: text,
        sanstha_id: sansthaId || null,
      });
      if (insertError) throw insertError;

      onPosted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not share your post. Try again.');
      setBusy(false);
    }
  }

  const canPost = busy || (tab === 'photo' ? !!file : !!caption.trim());

  return (
    <div className="min-h-screen bg-white">
      <div className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="h-14 flex items-center justify-between px-4">
          <button
            onClick={onClose}
            disabled={busy}
            className="text-sm font-semibold text-slate-500 hover:text-teal-900 transition disabled:opacity-40"
          >
            Cancel
          </button>
          <h2 className="text-base font-bold text-teal-900">New Post</h2>
          <span className="w-14" />
        </div>
      </div>

      <div className="pb-10">
        {/* Post type tabs */}
        <div className="grid grid-cols-2 gap-3 px-4 pt-4">
          <button
            type="button"
            onClick={() => switchTab('photo')}
            className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold border-2 transition ${
              tab === 'photo'
                ? 'border-teal-600 bg-teal-50 text-teal-800'
                : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            Photo Post
          </button>
          <button
            type="button"
            onClick={() => switchTab('text')}
            className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold border-2 transition ${
              tab === 'text'
                ? 'border-amber-500 bg-amber-50 text-amber-700'
                : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
            }`}
          >
            <Type className="w-4 h-4" />
            Text / Vichar
          </button>
        </div>

        <div className="px-4 pt-5 space-y-5">
          {tab === 'photo' && (
            <div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
              {preview ? (
                <div className="relative rounded-2xl overflow-hidden border border-slate-200">
                  <img src={preview} alt="Selected preview" className="w-full aspect-square object-cover" />
                  <div className="absolute inset-x-0 bottom-0 flex gap-2 justify-center bg-gradient-to-t from-black/70 to-transparent p-3">
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="px-4 py-1.5 rounded-full bg-white/95 text-xs font-semibold text-teal-800"
                    >
                      Change photo
                    </button>
                    <button
                      type="button"
                      onClick={clearPhoto}
                      className="px-4 py-1.5 rounded-full bg-black/50 text-xs font-semibold text-white"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full rounded-2xl border-2 border-dashed border-teal-300 bg-teal-50/60 py-14 flex flex-col items-center gap-3 hover:bg-teal-50 transition"
                >
                  <div className="w-16 h-16 rounded-2xl bg-teal-600 flex items-center justify-center">
                    <ImagePlus className="w-8 h-8 text-white" strokeWidth={1.6} />
                  </div>
                  <span className="text-base font-bold text-teal-800">Choose Photo from Gallery</span>
                  <span className="text-xs text-teal-600">JPG or PNG, up to 10 MB</span>
                </button>
              )}
            </div>
          )}

          <div>
            <label htmlFor="caption" className="text-sm font-semibold text-teal-900 block mb-2">
              {tab === 'text' ? 'Your vichar / thought' : 'Caption'}
            </label>
            <textarea
              id="caption"
              placeholder="Write something..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={tab === 'text' ? 7 : 4}
              maxLength={500}
              className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm outline-none resize-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 focus:bg-white transition leading-relaxed placeholder:text-slate-400"
            />
            <p className="text-[11px] text-slate-400 text-right mt-1">{caption.length}/500</p>
          </div>

          <div>
            <label htmlFor="sanstha-select" className="text-sm font-semibold text-teal-900 block mb-2">
              Community &amp; Organisation
            </label>
            <select
              id="sanstha-select"
              value={sansthaId}
              onChange={(e) => setSansthaId(e.target.value)}
              className="w-full appearance-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-teal-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 focus:bg-white transition"
            >
              <option value="">No Community — post to all</option>
              {sansthas.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.emoji} {s.name}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handlePostNow}
            disabled={!canPost}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-teal-600 py-4 text-base font-bold text-white shadow-lg shadow-teal-600/30 transition active:scale-[0.98] hover:bg-teal-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {busy && <Loader2 className="w-5 h-5 animate-spin" />}
            {busy ? 'Posting…' : 'Post Now'}
          </button>
        </div>
      </div>
    </div>
  );
}
