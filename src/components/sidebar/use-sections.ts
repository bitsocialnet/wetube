import { useTranslation } from 'react-i18next';
import { Clock, History, House, ThumbsUp, Users, type LucideIcon } from 'lucide-react';
import { SIDEBAR_PATHS, type SidebarPath } from '../../data/navigation';

const ICONS: Record<SidebarPath, LucideIcon> = {
  '/': House,
  '/feed/subscriptions': Users,
  '/feed/history': History,
  '/feed/watch-later': Clock,
  '/feed/liked': ThumbsUp,
};

/** The app's sections with their icons and labels: the full name, and a short one that fits the compact rail. */
export const useSections = () => {
  const { t } = useTranslation();
  const labels: Record<SidebarPath, [label: string, shortLabel: string]> = {
    '/': [t('home'), t('home')],
    '/feed/subscriptions': [t('subscriptions'), t('subscriptions')],
    '/feed/history': [t('history'), t('history')],
    '/feed/watch-later': [t('watch_later'), t('watch_later_short')],
    '/feed/liked': [t('liked_videos'), t('liked_short')],
  };
  return SIDEBAR_PATHS.map((path) => ({ path, Icon: ICONS[path], label: labels[path][0], shortLabel: labels[path][1] }));
};
