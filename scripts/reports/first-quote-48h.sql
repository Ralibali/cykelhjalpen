-- Read-only report for an operator with access to requests and offers.
-- Use elapsed hours so changes to the Swedish daylight-saving offset do not affect the deadline.
WITH cohort AS (
  SELECT id, city, coalesce(approved_at, created_at) AS opened_at
  FROM public.bike_repair_requests
  WHERE admin_status = 'approved'
    AND coalesce(approved_at, created_at) >= now() - interval '720 hours'
    AND coalesce(approved_at, created_at) <= now() - interval '48 hours'
), outcomes AS (
  SELECT cohort.city,
    EXISTS (
      SELECT 1 FROM public.workshop_responses AS response
      WHERE response.request_id = cohort.id
        AND response.status IN ('sent', 'won', 'lost')
        AND response.created_at BETWEEN cohort.opened_at AND cohort.opened_at + interval '48 hours'
    ) AS answered
  FROM cohort
)
SELECT city,
  count(*) AS eligible_requests,
  count(*) FILTER (WHERE answered) AS answered_within_48h,
  round(100.0 * count(*) FILTER (WHERE answered) / count(*), 1) AS answered_percent
FROM outcomes
GROUP BY city
ORDER BY city;
