import { Character } from "./character";

export interface Page {
  id: string;
  book_id: string;
  page_number: number;
  story_text: string;
  image_url?: string;
  image_prompt: string;
  created_at: string;
  updated_at: string;
}

export interface PageGenerationRequest {
  book_id: string;
  page_number: number;
  story_text: string;
  characters: Character[];
  visual_style: string;
}

export interface PageRegenerationRequest {
  page_id: string;
  type: 'text' | 'image' | 'both';
  new_prompt?: string;
}

export interface PageRegenerationResponse {
  success: boolean;
  page?: Page;
  error?: string;
}
