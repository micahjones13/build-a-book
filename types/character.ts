export interface Character {
  id: string;
  book_id: string;
  name: string;
  description: string;
  image_url: string;
  visual_details?: CharacterVisualDetails;
  created_at: string;
}

export interface CharacterVisualDetails {
  hair_color?: string;
  eye_color?: string;
  clothing_style?: string;
  skin_tone?: string;
  age_range?: string;
  distinctive_features?: string[];
}

export interface CharacterUploadRequest {
  book_id: string;
  name: string;
  description: string;
  image_file: File;
}

export interface CharacterUploadResponse {
  success: boolean;
  character?: Character;
  error?: string;
}
