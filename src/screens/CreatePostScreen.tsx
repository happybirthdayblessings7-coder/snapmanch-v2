import { useState, useRef, useEffect, useMemo, type ChangeEvent } from 'react';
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
  Search,
  Tag,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/lib/i18n';
import { useMyFamilyGroups } from '@/lib/groups';
import { getEventByCode, compressImage, type EventAlbum } from '@/lib/events';
import type { Sanstha } from '@/lib/types';

interface MoodOption {
  value: string;
  emoji: string;
  label: string;
}

interface UserCategoryOption {
  id: string;
  name: string;
  slug: string;
}

const STARTER_CATEGORY_NAMES = ['Memories', 'Family', 'Travel', 'Food', 'Work'];

const TOP_15_MOODS: MoodOption[] = [
  { value: 'manch_samvad', emoji: '🎙️', label: 'Manch Samvad' },
  { value: 'dil_ki_manch', emoji: '💛', label: 'Dil Ki Manch' },
  { value: 'apna_manch', emoji: '✨', label: 'Apna Manch' },
  { value: 'lok_manch', emoji: '🏛️', label: 'Lok Manch' },
  { value: 'parivar_manch', emoji: '🏡', label: 'Parivar Manch' },
  { value: 'celebration', emoji: '🎉', label: 'Celebration' },
  { value: 'daily', emoji: '☀️', label: 'Daily Life' },
  { value: 'inspiration', emoji: '🌟', label: 'Inspiration' },
  { value: 'local', emoji: '📍', label: 'Local Update' },
  { value: 'travel', emoji: '🧳', label: 'Travel' },
  { value: 'seva_manch', emoji: '🤝', label: 'Seva Manch' },
  { value: 'kala_manch', emoji: '🎭', label: 'Kala Manch' },
  { value: 'vichar_manch', emoji: '💡', label: 'Vichar Manch' },
  { value: 'utsav_manch', emoji: '🎊', label: 'Utsav Manch' },
  { value: 'naya_manch', emoji: '🚀', label: 'Naya Manch' },
];

