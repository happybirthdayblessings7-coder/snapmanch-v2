import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export interface EventAlbum {
  id: string;
  name: string;
  event_code: string;
  event_date: string | null;
  created_by: string;
  created_at: string;
  unique_id?: string | null;
  cover_url?: string | null;
}

export function generateEventCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}

export async function createEvent(name: string, eventDate: string | null): Promise<EventAlbum | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) return null;
  const { data: uid } = await supabase.rpc('next_entity_id', { prefix: 'SM-E' });
  const { data, error } = await supabase
    .from('events')
    .insert({ name: name.trim(), event_code: generateEventCode(), event_date: eventDate || null, unique_id: uid as string | undefined })
    .select()
    .maybeSingle();
  if (error || !data) {
    console.error('Failed to create event:', error?.message);
    return null;
  }
  return data as EventAlbum;
}

export async function getEventByCode(code: string): Promise<EventAlbum | null> {
  const { data } = await supabase
    .from('events')
    .select('id, name, event_code, event_date, created_by, created_at')
    .eq('event_code', code.trim().toUpperCase())
    .maybeSingle();
  return (data as EventAlbum) ?? null;
}

export function useMyEvents(currentUserId: string | null) {
  const [events, setEvents] = useState<EventAlbum[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!currentUserId) {
      setEvents([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('events')
      .select('id, name, event_code, event_date, created_by, created_at')
      .order('created_at', { ascending: false })
      .limit(50);
    setEvents((data ?? []) as EventAlbum[]);
    setLoading(false);
  }, [currentUserId]);

  useEffect(() => {
    load();
  }, [load]);

  return { events, loading, reload: load };
}

export function eventUrl(code: string): string {
  return `${window.location.origin}/?event=${code}`;
}

const MAX_DIMENSION = 1600;

// Compresses an image file client-side via canvas so uploads stay ~150-300 KB.
export async function compressImage(file: File): Promise<Blob> {
  const targetBytes = 300 * 1024;
  const bitmap = await createImageBitmap(file);
  let width = bitmap.width;
  let height = bitmap.height;
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const scale = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  let quality = 0.8;
  let blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
  );
  while (blob && blob.size > targetBytes && quality > 0.35) {
    quality -= 0.15;
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
    );
  }
  if (!blob) return file;
  return blob.size < file.size ? blob : file;
}
