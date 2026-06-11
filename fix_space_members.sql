-- DEFINITIVE FIX for infinite recursion in space_members
-- This uses a SECURITY DEFINER function to bypass RLS during the check

-- 1. Create a helper function that runs with elevated privileges
CREATE OR REPLACE FUNCTION public.is_space_admin(check_space_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.spaces WHERE id = check_space_id AND owner_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.space_members 
    WHERE space_id = check_space_id 
    AND user_id = auth.uid() 
    AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_space_member(check_space_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.space_members 
    WHERE space_id = check_space_id 
    AND user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.spaces WHERE id = check_space_id AND owner_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;


-- 2. Clear old policies
DROP POLICY IF EXISTS "Owners have full access" ON public.space_members;
DROP POLICY IF EXISTS "Users can view own membership" ON public.space_members;
DROP POLICY IF EXISTS "Users can update own status" ON public.space_members;
DROP POLICY IF EXISTS "Space members can view other members" ON public.space_members;
DROP POLICY IF EXISTS "Admins can manage" ON public.space_members;
DROP POLICY IF EXISTS "View memberships" ON public.space_members;
DROP POLICY IF EXISTS "Manage memberships" ON public.space_members;

-- 3. Apply non-recursive policies using the new functions
CREATE POLICY "Select members"
ON public.space_members FOR SELECT
USING ( public.is_space_member(space_id) );

CREATE POLICY "Manage members"
ON public.space_members FOR ALL
USING ( public.is_space_admin(space_id) )
WITH CHECK ( public.is_space_admin(space_id) );

-- Also allow individual users to update their own status (e.g. accepting invites)
CREATE POLICY "Self update"
ON public.space_members FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
