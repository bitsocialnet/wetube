import { describe, expect, it } from 'vitest';
import { rankRelated } from '../related';

describe('rankRelated', () => {
  it('puts videos about the same thing first and says why', () => {
    const current = { title: 'Installing Debian on a laptop', content: 'We also look at Wayland.\n\nMirrors:\nhttps://a.example/kernel.mp4', communityAddress: 'a' };
    const ranked = rankRelated(current, [
      { cid: '1', title: 'Baking bread', communityAddress: 'b' },
      { cid: '2', title: 'Another day', communityAddress: 'a' },
      { cid: '3', title: 'Wayland explained', communityAddress: 'b' },
      { cid: '4', title: 'Debian on a server', communityAddress: 'b' },
      { cid: '5', title: 'The kernel', communityAddress: 'b' },
    ]);
    expect(ranked.map(({ post, reason }) => [post.cid, reason])).toEqual([
      ['4', { kind: 'topic', words: ['debian'] }],
      ['2', { kind: 'channel' }],
      ['3', { kind: 'topic', words: ['wayland'] }],
      ['1', undefined],
      ['5', undefined],
    ]);
  });
});
