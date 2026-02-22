export interface Profile {
  id: string;
  display_name: string;
  avatar_emoji: string;
  height_cm: number | null;
  weight_kg: number | null;
  target_body_fat_pct: number | null;
  created_at: string;
}
