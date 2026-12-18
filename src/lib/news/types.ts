export type NewsCategory = 'gold' | 'silver' | 'both' | 'market';

export interface BullionNewsItem {
  id: string;
  title: string;
  link: string;
  source: string;
  publishedAt: string; // ISO string
  category: NewsCategory;
  description?: string;
  content?: string;
}

export interface BullionNewsFeed {
  items: BullionNewsItem[];
  updatedAt: string;
  isCached: boolean;
  error?: string;
}
