export interface ChatMessage {
  id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string | null;
  image_urls: string[];
  feedback: AiFeedback | null;
  created_at: string;
}

export interface AiFeedback {
  message: string;
  identified_foods: string[];
  estimated_calories: number;
  nutrition: {
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
  };
  score: number;
  strengths: string[];
  improvements: string[];
  suggestions: string[];
}
