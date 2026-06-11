-- Workspace (Space) System SQL Schema
-- Run this in your Supabase SQL Editor

-- 1. Create tables first
CREATE TABLE IF NOT EXISTS public.spaces (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL UNIQUE,
  icon text,
  owner_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  password text, -- Optional hashed password
  visibility text DEFAULT 'private' CHECK (visibility IN ('private', 'public', 'shareable')),
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.space_members (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  space_id uuid REFERENCES public.spaces(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role text DEFAULT 'viewer' CHECK (role IN ('admin', 'editor', 'viewer')),
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(space_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.invitations (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  email text NOT NULL,
  space_id uuid REFERENCES public.spaces(id) ON DELETE CASCADE NOT NULL,
  pdf_id uuid, -- Optional, if specific to a PDF
  role text DEFAULT 'viewer' CHECK (role IN ('admin', 'editor', 'viewer')),
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  invited_by uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Enable RLS on all tables
ALTER TABLE public.spaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.space_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

-- 3. Policies for public.spaces
CREATE POLICY "Space owners can do everything" 
ON public.spaces FOR ALL 
USING (auth.uid() = owner_id);

CREATE POLICY "Space members can view space" 
ON public.spaces FOR SELECT 
USING (
  auth.uid() IN (
    SELECT user_id FROM public.space_members WHERE space_id = id AND status = 'accepted'
  )
);

CREATE POLICY "Public/shareable spaces are viewable by anyone" 
ON public.spaces FOR SELECT 
USING (visibility IN ('public', 'shareable'));

-- 4. Policies for public.space_members
CREATE POLICY "Members can view their own membership" 
ON public.space_members FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Space admins can manage members" 
ON public.space_members FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.spaces s WHERE s.id = space_id AND s.owner_id = auth.uid()
  ) OR
  EXISTS (
    SELECT 1 FROM public.space_members sm WHERE sm.space_id = space_id AND sm.user_id = auth.uid() AND sm.role = 'admin'
  )
);

CREATE POLICY "Users can accept/reject their own invites" 
ON public.space_members FOR UPDATE 
USING (auth.uid() = user_id);

-- 5. Policies for public.invitations
CREATE POLICY "Admins can view and manage invites" 
ON public.invitations FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.spaces s WHERE s.id = space_id AND s.owner_id = auth.uid()
  ) OR
  EXISTS (
    SELECT 1 FROM public.space_members sm WHERE sm.space_id = space_id AND sm.user_id = auth.uid() AND sm.role = 'admin'
  )
);

-- 6. Alter existing documents table to support spaces
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS space_id uuid REFERENCES public.spaces(id) ON DELETE CASCADE;

-- 7. Update Documents RLS for Space Members
CREATE POLICY "Space members can view documents" 
ON public.documents FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.space_members sm 
    WHERE sm.space_id = public.documents.space_id 
    AND sm.user_id = auth.uid() 
    AND sm.status = 'accepted'
  ) OR 
  auth.uid() = user_id
);

CREATE POLICY "Space editors/admins can insert documents" 
ON public.documents FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.space_members sm 
    WHERE sm.space_id = space_id 
    AND sm.user_id = auth.uid() 
    AND sm.role IN ('admin', 'editor')
    AND sm.status = 'accepted'
  ) OR 
  auth.uid() = user_id
);

CREATE POLICY "Space editors/admins can update documents" 
ON public.documents FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.space_members sm 
    WHERE sm.space_id = space_id 
    AND sm.user_id = auth.uid() 
    AND sm.role IN ('admin', 'editor')
    AND sm.status = 'accepted'
  ) OR 
  auth.uid() = user_id
);

CREATE POLICY "Space admins can delete documents" 
ON public.documents FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM public.space_members sm 
    WHERE sm.space_id = space_id 
    AND sm.user_id = auth.uid() 
    AND sm.role = 'admin'
    AND sm.status = 'accepted'
  ) OR 
  auth.uid() = user_id
);


-- 8. Update document_edits RLS for Space Members
CREATE POLICY "Space members can view document edits" 
ON public.document_edits FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.documents d
    JOIN public.space_members sm ON sm.space_id = d.space_id
    WHERE d.id = document_id 
    AND sm.user_id = auth.uid() 
    AND sm.status = 'accepted'
  ) OR 
  auth.uid() = user_id
);

CREATE POLICY "Space editors/admins can insert document edits" 
ON public.document_edits FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.documents d
    JOIN public.space_members sm ON sm.space_id = d.space_id
    WHERE d.id = document_id 
    AND sm.user_id = auth.uid() 
    AND sm.role IN ('admin', 'editor')
    AND sm.status = 'accepted'
  ) OR 
  auth.uid() = user_id
);

CREATE POLICY "Space editors/admins can update document edits" 
ON public.document_edits FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.documents d
    JOIN public.space_members sm ON sm.space_id = d.space_id
    WHERE d.id = document_id 
    AND sm.user_id = auth.uid() 
    AND sm.role IN ('admin', 'editor')
    AND sm.status = 'accepted'
  ) OR 
  auth.uid() = user_id
);
