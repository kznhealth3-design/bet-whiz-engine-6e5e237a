select cron.schedule('warm-feed-hourly', '0 * * * *', $$
  select net.http_get(
    url := 'https://www.apuestavip.site/api/public/warm-feed',
    headers := '{"Content-Type": "application/json", "apikey": "sb_publishable_p4HRaVtK39mu3j4yYSw7LQ_Z4U0ixwz"}'::jsonb
  ) as request_id;
$$);

select cron.schedule('live-pulse-10min', '*/10 * * * *', $$
  select net.http_post(
    url:='https://www.apuestavip.site/api/public/live-pulse',
    headers:='{"Content-Type": "application/json", "apikey": "sb_publishable_p4HRaVtK39mu3j4yYSw7LQ_Z4U0ixwz"}'::jsonb,
    body:='{}'::jsonb
  ) as request_id;
$$);
