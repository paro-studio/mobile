/**
 * Crash and error reporting with Sentry, for release builds only.
 *
 * What it sends: the error and where in the code it happened, the device model
 * and Android version, and the last few things the app did (screens opened,
 * which tables were requested). What it does not: the user's email, account
 * id or any content, what was searched for, console output, and no screen
 * recording. The privacy policy says the same.
 *
 * The DSN is a public address that only accepts reports, like the Supabase
 * anon key, so it is fine in the code.
 */

import * as Sentry from '@sentry/react-native';

const DSN =
  'https://99863fb0f6ca6b5d3ced15617af8f7b0@o4512176871112704.ingest.us.sentry.io/4512176886448128';

/** Sign in codes and tokens that could appear in an address. */
const SECRET_PARAMS = /((?:code|access_token|refresh_token|provider_token|token)=)[^&#\s]+/gi;

/**
 * Ids in addresses and screen paths. Storage paths start with the account id
 * (prompt-images/<user id>/...), and so does /profile/<user id>.
 */
const IDS = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

const scrub = (text: string) => text.replace(SECRET_PARAMS, '$1[removed]').replace(IDS, '[id]');

export function startSentry() {
  Sentry.init({
    dsn: DSN,
    // Development errors are ours to see in the terminal, not reports.
    enabled: !__DEV__,
    sendDefaultPii: false,
    // Crashes and errors only. No performance tracing, which also keeps within
    // the free plan.
    tracesSampleRate: 0,
    beforeBreadcrumb(breadcrumb) {
      // Console output can hold whole error objects, so none of it is sent.
      if (breadcrumb.category === 'console') return null;
      // Requests are kept as "which table", without the filters after the ?,
      // which hold account ids and whatever was typed into search.
      if (typeof breadcrumb.data?.url === 'string') breadcrumb.data.url = scrub(breadcrumb.data.url).split('?')[0];
      if (typeof breadcrumb.data?.to === 'string') breadcrumb.data.to = scrub(breadcrumb.data.to);
      if (typeof breadcrumb.data?.from === 'string') breadcrumb.data.from = scrub(breadcrumb.data.from);
      if (breadcrumb.message) breadcrumb.message = scrub(breadcrumb.message);
      return breadcrumb;
    },
    beforeSend(event) {
      if (event.request?.url) event.request.url = scrub(event.request.url);
      return event;
    },
  });
}

export { Sentry };
