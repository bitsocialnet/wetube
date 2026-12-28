// The sidebar's and the phone bar's sections; components/sidebar gives each its icon and labels. A section
// is listed here once it works, and roadmap.md has the planned ones.
export const SIDEBAR_PATHS = ['/', '/feed/subscriptions', '/feed/watch-later'] as const;
export type SidebarPath = (typeof SIDEBAR_PATHS)[number];

export const REPOSITORY_URL = 'https://github.com/bitsocialnet/wetube';
