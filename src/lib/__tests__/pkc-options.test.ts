import { expect, it } from 'vitest';
import { getLocalKuboUrl } from '../pkc-options';

it('enables local Kubo only for a loopback app and an explicit loopback API endpoint', () => {
  expect(getLocalKuboUrl('http://127.0.0.1:5202', 'localhost')).toBe('http://127.0.0.1:5202/api/v0');
  expect(getLocalKuboUrl('http://[::1]:5001/api/v0/', '[::1]')).toBe('http://[::1]:5001/api/v0');
  expect(getLocalKuboUrl('http://127.0.0.1:5202', 'wetube.example')).toBeUndefined();
  for (const invalid of [undefined, 'http://remote.example:5001', 'http://user@localhost', 'http://localhost/api/secrets', 'ws://localhost']) {
    expect(getLocalKuboUrl(invalid, 'localhost')).toBeUndefined();
  }
});
