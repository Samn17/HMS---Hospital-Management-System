-- ==============================================================================
-- WARD, ROOM & BED MANAGEMENT MODULE MIGRATION
-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard/project/ngutxamtoffwrireyeqb/sql)
-- ==============================================================================

-- 1. Create Wards Table
CREATE TABLE IF NOT EXISTS public.wards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL DEFAULT 'GENERAL',
  description TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Enhance Rooms Table with Ward Foreign Key and Additional Metadata
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS "wardId" UUID REFERENCES public.wards(id) ON DELETE SET NULL;
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS code TEXT;
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMPTZ DEFAULT NOW();

-- 3. Enhance Beds Table with Description and Active Status
ALTER TABLE public.beds ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.beds ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.beds ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMPTZ DEFAULT NOW();

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.wards ENABLE ROW LEVEL SECURITY;

-- 5. Create Permissive Policies for Authenticated & Public Access
DROP POLICY IF EXISTS "Public full access wards" ON public.wards;
CREATE POLICY "Public full access wards" ON public.wards FOR ALL USING (true) WITH CHECK (true);

-- 6. Seed Default Wards
INSERT INTO public.wards (id, name, code, type, description, "isActive")
VALUES
  ('11000000-0000-0000-0000-000000000001', 'General Male Ward', 'GMW-01', 'GENERAL_MALE', 'General inpatient ward for male adult patients', true),
  ('11000000-0000-0000-0000-000000000002', 'General Female Ward', 'GFW-01', 'GENERAL_FEMALE', 'General inpatient ward for female adult patients', true),
  ('11000000-0000-0000-0000-000000000003', 'Intensive Care Unit (ICU)', 'ICU-01', 'ICU', 'Critical care and ventilator support unit', true),
  ('11000000-0000-0000-0000-000000000004', 'Emergency Observation', 'EMG-01', 'EMERGENCY', 'Short-stay acute emergency monitoring ward', true),
  ('11000000-0000-0000-0000-000000000005', 'Private Deluxe Suite', 'PVT-01', 'PRIVATE', 'Single occupancy luxury private room suite', true)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  type = EXCLUDED.type,
  description = EXCLUDED.description;

-- 7. Link Existing Rooms to Appropriate Wards
UPDATE public.rooms SET "wardId" = '11000000-0000-0000-0000-000000000001'
WHERE ("wardId" IS NULL AND (name ILIKE '%male%' OR type ILIKE '%male%'));

UPDATE public.rooms SET "wardId" = '11000000-0000-0000-0000-000000000002'
WHERE ("wardId" IS NULL AND (name ILIKE '%female%' OR type ILIKE '%female%'));

UPDATE public.rooms SET "wardId" = '11000000-0000-0000-0000-000000000003'
WHERE ("wardId" IS NULL AND (name ILIKE '%icu%' OR type ILIKE '%icu%'));

UPDATE public.rooms SET "wardId" = '11000000-0000-0000-0000-000000000005'
WHERE ("wardId" IS NULL AND (name ILIKE '%private%' OR type ILIKE '%private%'));

-- Fallback for any unlinked rooms: link to General Male Ward
UPDATE public.rooms SET "wardId" = '11000000-0000-0000-0000-000000000001'
WHERE "wardId" IS NULL;

-- 8. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_rooms_ward_id ON public.rooms("wardId");
CREATE INDEX IF NOT EXISTS idx_beds_room_id ON public.beds("roomId");
CREATE INDEX IF NOT EXISTS idx_beds_status ON public.beds(status);
