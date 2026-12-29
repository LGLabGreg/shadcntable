// Only production has the token, so other builds never download PostHog.
const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN

if (token) {
  import('@/lib/analytics')
    .then(({ startAnalytics }) => startAnalytics(token))
    // An ad blocker can stop the download. The site works without it.
    .catch(() => {})
}
