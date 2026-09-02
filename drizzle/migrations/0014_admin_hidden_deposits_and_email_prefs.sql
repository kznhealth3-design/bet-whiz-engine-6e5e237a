ALTER TABLE public.deposit_requests ADD COLUMN IF NOT EXISTS admin_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.withdrawal_requests ADD COLUMN IF NOT EXISTS admin_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email_notifications boolean NOT NULL DEFAULT true;