-- Run on the external site's database after deploying the visit-only code.
-- Keep live-pulse jobs: they now handle account maintenance/reminders only.
DO $$
DECLARE job record;
BEGIN
  FOR job IN SELECT jobid FROM cron.job
    WHERE jobname IN ('warm-feed-hourly', 'apuestavip-warm-feed-hourly')
  LOOP
    PERFORM cron.alter_job(job.jobid, active := false);
  END LOOP;
END $$;