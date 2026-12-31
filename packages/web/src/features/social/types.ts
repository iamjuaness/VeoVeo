export type MediaType = "movie" | "series";

export interface MediaSummary {
  id: string;
  type: MediaType;
  title: string;
  year?: number;
  poster?: string;
}

export interface ReviewEntry {
  mediaId: string;
  mediaType: MediaType;
  rating: number; // 0-10
  comment?: string;
  updatedAt: string;
  title: string;
  poster?: string;
}

export interface ActivityEntry extends ReviewEntry {
  user: { _id: string; name: string; selectedAvatar?: string };
}

export interface UserProfile {
  _id: string;
  name: string;
  selectedAvatar?: string;
  bio?: string;
  socialLinks?: Record<string, string>;
  isSelf: boolean;
  isFriend: boolean;
  isPublic: boolean;
  restricted: boolean; // not self, not friend, profile not public
  stats: {
    friendsCount: number;
    moviesWatched?: number;
    seriesWatched?: number;
    hoursWatched?: number;
    reviewsCount?: number;
  };
  favorites: MediaSummary[];
  recentlyWatched: (MediaSummary & { watchedAt: string })[];
  reviews: ReviewEntry[];
  lists: { _id: string; title: string; itemsCount: number; posters: string[] }[];
}
