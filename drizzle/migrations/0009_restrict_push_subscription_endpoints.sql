ALTER TABLE public.push_subscriptions
  ADD CONSTRAINT push_subscriptions_endpoint_allowed CHECK (
    char_length(endpoint) <= 2048
    AND (
      (endpoint ~ '^fcm:[A-Za-z0-9_:-]+$' AND char_length(endpoint) BETWEEN 24 AND 4100)
      OR endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com|([a-z0-9-]+\.)+push\.apple\.com)/[^[:space:]]*$'
    )
  );