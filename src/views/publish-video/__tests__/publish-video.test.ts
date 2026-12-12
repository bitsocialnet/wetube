import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PublishVideo from '../publish-video';

const { useAccount, usePublishVideo, readHostedChannels, getForgeRpcUrl, getLocalVideoPinConfig } = vi.hoisted(() => ({
  useAccount: vi.fn(),
  usePublishVideo: vi.fn(),
  readHostedChannels: vi.fn(),
  getForgeRpcUrl: vi.fn(),
  getLocalVideoPinConfig: vi.fn(),
}));

vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ useAccount }));
vi.mock('../../../hooks/use-publish-video', () => ({ usePublishVideo }));
vi.mock('../../../lib/forge-hosting', () => ({ readHostedChannels }));
vi.mock('../../../lib/forge-config', () => ({ getForgeRpcUrl }));
vi.mock('../../../lib/local-video-pin', () => ({ getLocalVideoPinConfig, pinLocalVideo: vi.fn() }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const renderPage = (path = '/upload') => renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] }, createElement(PublishVideo)));

describe('publishing to a channel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAccount.mockReturnValue({ id: 'account-id', name: 'Creator' });
    getForgeRpcUrl.mockReturnValue('ws://localhost:9876');
    readHostedChannels.mockReturnValue([]);
    getLocalVideoPinConfig.mockReturnValue(undefined);
  });

  it('offers to create a channel when the selected account has none', () => {
    const html = renderPage('/upload?channel=other.bso');
    expect(html).toContain('href="/create-channel"');
    expect(html).not.toContain('<form');
    expect(usePublishVideo).not.toHaveBeenCalled();
  });

  it('keeps URL publishing available and shows the file picker only for a configured local pin target', () => {
    readHostedChannels.mockReturnValue([{ address: 'owned.bso', title: 'Owned channel' }]);
    const withoutPinTarget = renderPage();
    expect(withoutPinTarget).toContain('type="url"');
    expect(withoutPinTarget).not.toContain('type="file"');

    getLocalVideoPinConfig.mockReturnValue({ apiUrl: 'http://127.0.0.1:5001/api/v0', gatewayOrigin: 'https://video.example' });
    const withPinTarget = renderPage();
    expect(withPinTarget).toContain('type="file"');
    expect(withPinTarget).toContain('name="localVideo"');
    expect(withPinTarget).toContain('type="url"');
  });

  it('uses the owned channel from which the creator opened the form', () => {
    readHostedChannels.mockReturnValue([
      { address: 'first.bso', title: 'First' },
      { address: 'second.bso', title: 'Second' },
    ]);
    renderPage('/upload?channel=second.bso');
    expect(usePublishVideo).toHaveBeenCalledWith(expect.objectContaining({ channelAddress: 'second.bso', accountName: 'Creator' }));
  });

  it('never takes the publication destination from an unowned channel URL', () => {
    readHostedChannels.mockReturnValue([{ address: 'owned.bso', title: 'Owned channel' }]);
    const html = renderPage('/upload?channel=other.bso');
    expect(html).toContain('href="/@owned.bso"');
    expect(usePublishVideo).toHaveBeenCalledWith(expect.objectContaining({ channelAddress: 'owned.bso' }));
  });
});
