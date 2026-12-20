export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  city: string | null;
  avatar_color: string;
  created_at: string;
  unique_id?: string | null;
  avatar_url?: string | null;
  cover_url?: string | null;
  link_instagram?: string | null;
  link_youtube?: string | null;
  link_facebook?: string | null;
  link_website?: string | null;
  link_whatsapp?: string | null;
}

export interface Sanstha {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  city: string | null;
  emoji: string;
  color: string;
  created_by: string | null;
  created_at: string;
  is_private: boolean;
  invite_code: string | null;
  unique_id?: string | null;
  cover_url?: string | null;
  link_instagram?: string | null;
  link_youtube?: string | null;
  link_facebook?: string | null;
  link_website?: string | null;
  link_whatsapp?: string | null;
}

export interface SansthaWithStats extends Sanstha {
  member_count: number;
  post_count: number;
  joined: boolean;
}

export interface PostAuthor {
  id: string;
  username: string;
  display_name: string | null;
  avatar_color: string;
}

export interface Post {
  id: string;
  user_id: string;
  image_url: string | null;
  caption: string | null;
  sanstha_id: string | null;
  visibility: 'public' | 'family';
  mood: string | null;
  unlock_at: string | null;
  scheduled_at: string | null;
  family_id: string | null;
  is_notice: boolean;
  event_code: string | null;
  created_at: string;
  profile: PostAuthor | null;
  sanstha: Sanstha | null;
  post_likes: { user_id: string }[];
  comments: { count: number }[];
}

export interface PostComment {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
  profile: PostAuthor | null;
}

export type NotificationKind = 'like' | 'comment' | 'follow';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  actor: PostAuthor;
  postId: string | null;
  postImage: string | null;
  postCaption: string | null;
  commentBody: string | null;
  createdAt: string;
}

export interface Ad {
  id: number;
  sponsor: string;
  headline: string;
  subline: string;
  cta: string;
  image: string;
}
