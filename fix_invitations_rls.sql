-- Fix for invitation RLS so users can view the invitation details before joining
-- Run this in your Supabase SQL Editor

-- 1. Drop existing policies on invitations that might conflict (if any)
DROP POLICY IF EXISTS "Anyone can view pending invitations" ON public.invitations;
DROP POLICY IF EXISTS "Users can view their own email invites" ON public.invitations;

-- 2. Add policy to allow anyone to select/view pending invitations
-- (This allows the join page to fetch the space name and role using the inviteId)
CREATE POLICY "Anyone can view pending invitations"
ON public.invitations FOR SELECT
USING (status = 'pending');

-- 3. Also allow a user to update the invitation to 'accepted' when they join
CREATE POLICY "Anyone can accept an invitation"
ON public.invitations FOR UPDATE
USING (status = 'pending')
WITH CHECK (status = 'accepted');