const EXTRA_MOODS: MoodOption[] = [
  { value: 'Happy', emoji: '😊', label: 'Happy' },
  { value: 'Grateful', emoji: '🙏', label: 'Grateful' },
  { value: 'Blessed', emoji: '🌟', label: 'Blessed' },
  { value: 'Excited', emoji: '🤩', label: 'Excited' },
  { value: 'Peaceful', emoji: '🕊️', label: 'Peaceful' },
  { value: 'Calm', emoji: '🌿', label: 'Calm' },
  { value: 'Hopeful', emoji: '🌅', label: 'Hopeful' },
  { value: 'Motivated', emoji: '🔥', label: 'Motivated' },
  { value: 'Focused', emoji: '🎯', label: 'Focused' },
  { value: 'Proud', emoji: '🏅', label: 'Proud' },
  { value: 'Confident', emoji: '🦁', label: 'Confident' },
  { value: 'Energetic', emoji: '⚡', label: 'Energetic' },
  { value: 'Playful', emoji: '😜', label: 'Playful' },
  { value: 'Romantic', emoji: '❤️', label: 'Romantic' },
  { value: 'Nostalgic', emoji: '📻', label: 'Nostalgic' },
  { value: 'Reflective', emoji: '🪞', label: 'Reflective' },
  { value: 'Cozy', emoji: '🛋️', label: 'Cozy' },
  { value: 'Refreshing', emoji: '💧', label: 'Refreshing' },
  { value: 'Mindful', emoji: '🧘', label: 'Mindful' },
  { value: 'Spiritual', emoji: '🕉️', label: 'Spiritual' },
  { value: 'Devotional', emoji: '🪔', label: 'Devotional' },
  { value: 'Festive', emoji: '🎈', label: 'Festive' },
  { value: 'Joyful', emoji: '😄', label: 'Joyful' },
  { value: 'Cheerful', emoji: '🥳', label: 'Cheerful' },
  { value: 'Relieved', emoji: '😌', label: 'Relieved' },
  { value: 'Amused', emoji: '🤭', label: 'Amused' },
  { value: 'Curious', emoji: '🧐', label: 'Curious' },
  { value: 'Creative', emoji: '🎨', label: 'Creative' },
  { value: 'Artistic', emoji: '🖌️', label: 'Artistic' },
  { value: 'Adventurous', emoji: '⛰️', label: 'Adventurous' },
  { value: 'Bold', emoji: '💥', label: 'Bold' },
  { value: 'Determined', emoji: '🏔️', label: 'Determined' },
  { value: 'Humble', emoji: '🌱', label: 'Humble' },
  { value: 'Empathetic', emoji: '🫶', label: 'Empathetic' },
  { value: 'Supportive', emoji: '🫂', label: 'Supportive' },
  { value: 'Friendly', emoji: '🤗', label: 'Friendly' },
  { value: 'Social', emoji: '👥', label: 'Social' },
  { value: 'Quality Time', emoji: '⏳', label: 'Quality Time' },
  { value: 'Weekend Vibe', emoji: '🪩', label: 'Weekend Vibe' },
  { value: 'Morning Fresh', emoji: '🌄', label: 'Morning Fresh' },
  { value: 'Late Night', emoji: '🌙', label: 'Late Night' },
  { value: 'Rainy Day', emoji: '🌧️', label: 'Rainy Day' },
  { value: 'Sunny Day', emoji: '🌞', label: 'Sunny Day' },
  { value: 'Winter Glow', emoji: '🧣', label: 'Winter Glow' },
  { value: 'Summer Heat', emoji: '🥵', label: 'Summer Heat' },
  { value: 'Monsoon Magic', emoji: '⛈️', label: 'Monsoon Magic' },
  { value: 'Foodie', emoji: '🍲', label: 'Foodie' },
  { value: 'Tea & Talks', emoji: '🫖', label: 'Tea & Talks' },
  { value: 'Coffee Break', emoji: '☕', label: 'Coffee Break' },
  { value: 'Street Food', emoji: '🌮', label: 'Street Food' },
  { value: 'Home Cooked', emoji: '🥘', label: 'Home Cooked' },
  { value: 'Fitness', emoji: '💪', label: 'Fitness' },
  { value: 'Workout', emoji: '🏋️', label: 'Workout' },
  { value: 'Yoga', emoji: '🧎', label: 'Yoga' },
  { value: 'Walk & Talk', emoji: '🚶', label: 'Walk & Talk' },
  { value: 'Recovery', emoji: '🩹', label: 'Recovery' },
  { value: 'Wellness', emoji: '💚', label: 'Wellness' },
  { value: 'Work Mode', emoji: '💻', label: 'Work Mode' },
  { value: 'Hustle', emoji: '🚀', label: 'Hustle' },
  { value: 'Milestone', emoji: '🏆', label: 'Milestone' },
  { value: 'Launch Day', emoji: '🎬', label: 'Launch Day' },
  { value: 'Learning', emoji: '📘', label: 'Learning' },
  { value: 'Study', emoji: '✍️', label: 'Study' },
  { value: 'Bookworm', emoji: '📚', label: 'Bookworm' },
  { value: 'Movie Night', emoji: '🍿', label: 'Movie Night' },
  { value: 'Music Vibe', emoji: '🎵', label: 'Music Vibe' },
  { value: 'Retro', emoji: '📼', label: 'Retro' },
  { value: 'Filmy', emoji: '🎞️', label: 'Filmy' },
  { value: 'Dramatic', emoji: '🎪', label: 'Dramatic' },
  { value: 'Poetic', emoji: '🖋️', label: 'Poetic' },
  { value: 'Sarcastic', emoji: '😏', label: 'Sarcastic' },
  { value: 'Witty', emoji: '🦊', label: 'Witty' },
  { value: 'Chill', emoji: '🧊', label: 'Chill' },
  { value: 'Lowkey', emoji: '🤫', label: 'Lowkey' },
  { value: 'Minimal', emoji: '⬜', label: 'Minimal' },
  { value: 'Aesthetic', emoji: '🪻', label: 'Aesthetic' },
  { value: 'Golden Hour', emoji: '🌇', label: 'Golden Hour' },
  { value: 'Throwback', emoji: '⏪', label: 'Throwback' },
  { value: 'Memory', emoji: '📸', label: 'Memory' },
  { value: 'First Time', emoji: '🆕', label: 'First Time' },
  { value: 'Good News', emoji: '📰', label: 'Good News' },
  { value: 'Big Win', emoji: '🥇', label: 'Big Win' },
  { value: 'Lesson Learned', emoji: '💡', label: 'Lesson Learned' },
  { value: 'Growth', emoji: '📈', label: 'Growth' },
  { value: 'Reset', emoji: '🔄', label: 'Reset' },
  { value: 'Fresh Start', emoji: '🌸', label: 'Fresh Start' },
  { value: 'Bored', emoji: '🥱', label: 'Bored' },
  { value: 'Tired', emoji: '😮‍💨', label: 'Tired' },
  { value: 'Sleepy', emoji: '😴', label: 'Sleepy' },
  { value: 'Moody', emoji: '🌥️', label: 'Moody' },
  { value: 'Melancholic', emoji: '🥀', label: 'Melancholic' },
  { value: 'Bittersweet', emoji: '🥲', label: 'Bittersweet' },
  { value: 'Heartfelt', emoji: '💌', label: 'Heartfelt' },
  { value: 'Missing Home', emoji: '🏠', label: 'Missing Home' },
  { value: 'On The Road', emoji: '🛣️', label: 'On The Road' },
  { value: 'Sightseeing', emoji: '🔭', label: 'Sightseeing' },
  { value: 'Nature Lover', emoji: '🌳', label: 'Nature Lover' },
  { value: 'Market Run', emoji: '🛍️', label: 'Market Run' },
  { value: 'Shop Talk', emoji: '🏪', label: 'Shop Talk' },
  { value: 'Business Note', emoji: '📊', label: 'Business Note' },
  { value: 'Community Care', emoji: '🤲', label: 'Community Care' },
  { value: 'Helping Hand', emoji: '🛟', label: 'Helping Hand' },
  { value: 'Shoutout', emoji: '📣', label: 'Shoutout' },
  { value: 'Opinion', emoji: '💬', label: 'Opinion' },
  { value: 'Question', emoji: '❓', label: 'Question' },
  { value: 'Poll Vibe', emoji: '🗳️', label: 'Poll Vibe' },
  { value: 'Announcement', emoji: '📢', label: 'Announcement' },
  { value: 'Reminder', emoji: '⏰', label: 'Reminder' },
];

