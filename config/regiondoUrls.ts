import type { AppEnvironment } from './environment';
import { ACTIVE_APP_ENVIRONMENT } from './environment';

/**
 * Regiondo POS WebView URL per environment.
 * Replace `next` / `production` placeholders when those hosts and possid values exist.
 */
const REGIONDO_POS_URI_BY_ENV: Record<AppEnvironment, string> = {
  // Same as current dev test link — safe for WebView login/session checks in mock mode.
  mock:
    'https://www.regiondo-test-de.de/resellers/bookings/dashboardbooking/possid/2b97a74aeb6c9efecdb1977b4036ef02',

  // TODO(next): Staging / pre-prod POS — replace host and possid after your team provides them.
  next:
    'https://YOUR-NEXT-STAGING-HOST.example/resellers/bookings/dashboardbooking/possid/YOUR_NEXT_POSSID',

  // TODO(production): Live POS entry URL for production reader builds.
  production:
    'https://YOUR-PRODUCTION-HOST.example/resellers/bookings/dashboardbooking/possid/YOUR_LIVE_POSSID',
};

export function getRegiondoPosUri(): string {
  return REGIONDO_POS_URI_BY_ENV[ACTIVE_APP_ENVIRONMENT];
}
