import { AnalyticsExtensions } from 'posthog-js/dist/extension-bundles'
import { posthog } from 'posthog-js/dist/module.slim'

/** Counts page views in PostHog, without cookies or browser storage. */
export function startAnalytics(token: string) {
  posthog.init(token, {
    api_host: 'https://eu.i.posthog.com',
    defaults: '2026-08-30',
    // PostHog drops these events unless its project allows cookieless tracking.
    cookieless_mode: 'always',
    person_profiles: 'never',
    // The site has no feature flags, so this saves a request on each visit. It also
    // means that the toggles in PostHog, such as autocapture, do nothing here.
    advanced_disable_flags: true,
    autocapture: false,
    // Without this, the small build of PostHog misses the pages opened from a link.
    __extensionClasses: { historyAutocapture: AnalyticsExtensions.historyAutocapture },
  })
}
