-- Fix to support document-specific sharing in space_members
-- Run this in your Supabase SQL Editor

-- 1. Add pdf_id column to space_members if it doesn't exist
DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'space_members' AND column_name = 'pdf_id') THEN
    ALTER TABLE public.space_members ADD COLUMN pdf_id uuid REFERENCES public.documents(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 2. Update UNIQUE constraint to allow multiple memberships for the same user in the same space, 
-- but for different PDFs (or one global workspace membership)
ALTER TABLE public.space_members DROP CONSTRAINT IF EXISTS space_members_space_id_user_id_key;
-- Note: We only want ONE membership per (space, user, pdf_id). 
-- If pdf_id is NULL, it's a global workspace membership.
CREATE UNIQUE INDEX IF NOT EXISTS space_members_space_user_pdf_idx ON public.space_members (space_id, user_id, (COALESCE(pdf_id, '00000000-0000-0000-0000-000000000000'::uuid)));

-- 3. Update Documents RLS to respect pdf_id restriction
DROP POLICY IF EXISTS "Space members can view documents" ON public.documents;
CREATE POLICY "Space members can view documents" 
ON public.documents FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.space_members sm 
    WHERE sm.space_id = public.documents.space_id 
    AND sm.user_id = auth.uid() 
    AND sm.status = 'accepted'
    AND (sm.pdf_id IS NULL OR sm.pdf_id = public.documents.id)
  ) OR 
  auth.uid() = user_id
);

DROP POLICY IF EXISTS "Space editors/admins can update documents" ON public.documents;
CREATE POLICY "Space editors/admins can update documents" 
ON public.documents FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.space_members sm 
    WHERE sm.space_id = space_id 
    AND sm.user_id = auth.uid() 
    AND sm.role IN ('admin', 'editor')
    AND sm.status = 'accepted'
    AND (sm.pdf_id IS NULL OR sm.pdf_id = public.documents.id)
  ) OR 
  auth.uid() = user_id
);

-- 4. Update invitations table to ensure consistency
-- (It already has pdf_id, but let's make sure it's linked correctly)
ALTER TABLE public.invitations DROP CONSTRAINT IF EXISTS invitations_pdf_id_fkey;
ALTER TABLE public.invitations ADD CONSTRAINT invitations_pdf_id_fkey FOREIGN KEY (pdf_id) REFERENCES public.documents(id) ON DELETE CASCADE;
