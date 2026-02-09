export interface InBodyEntry {
  id: string;
  user_id: string;
  measured_date: string;
  weight_kg: number | null;
  muscle_mass_kg: number | null;
  body_fat_pct: number | null;
  bmi: number | null;
  basal_metabolic_rate: number | null;
  photo_url: string | null;
  ai_analysis: Record<string, unknown> | null;
  created_at: string;
}