const MOOD_OPTIONS: MoodOption[] = [...TOP_15_MOODS, ...EXTRA_MOODS];

type Audience = 'public' | 'community' | 'family';

interface CreatePostScreenProps {
  sansthas: Sanstha[];
  onClose: () => void;
  onPosted: () => void;
}

type TabKey = 'photo' | 'text';

function slugifyCategory(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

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
  const [categories, setCategories] = useState<UserCategoryOption[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [mood, setMood] = useState('');
  const [moodSearch, setMoodSearch] = useState('');
  const [showAllMoods, setShowAllMoods] = useState(false);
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
    if (code) void getEventByCode(code).then(setEvent);
  }, []);

  useEffect(() => {
    const userId = profile?.id;
    if (!userId) return;
    let cancelled = false;
    void (async () => {
      const { data } = await supabase
        .from('user_categories')
        .select('id, name, slug')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });
      if (cancelled) return;
      if (data && data.length > 0) {
        setCategories(data as UserCategoryOption[]);
        return;
      }
      const seedRows = STARTER_CATEGORY_NAMES.map((name) => ({
        user_id: userId,
        name,
        slug: slugifyCategory(name),
      }));
      const { data: seeded } = await supabase
        .from('user_categories')
        .upsert(seedRows, { onConflict: 'user_id,slug', ignoreDuplicates: true })
        .select('id, name, slug');
      if (!cancelled && seeded) {
        setCategories(seeded as UserCategoryOption[]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile?.id]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
      recognitionRef.current?.stop?.();
    };
  }, [preview]);

  const moodLabels: Record<string, string> = {
    celebration: t('moodCelebration'),
    daily: t('moodDaily'),
    inspiration: t('moodInspiration'),
    local: t('moodLocal'),
    travel: t('moodTravel'),
  };

  const selectedMoodObj = useMemo(
    () => MOOD_OPTIONS.find((m) => m.value === mood) ?? null,
    [mood]
  );

  const filteredMoods = useMemo(() => {
    const q = moodSearch.trim().toLowerCase();
    const base = q
      ? MOOD_OPTIONS.filter(
          (m) =>
            m.label.toLowerCase().includes(q) ||
            m.value.toLowerCase().includes(q) ||
            m.emoji.toLowerCase().includes(q)
        )
      : MOOD_OPTIONS;
    if (showAllMoods || q) return base;
    const topSlice = base.slice(0, 15);
    if (selectedMoodObj && !topSlice.some((m) => m.value === selectedMoodObj.value)) {
      return [selectedMoodObj, ...topSlice];
    }
    return topSlice;
  }, [moodSearch, showAllMoods, selectedMoodObj]);

  function getMoodDisplayLabel(item: MoodOption) {
    return moodLabels[item.value] || item.label;
  }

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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onerror = (e: any) => {
      setListening(false);
      setInterim('');
      const errCode = e?.error;
      if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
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
    if (capsuleOn && unlockAt && new Date(unlockAt).getTime() <= Date.now()) {
      setError('Time capsule unlock time must be in the future.');
      return;
    }
    if (scheduleOn && !scheduleAt) {
      setError('Pick a date and time to schedule the post.');
      return;
    }
    if (scheduleOn && scheduleAt && new Date(scheduleAt).getTime() <= Date.now()) {
      setError('Scheduled time must be in the future.');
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
        category_id: categoryId || null,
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
            type="button"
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
              type="button"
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
                  <div className="w-16 h-16 rounded-2xl bg-teal-600 flex items-center justify-center">
                    <ImagePlus className="w-8 h-8 text-white" strokeWidth={1.6} />
                  </div>
                  <span className="text-base font-bold text-teal-800">
                    Choose Photo from Gallery
                  </span>
                  <span className="text-xs text-teal-600">JPG or PNG, up to 10 MB</span>
                </button>
              )}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="caption" className="text-sm font-semibold text-teal-900">
                {tab === 'text' ? t('yourThought') : t('caption')}
              </label>
              <button
                type="button"
                onClick={toggleMic}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  listening
                    ? 'bg-red-50 text-red-600 animate-pulse'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                {listening ? t('listening') : t('speak')}
              </button>
            </div>
            <textarea
              id="caption"
              placeholder={t('writeSomething')}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={tab === 'text' ? 7 : 4}
              maxLength={500}
              className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm outline-none resize-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 focus:bg-white transition leading-relaxed placeholder:text-slate-400"
            />
            <p className="text-[11px] text-slate-400 text-right mt-1">{caption.length}/500</p>
            {interim && (
              <p className="text-xs text-teal-600 italic mt-1 animate-pulse">{interim}…</p>
            )}
          </div>

          {/* Post Category (user_categories) */}
          {categories.length > 0 && (
            <div>
              <label
                htmlFor="post-category"
                className="text-sm font-semibold text-teal-900 flex items-center gap-1.5 mb-2"
              >
                <Tag className="w-4 h-4 text-teal-700" />
                Post Category (optional)
              </label>
              <select
                id="post-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full appearance-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-teal-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 focus:bg-white transition"
              >
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Mood / Vibe */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="mood-search" className="text-sm font-semibold text-teal-900">
                Mood / Vibe
                {selectedMoodObj
                  ? ` · ${selectedMoodObj.emoji} ${getMoodDisplayLabel(selectedMoodObj)}`
                  : ''}
              </label>
              <div className="flex items-center gap-2">
                {mood && (
                  <button
                    type="button"
                    onClick={() => setMood('')}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAllMoods((v) => !v)}
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  {showAllMoods ? 'Top 15' : `More moods (${MOOD_OPTIONS.length})`}
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="mood-search"
                type="text"
                value={moodSearch}
                onChange={(e) => setMoodSearch(e.target.value)}
                placeholder="Search moods & vibes..."
                className="w-full rounded-2xl border border-slate-300 bg-slate-50 pl-10 pr-4 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 focus:bg-white transition"
              />
            </div>

            <div
              className="flex flex-wrap gap-1.5 max-h-60 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5 snapmanch-moods-scroll"
              style={{ scrollbarGutter: 'stable' }}
            >
              {filteredMoods.length === 0 ? (
                <p className="text-xs text-slate-400 py-1 px-1">No matching mood found.</p>
              ) : (
                filteredMoods.map((item) => {
                  const active = mood === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setMood(active ? '' : item.value)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'bg-teal-700 text-white shadow-sm'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{item.emoji}</span>
                      <span>{getMoodDisplayLabel(item)}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Location tag */}
          <div>
            <label htmlFor="place-name" className="text-sm font-semibold text-teal-900 block mb-2">
              Location (optional)
            </label>
            <input
              id="place-name"
              type="text"
              value={placeName}
              onChange={(e) => setPlaceName(e.target.value)}
              placeholder="Type any city, area, or landmark..."
              maxLength={100}
              className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 focus:bg-white transition"
            />
          </div>

          {/* Audience selector */}
          <div>
            <p className="text-sm font-semibold text-teal-900 mb-2">{t('audience')}</p>
            <div className="grid grid-cols-3 gap-2">
              {audienceOptions.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAudience(key)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl py-3 text-xs font-semibold border-2 transition ${
                    audience === key
                      ? key === 'family'
                        ? 'border-amber-500 bg-amber-50 text-amber-700'
                        : 'border-teal-600 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              {audienceOptions.find((a) => a.key === audience)?.desc}
            </p>
          </div>

          {/* Community selector */}
          {audience === 'community' && (
            <div>
              <label
                htmlFor="community-select"
                className="text-sm font-semibold text-teal-900 block mb-2"
              >
                Select Community
              </label>
              {sansthas.length === 0 ? (
                <p className="text-xs text-slate-500 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5">
                  No communities available yet. Join or create a community first.
                </p>
              ) : (
                <select
                  id="community-select"
                  value={sansthaId}
                  onChange={(e) => {
                    setSansthaId(e.target.value);
                    setError(null);
                  }}
                  className="w-full appearance-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-teal-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 focus:bg-white transition"
                >
                  <option value="">Choose a community...</option>
                  {sansthas.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.emoji} {s.name}
                      {s.city ? ` (${s.city})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Family selector */}
          {audience === 'family' && (
            <div>
              <label
                htmlFor="family-select"
                className="text-sm font-semibold text-teal-900 block mb-2"
              >
                {t('selectFamily')}
              </label>
              {familyGroups.length === 0 ? (
                <p className="text-xs text-slate-500 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5">
                  {t('noFamilyGroups')}
                </p>
              ) : (
                <select
                  id="family-select"
                  value={familyId}
                  onChange={(e) => {
                    setFamilyId(e.target.value);
                    setError(null);
                  }}
                  className="w-full appearance-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-teal-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 focus:bg-white transition"
                >
                  <option value="">{t('selectFamily')}</option>
                  {familyGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.invite_code})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Time capsule */}
          <div
            className={`rounded-2xl border p-4 ${
              capsuleOn ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-white'
            }`}
          >
            <button
              type="button"
              onClick={() => setCapsuleOn((v) => !v)}
              className="flex items-center justify-between w-full text-left"
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-teal-900">
                <CalendarClock
                  className={`w-4 h-4 ${capsuleOn ? 'text-amber-600' : 'text-slate-400'}`}
                />
                {t('unlockDate')}
              </span>
              <span
                className={`relative inline-block h-5 w-9 rounded-full transition ${
                  capsuleOn ? 'bg-amber-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                    capsuleOn ? 'left-[18px]' : 'left-0.5'
                  }`}
                />
              </span>
            </button>
            {capsuleOn && (
              <div className="mt-3">
                <input
                  type="datetime-local"
                  value={unlockAt}
                  min={localNow}
                  onChange={(e) => setUnlockAt(e.target.value)}
                  className="w-full rounded-xl border border-amber-200 bg-white px-4 py-2.5 text-sm text-teal-900 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100 transition"
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {capsuleTemplates.map(({ label, icon: Icon, days }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => applyTemplate(days)}
                      className="inline-flex items-center gap-1 rounded-full bg-white border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-50 transition"
                    >
                      <Icon className="w-3 h-3" />
                      {label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-amber-700 mt-1.5 flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  {t('unlockHint')}
                </p>
              </div>
            )}
          </div>

          {/* Schedule post */}
          <div
            className={`rounded-2xl border p-4 ${
              scheduleOn ? 'border-teal-300 bg-teal-50/60' : 'border-slate-200 bg-white'
            }`}
          >
            <button
              type="button"
              onClick={() => setScheduleOn((v) => !v)}
              className="flex items-center justify-between w-full text-left"
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-teal-900">
                <Clock className={`w-4 h-4 ${scheduleOn ? 'text-teal-700' : 'text-slate-400'}`} />
                {t('schedulePost')}
              </span>
              <span
                className={`relative inline-block h-5 w-9 rounded-full transition ${
                  scheduleOn ? 'bg-teal-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                    scheduleOn ? 'left-[18px]' : 'left-0.5'
                  }`}
                />
              </span>
            </button>
            {scheduleOn && (
              <div className="mt-3">
                <input
                  type="datetime-local"
                  value={scheduleAt}
                  min={localNow}
                  onChange={(e) => setScheduleAt(e.target.value)}
                  className="w-full rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm text-teal-900 outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100 transition"
                />
                <p className="text-[11px] text-teal-700 mt-1.5 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {t('scheduleHint')}
                </p>
              </div>
            )}
          </div>

          {/* Official notice toggle */}
          {audience === 'community' && sansthaId && isSansthaAdmin && (
            <button
              type="button"
              onClick={() => setIsNotice((v) => !v)}
              className={`w-full flex items-center justify-between rounded-2xl border p-4 transition ${
                isNotice ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-white'
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-teal-900">
                <Megaphone
                  className={`w-4 h-4 ${isNotice ? 'text-amber-600' : 'text-slate-400'}`}
                />
                {t('pinNotice')}
              </span>
              <span
                className={`relative inline-block h-5 w-9 rounded-full transition ${
                  isNotice ? 'bg-amber-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                    isNotice ? 'left-[18px]' : 'left-0.5'
                  }`}
                />
              </span>
            </button>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handlePostNow()}
            disabled={!canPost}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-teal-600 py-4 text-base font-bold text-white shadow-lg shadow-teal-600/30 transition active:scale-[0.98] hover:bg-teal-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {busy && <Loader2 className="w-5 h-5 animate-spin" />}
            {busy ? t('posting') : t('postNow')}
          </button>
        </div>
      </div>
    </div>
  );
}
