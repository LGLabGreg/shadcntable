import { AnalyticsExtensions } from 'posthog-js/dist/extension-bundles'
import posthog from 'posthog-js/dist/module.slim'

/** Counts page views and clicks in PostHog, without cookies or browser storage. */
export function startAnalytics(token: string) {
  posthog.init(token, {
    api_host: 'https://eu.i.posthog.com',
    defaults: '2026-08-30',
    // PostHog drops these events unless its project allows cookieless tracking.
    cookieless_mode: 'always',
    person_profiles: 'never',
    // The site has no feature flags. This saves a request on each visit, but also
    // stops PostHog's own settings from loading, so autocapture is turned on here.
    advanced_disable_flags: true,
    autocapture: true,
    __extensionClasses: AnalyticsExtensions,
  })
}
