-- ==========================================
-- MealCoach 초기 스키마
-- ==========================================

-- 프로필 테이블
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '사용자',
  height_cm NUMERIC(5,1),
  weight_kg NUMERIC(5,1),
  target_body_fat_pct NUMERIC(4,1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- 자동 프로필 생성 트리거
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', '사용자'));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 채팅 메시지 테이블
CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT,
  image_urls TEXT[] DEFAULT '{}',
  feedback JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_user_created ON public.chat_messages(user_id, created_at DESC);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own messages"
  ON public.chat_messages FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own messages"
  ON public.chat_messages FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 인바디 테이블
CREATE TABLE public.inbody_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  measured_date DATE NOT NULL,
  weight_kg NUMERIC(5,1),
  muscle_mass_kg NUMERIC(5,1),
  body_fat_pct NUMERIC(4,1),
  bmi NUMERIC(4,1),
  basal_metabolic_rate INTEGER,
  photo_url TEXT,
  ai_analysis JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_inbody_user_date ON public.inbody_entries(user_id, measured_date DESC);

ALTER TABLE public.inbody_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own inbody"
  ON public.inbody_entries FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own inbody"
  ON public.inbody_entries FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own inbody"
  ON public.inbody_entries FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own inbody"
  ON public.inbody_entries FOR DELETE USING (auth.uid() = user_id);

-- ==========================================
-- Storage 버킷은 Supabase 대시보드에서 생성:
-- 1. meal-photos (Private)
-- 2. inbody-photos (Private)
-- ==========================================
