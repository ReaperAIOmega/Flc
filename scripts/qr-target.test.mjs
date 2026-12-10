import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qrTarget } from './qr-target.mjs';

test('print QR requires an explicit HTTPS origin and always retains the permanent entry', () => {
  assert.equal(qrTarget('https://brand.example.com'), 'https://brand.example.com/connect');
  for (const value of [undefined, 'http://brand.example.com', 'https://preview.cto.site', 'https://brand.example.com/path', 'https://brand.example.com?email=private', 'https://owner:secret@brand.example.com', 'https://brand.example.com#section']) {
    assert.throws(() => qrTarget(value));
  }
});
