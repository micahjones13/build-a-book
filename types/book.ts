import { Character } from "./character";
import { Page } from "./page";

export interface Book {
  id: string;
  user_id?: string | null;
  session_id?: string | null;
  email?: string | null;
  title: string;
  plot_description: string;
  age_range: string;
  themes: string[];
  status: 'draft' | 'generating' | 'completed' | 'purchased';
  created_at: string;
  updated_at: string;
}

export interface CreateBookRequest {
  title: string;
  plot_description: string;
  age_range: string;
  themes: string[];
  session_id?: string;
  email?: string;
  user_id?: string;
}

export interface BookGenerationRequest {
  book_id: string;
  characters: Character[];
}

export interface BookGenerationResponse {
  success: boolean;
  pages?: Page[];
  error?: string;
}
