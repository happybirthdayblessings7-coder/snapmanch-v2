import { useState, useRef, useEffect, type ChangeEvent } from 'react';
import {
  ImagePlus,
  Loader2,
  Type,
  Image as ImageIcon,
  AlertCircle,
  Mic,
  Lock,
  Globe,
  Users,
  Home,
  CalendarClock,
  Clock,
  X,
  Gift,
  Heart,
  Mail,
  Megaphone,
  CalendarDays,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/lib/i18n';
import { useMyFamilyGroups } from '@/lib/groups';
import { getEventByCode, compressImage, type EventAlbum } from '@/lib/events';
import type { Sanstha } from '@/lib/types';

type Audience = 'public' | 'community' | 'family';

interface CreatePostScreenProps {
  sansthas: Sanstha[];
  onClose: () => void;
  onPosted: () => void;
}

type TabKey = 'photo' | 'text';

export default function CreatePostScreen({ sansthas, onClose, onPosted }: CreatePostScreenProps) {
  const { profile } = useAuth();
  const { t, speechLang } = useI18n();
  const { groups: familyGroups } = useMyFamilyGroups(profile?.id ?? null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<TabKey>('photo');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [audience, setAudience] = useState<Audience>('public');
  const [sansthaId, setSansthaId] = useState('');
  const [familyId, setFamilyId] = useState('');
  const [mood, setMood] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [capsuleOn, setCapsuleOn] = useState(false);
  const [unlockAt, setUnlockAt] = useState('');
  const [scheduleOn, setScheduleOn] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [isNotice, setIsNotice] = useState(false);
  const [event, setEvent] = useState<EventAlbum | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('event');
    if (code) getEventByCode(code).then(setEvent);
  }, []);

  const moodLabels: Record<string, string> = {
    celebration: t('moodCelebration'),
    daily: t('moodDaily'),
    inspiration: t('moodInspiration'),
    local: t('moodLocal'),
    travel: t('moodTravel'),
  };

  function switchTab(next: TabKey) {
    setTab(next);
    setError(null);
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

  function toggleMic() {
    if (listening) {
      recognitionRef.current?.stop?.();
      setListening(false);
      return;
    }
    const w = window as unknown as Record<string, unknown>;
    const SR = (w.SpeechRecognition || w.webkitSpeechRecognition) as (new () => unknown) | undefined;
    if (!SR) {
      setError(t('micUnsupported'));
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SR as any)();
    rec.lang = speechLang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e: any) => {
      let finalText = '';
      let interimText = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const chunk = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += `${chunk} `;
        else interimText += chunk;
      }
      if (finalText) {
        setCaption((prev) =>
          `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${finalText}`.slice(0, 500)
        );
        setInterim('');
      } else {
        setInterim(interimText);
      }
    };
    rec.onend = () => {
      setListening(false);
      setInterim('');
    };
    rec.onerror = (e: any) => {
      setListening(false);
      setInterim('');
      const errCode = e?.error;
      if (errCode === 'not-allowed') {
        setError(t('micDenied'));
      } else if (errCode === 'service-not-allowed') {
        setError(t('micDenied'));
      } else if (errCode === 'audio-capture') {
        setError(t('micNoMic'));
      } else if (errCode !== 'aborted' && errCode !== 'no-speech') {
        setError(t('micUnsupported'));
      }
    };
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setError(t('micUnsupported'));
    }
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
    if (audience === 'community' && !sansthaId) {
      setError('Pick a community for a Community post, or switch the audience.');
      return;
    }
    if (audience === 'family' && !familyId) {
      setError('Pick a family group for a Family post, or switch the audience.');
      return;
    }
    if (capsuleOn && !unlockAt) {
      setError('Pick an unlock date and time for the time capsule.');
      return;
    }
    if (scheduleOn && !scheduleAt) {
      setError('Pick a date and time to schedule the post.');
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
        const compressed = await compressImage(file);
        const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from('posts')
          .upload(path, compressed, {
            contentType: 'image/jpeg',
            upsert: false,
          });
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('posts').getPublicUrl(path);
        imageUrl = urlData.publicUrl;
      }

      const { error: insertError } = await supabase.from('posts').insert({
        user_id: userId,
        image_url: imageUrl,
        caption: text,
        sanstha_id: audience === 'community' ? sansthaId : null,
        visibility: audience === 'family' ? 'family' : 'public',
        family_id: audience === 'family' ? familyId : null,
        mood: mood || null,
        place_name: placeName.trim() || null,
        unlock_at: capsuleOn && unlockAt ? new Date(unlockAt).toISOString() : null,
        scheduled_at: scheduleOn && scheduleAt ? new Date(scheduleAt).toISOString() : null,
        is_notice: isNotice && audience === 'community' && !!sansthaId,
        event_code: event?.event_code ?? null,
      });
      if (insertError) throw insertError;

      onPosted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not share your post. Try again.');
      setBusy(false);
    }
  }

  const canPost = !busy && (tab === 'photo' ? !!file : !!caption.trim());

  const capsuleTemplates: { label: string; icon: typeof Gift; days: number }[] = [
    { label: t('tplBirthday'), icon: Gift, days: 365 },
    { label: t('tplAnniversary'), icon: Heart, days: 730 },
    { label: t('tplFuture'), icon: Mail, days: 90 },
  ];

  function applyTemplate(days: number) {
    const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    setCapsuleOn(true);
    setUnlockAt(d.toISOString().slice(0, 16));
  }

  const localNow = (() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  })();

  const audienceOptions: {
    key: Audience;
    label: string;
    desc: string;
    icon: typeof Globe;
  }[] = [
    { key: 'public', label: t('audiencePublic'), desc: t('audiencePublicDesc'), icon: Globe },
    {
      key: 'community',
      label: t('audienceCommunity'),
      desc: t('audienceCommunityDesc'),
      icon: Users,
    },
    { key: 'family', label: t('audienceFamily'), desc: t('audienceFamilyDesc'), icon: Home },
  ];

  const selectedSanstha = sansthas.find((s) => s.id === sansthaId) ?? null;
  const isSansthaAdmin = !!selectedSanstha && selectedSanstha.created_by === profile?.id;

  return (
    <div className="min-h-screen bg-white">
      <div className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="h-14 flex items-center justify-between px-4">
          <button
            onClick={onClose}
            disabled={busy}
            className="text-sm font-semibold text-slate-500 hover:text-teal-900 transition disabled:opacity-40"
          >
            {t('cancel')}
          </button>
          <h2 className="text-base font-bold text-teal-900">{t('newPost')}</h2>
          <span className="w-14" />
        </div>
      </div>

      <div className="pb-10">
        {event && (
          <div className="mx-4 mt-4 flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3">
            <CalendarDays className="w-5 h-5 text-amber-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-teal-900 truncate">
                {t('postingToEvent')}: {event.name}
              </p>
              <p className="text-[11px] text-amber-700 font-mono">{event.event_code}</p>
            </div>
            <button
              onClick={() => setEvent(null)}
              aria-label="Remove event"
              className="p-1.5 rounded-full hover:bg-amber-100 transition"
            >
              <X className="w-4 h-4 text-amber-700" />
            </button>
          </div>
        )}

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
            {t('photoPost')}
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
            {t('textPost')}
          </button>
        </div>

        <div className="px-4 pt-5 space-y-5">
          {tab === 'photo' && (
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
              {preview ? (
                <div className="relative rounded-2xl overflow-hidden border border-slate-200">
                  <img
                    src={preview}
                    alt="Selected preview"
                    className="w-full aspect-square object-cover"
                  />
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
                  <div className="w-16 h
