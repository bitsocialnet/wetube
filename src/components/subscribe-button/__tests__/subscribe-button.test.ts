import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { HOME_CHANNELS } from '../../../data/channels';
import { SubscribeButton } from '../subscribe-button';

const { useSubscribe } = vi.hoisted(() => ({ useSubscribe: vi.fn() }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ useSubscribe }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe('SubscribeButton', () => {
  const { address: name, publicKey: key } = HOME_CHANNELS.find((channel) => channel.publicKey)!;

  it.each([
    [name, key, 'subscribed'],
    [key, name, 'subscribed'],
    ['other.bso', key, 'subscribe'],
  ] as const)('shows the subscription on %s when following %s', (channelAddress, followed, label) => {
    useSubscribe.mockImplementation(({ communityAddress }) => ({ state: 'ready', subscribed: communityAddress === followed }));
    const html = renderToStaticMarkup(createElement(SubscribeButton, { channelAddress: channelAddress!, channelTitle: 'Example' }));
    expect(html).toContain(`>${label}</button>`);
  });
});
