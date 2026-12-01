-- Add system_prompt column to platform_checklist_presets
ALTER TABLE public.platform_checklist_presets 
ADD COLUMN IF NOT EXISTS system_prompt text;