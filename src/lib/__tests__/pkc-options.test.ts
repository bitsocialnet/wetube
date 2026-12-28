import { describe, expect, it } from 'vitest';
import { parseNodeUrl } from '../pkc-options';

describe('parseNodeUrl', () => {
  it.each([
    ['ws://localhost:9138', 'ws://localhost:9138/'],
    [' ws://192.168.1.20:9138/key ', 'ws://192.168.1.20:9138/key'],
    ['wss://node.example/key', 'wss://node.example/key'],
    // Anyone on the way could read and change what an unencrypted node sends.
    ['ws://node.example:9138', undefined],
    ['https://node.example', undefined],
    ['wss://user:pass@node.example', undefined],
    ['localhost:9138', undefined],
  ])('reads %s', (value, expected) => {
    expect(parseNodeUrl(value)).toBe(expected);
  });
});
