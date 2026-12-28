import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Comments } from '../comments';

const { useReplies } = vi.hoisted(() => ({ useReplies: vi.fn() }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ useAccount: () => undefined, useIsAccountComment: () => false, useEditedComment: () => ({}), useReplies }));
vi.mock('../comment-composer', () => ({ CommentComposer: () => null }));
vi.mock('../comment-menu', () => ({ CommentMenu: () => null }));
vi.mock('../../vote-buttons', () => ({ VoteButtons: () => null }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }) }));

const publicKey = '12D3KooWGrpURz4BR1EWChGnwmAavSLkW2ie6YWoj2dZE3XLU7bw';
const render = (author: Record<string, unknown>, post: Record<string, unknown> = {}) => {
  useReplies.mockReturnValue({ replies: [{ cid: 'reply', author }], hasMore: false });
  return renderToStaticMarkup(createElement(Comments, { post: { cid: 'post', ...post } }));
};

describe('Comment authors', () => {
  it('shows the signer when the claimed domain failed resolution, including in the tooltip', () => {
    const html = render({ address: 'claimed.bso', name: 'claimed.bso', displayName: 'claimed.bso', nameResolved: false, publicKey });
    expect(html).toContain(`title="${publicKey}"`);
    expect(html).toContain('12D3KooW…U7bw');
    expect(html).not.toContain('claimed.bso');
  });

  it('falls back to anonymous if a rejected author has no signing key', () => {
    const html = render({ address: 'claimed.bso', nameResolved: false });
    expect(html).toContain('anonymous');
    expect(html).not.toContain('claimed.bso');
  });

  it('keeps the display name and resolved address when the name is accepted', () => {
    const html = render({ displayName: 'Alice', address: 'alice.bso', nameResolved: true, publicKey });
    expect(html).toContain('title="alice.bso"');
    expect(html).toContain('Alice');
  });
});

describe('Closed comments', () => {
  it('offers no reply under a video the channel has locked', () => {
    expect(render({ displayName: 'Alice' })).toContain('>reply<');
    const html = render({ displayName: 'Alice' }, { locked: true });
    expect(html).toContain('comments_closed');
    expect(html).not.toContain('>reply<');
  });
});
