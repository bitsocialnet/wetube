import { describe, expect, it } from 'vitest';
import { readYouTubeMessage, withYouTubeJsApi, youTubeListeningMessages } from '../youtube-embed';

describe('withYouTubeJsApi', () => {
  it('turns on the JavaScript API for the page origin and keeps the other parameters', () => {
    const url = new URL(withYouTubeJsApi('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1', 'http://localhost:5180'));
    expect(url.searchParams.get('enablejsapi')).toBe('1');
    expect(url.searchParams.get('origin')).toBe('http://localhost:5180');
    expect(url.searchParams.get('mute')).toBe('1');
  });
});

describe('youTubeListeningMessages', () => {
  it('registers the page and asks for errors', () => {
    const [listening, errors] = youTubeListeningMessages('player-1').map((message) => JSON.parse(message));
    expect(listening).toEqual({ event: 'listening', id: 'player-1', channel: 'widget' });
    expect(errors).toMatchObject({ func: 'addEventListener', args: ['onError'] });
  });
});

describe('readYouTubeMessage', () => {
  it('reads the state, the clock and errors', () => {
    expect(readYouTubeMessage(JSON.stringify({ event: 'onError', info: 150 }))).toEqual({ failed: true });
    expect(readYouTubeMessage(JSON.stringify({ event: 'onStateChange', info: 1 }))).toEqual({ state: 'playing' });
    expect(readYouTubeMessage({ event: 'infoDelivery', info: { currentTime: 4.2, duration: 60, playerState: 2 } })).toEqual({
      currentTime: 4.2,
      duration: 60,
      state: 'paused',
    });
    // The length is 0 until the player knows it.
    expect(readYouTubeMessage({ event: 'initialDelivery', info: { currentTime: 0, duration: 0, playerState: -1 } })).toEqual({ currentTime: 0 });
  });

  it('counts any other player event as an answer, and ignores unrelated messages', () => {
    expect(readYouTubeMessage(JSON.stringify({ event: 'onReady' }))).toEqual({});
    expect(readYouTubeMessage('not json')).toBeUndefined();
    expect(readYouTubeMessage({ type: 'challengeAnswer' })).toBeUndefined();
    expect(readYouTubeMessage(null)).toBeUndefined();
  });
});
