export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  city: string | null;
  avatar_color: string;
  avatar_url: string | null;
  cover_url: string | null;
  unique_id: string | null;
  is_private?: boolean;
  dm_profile_enabled?: boolean;
  dm_family_enabled?: boolean;
  dm_community_enabled?: boolean;
  link_instagram: string | null;
  link_youtube: string | null;
  link_facebook: string | null;
  link_website: string | null;
  link_whatsapp: string | null;
  created_at: string;
}

export interface Sanstha {
  id: string;
  name: string;
  category: string;
  city: string;
  description: string | null;
  created_by: string;
  avatar_color: string;
  avatar_url: string | null;
  cover_url: string | null;
  member_count: number;
  is_verified?: boolean;
  created_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  image_url: string | null;
  caption: string | null;
  sanstha_id: string | null;
  created_at: string;
  visibility?: 'public' | 'family' | 'community';
  mood?: string | null;
  place_name?: string | null;
  unlock_at?: string | null;
  scheduled_at?: string | null;
  family_id?: string | null;
  is_notice?: boolean;
  event_code?: string | null;
  repost_of?: string | null;
  repost_count?: number;
  profiles?: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_color' | 'avatar_url' | 'is_private'> | null;
  sansthas?: Pick<Sanstha, 'id' | 'name' | 'city'> | null;
  post_likes?: { user_id: string }[];
  comments?: { count: number }[];
  original_post?: Post | null;
}

export interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  parent_id?: string | null;
  created_at: string;
  profiles?: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_color' | 'avatar_url'> | null;
  replies?: Comment[];
}

export interface Story {
  id: string;
  user_id: string;
  image_url: string;
  caption: string | null;
  created_at: string;
  expires_at: string;
  profiles?: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_color' | 'avatar_url'> | null;
}

export interface FamilyMember {
  id: string;
  user_id: string;
  member_id: string;
  relation: string;
  created_at: string;
  profiles?: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_color' | 'avatar_url'> | null;
}

export interface FamilyGroup {
  id: string;
  name: string;
  created_by: string;
  invite_code: string;
  created_at: string;
}
