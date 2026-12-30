import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { NotificationsMenu } from '../notifications-menu';

const { useNotifications } = vi.hoisted(() => ({ useNotifications: vi.fn() }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ useAccountComments: () => ({ accountComments: [{}] }), useNotifications }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, values?: { number?: string }) => (values?.number ? key + ' ' + values.number : key), i18n: { language: 'en' } }),
}));
vi.mock('../../../data/blocklist', () => ({
  BLOCKED_CHANNELS: [{ id: '12D3KooWBad', reason: 'illegal', added: '2026-12-30' }],
  BLOCKED_POSTS: [{ id: 'QmBad', reason: 'privacy', added: '2026-12-30' }],
}));

describe('NotificationsMenu', () => {
  it('does not count replies under what this app blocks', () => {
    useNotifications.mockReturnValue({
      notifications: [
        { cid: 'a', postCid: 'QmGood', communityAddress: 'good.bso' },
        { cid: 'b', postCid: 'QmBad', communityAddress: 'good.bso' },
        { cid: 'c', postCid: 'QmGood', communityAddress: 'bad.bso', communityPublicKey: '12D3KooWBad' },
      ],
    });
    expect(renderToStaticMarkup(createElement(NotificationsMenu))).toContain('notifications_unread 1');
  });
});
