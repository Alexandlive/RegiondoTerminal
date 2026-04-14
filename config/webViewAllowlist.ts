/**
 * Restricts which URLs the WebView may load (main frame + navigations).
 * Extend TRUSTED_EXTRA_HOSTS if Regiondo adds OAuth/3DS hosts not covered here.
 */

import { REGIONDO_POS_URLS_BY_ENV } from './regiondoUrls';

/** Payment / SSO hosts commonly used alongside Regiondo checkout (3DS, Google, Apple). */
const TRUSTED_EXTRA_HOSTS: readonly string[] = [
  'hooks.stripe.com',
  'js.stripe.com',
  'm.stripe.com',
  'checkout.stripe.com',
  'accounts.google.com',
  'www.googleapis.com',
  'appleid.apple.com',
  'pay.google.com',
];

function collectHostsFromConfiguredUrls(): Set<string> {
  const hosts = new Set<string>();
  const urls = Object.values(REGIONDO_POS_URLS_BY_ENV) as string[];
  for (const u of urls) {
    try {
      const parsed = new URL(u);
      hosts.add(parsed.hostname.toLowerCase());
    } catch {
      // Skip invalid placeholder URLs until filled in.
    }
  }
  return hosts;
}

const CONFIGURED_POS_HOSTS = collectHostsFromConfiguredUrls();

/**
 * Regiondo production / test host patterns (subdomains allowed).
 * Includes `.regiondo.net` / `.regiondo.com` (e.g. login) for SSO / account login.
 */
function isRegiondoFamilyHost(host: string): boolean {
  const h = host.toLowerCase();
  return (
    h === 'regiondo.de' ||
    h.endsWith('.regiondo.de') ||
    h === 'regiondo.net' ||
    h.endsWith('.regiondo.net') ||
    h === 'regiondo.com' ||
    h.endsWith('.regiondo.com') ||
    h.endsWith('regiondo-test-de.de')
  );
}

/**
 * Returns true if the WebView should load this URL.
 */
export function isUrlAllowedForWebView(url: string): boolean {
  if (url === 'about:blank') {
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== 'http:' && protocol !== 'https:') {
    return false;
  }

  if (
    protocol === 'http:' &&
    typeof __DEV__ !== 'undefined' &&
    __DEV__ === false
  ) {
    return false;
  }

  const host = parsed.hostname.toLowerCase();

  if (TRUSTED_EXTRA_HOSTS.includes(host)) {
    return true;
  }

  if (CONFIGURED_POS_HOSTS.has(host)) {
    return true;
  }

  if (isRegiondoFamilyHost(host)) {
    return true;
  }

  return false;
}
