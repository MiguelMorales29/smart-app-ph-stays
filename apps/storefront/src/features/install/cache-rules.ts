// What the service worker keeps for offline (PA-06). Shared by sw.ts and the page.

// Never cached: booking, account, find, join, inquiries, the editor preview, token links, the API and
// the worker itself (anything private or with a price that must be fresh).
const PRIVATE_PATH =
  /^\/(?:api|serwist|editor|_next\/data)(?:\/|$)|^\/[^/]+\/(?:book|account|find|join|inquire|preview|t)(?:\/|$)/;
// Kept for offline: the property page, unit pages, install and privacy.
const PROPERTY_PAGE = /^\/[a-z0-9-]+(?:\/(?:units\/[a-z0-9-]+|install|privacy))?\/?$/;

/** A page or file that must always come from the network (anything with a token in the link too). */
export function isPrivateUrl(url: URL): boolean {
  return PRIVATE_PATH.test(url.pathname) || url.searchParams.has('token');
}

/** A property page that opens from the saved copy when there is no signal. */
export function keepsOffline(pathname: string): boolean {
  return PROPERTY_PAGE.test(pathname) && !PRIVATE_PATH.test(pathname) && pathname !== '/kit';
}
