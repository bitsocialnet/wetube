import { afterEach, expect, it, vi } from 'vitest';
import { getForgeRpcUrl } from '../forge-config';

afterEach(() => vi.unstubAllEnvs());

it.each([
  [' wss://host.example/rpc/ ', 'wss://host.example/rpc'],
  ['ws://127.0.0.1:9876/', 'ws://127.0.0.1:9876'],
  ['ws://[::1]:9876', 'ws://[::1]:9876'],
  ['ws://remote.example', undefined],
  ['https://host.example', undefined],
  ['wss://user:secret@host.example', undefined],
  ['wss://host.example?credential=example', undefined],
  ['', undefined],
  ['invalid', undefined],
])('reads the hosting endpoint %s', (value, expected) => {
  vi.stubEnv('VITE_FORGE_RPC_URL', value);
  expect(getForgeRpcUrl()).toBe(expected);
});
