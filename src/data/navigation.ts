// The sidebar's and the phone bar's sections; components/sidebar gives each its icon and labels. A section
// is listed here once it works, and roadmap.md has the planned ones.
export const SIDEBAR_PATHS = ['/', '/feed/subscriptions', '/feed/history', '/feed/watch-later', '/feed/liked'] as const;
export type SidebarPath = (typeof SIDEBAR_PATHS)[number];

/** The phone's bar has room for four; the menu button opens the rest. */
export const BOTTOM_PATHS: readonly SidebarPath[] = ['/', '/feed/subscriptions', '/feed/history', '/feed/watch-later'];

export const REPOSITORY_URL = 'https://github.com/bitsocialnet/wetube';
