ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS processing_fee_cleared boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fee_reminder_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_login_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS deactivated_at timestamptz;

CREATE OR REPLACE FUNCTION public.protect_profile_admin_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    NEW.processing_fee_cleared := OLD.processing_fee_cleared;
    NEW.fee_reminder_sent_at := OLD.fee_reminder_sent_at;
    NEW.deactivated_at := OLD.deactivated_at;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS protect_profile_admin_fields ON public.profiles;
CREATE TRIGGER protect_profile_admin_fields BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_admin_fields();