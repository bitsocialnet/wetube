import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { useMyChannels } from '../use-my-channels';

const { useAccountCommunities } = vi.hoisted(() => ({ useAccountCommunities: vi.fn() }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ useAccount: () => ({ author: { address: 'me' } }), useAccountCommunities }));

const List = () =>
  useMyChannels()
    .map(({ address }) => address)
    .join(' ');

describe('useMyChannels', () => {
  it('lists only what the account may publish to, though its node hosts other channels', () => {
    // The library gives every channel of the connected node this role.
    const role = { role: 'owner' };
    const channel = (address: string, roles?: object) => ({ address, role, roles, updatedAt: 1 });
    useAccountCommunities.mockReturnValue({
      accountCommunities: {
        mine: channel('mine', { me: { role: 'owner' } }),
        theirs: channel('theirs', { someone: { role: 'owner' }, me: { role: 'admin' } }),
        nobodys: channel('nobodys'),
        loading: { address: 'loading', role },
      },
    });
    expect(renderToStaticMarkup(createElement(List))).toBe('mine loading');
  });
});
