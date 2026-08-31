-- Las cuentas existentes recuperan su bono disponible: el bloqueo gradual solo
-- aplica a las cuentas nuevas creadas a partir de ahora.
UPDATE public.profiles p
SET bonus = COALESCE(p.bonus,0) + COALESCE(p.bonus_locked,0),
    bonus_locked = 0
WHERE COALESCE(p.bonus_locked,0) > 0
  AND p.created_at < now();