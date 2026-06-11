-- Fix Infinite Recursion in RLS

-- 1. Drop existing problematic policies
DROP POLICY IF EXISTS "Space admins can manage members" ON public.space_members;
DROP POLICY IF EXISTS "Members can view their own membership" ON public.space_members;
DROP POLICY IF EXISTS "Space members can view space" ON public.spaces;

-- 2. Create a SECURITY DEFINER function to check membership without triggering RLS
CREATE OR REPLACE FUNCTION public.get_user_spaces()
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT space_id FROM space_members WHERE user_id = auth.uid() AND status = 'accepted';
$$;

CREATE OR REPLACE FUNCTION public.is_space_admin(check_space_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM space_members 
    WHERE space_id = check_space_id 
    AND user_id = auth.uid() 
    AND role = 'admin'
    AND status = 'accepted'
  );
$$;

-- 3. Recreate policies using the secure functions
CREATE POLICY "Space members can view space" 
ON public.spaces FOR SELECT 
USING (
  id IN (SELECT public.get_user_spaces())
);

CREATE POLICY "Anyone can view members of their spaces" 
ON public.space_members FOR SELECT 
USING (
  space_id IN (SELECT public.get_user_spaces())
);

CREATE POLICY "Space admins can insert members" 
ON public.space_members FOR INSERT 
WITH CHECK (
  public.is_space_admin(space_id)
);

CREATE POLICY "Space admins can update members" 
ON public.space_members FOR UPDATE 
USING (
  public.is_space_admin(space_id)
);

CREATE POLICY "Space admins can delete members" 
ON public.space_members FOR DELETE 
USING (
  public.is_space_admin(space_id)
);

-- Note: The rule that owners can do everything on `spaces` is already fine.
-- Note: The rule that users can update their own invites (status pending -> accepted)
CREATE POLICY "Users can accept own invites" 
ON public.space_members FOR UPDATE 
USING (auth.uid() = user_id);
