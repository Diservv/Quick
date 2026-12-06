import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPassword, verifyPassword } from '../src/auth/passwords.js';

test('password hashes are salted and verify only the matching password', async () => {
  const password = 'correct horse battery staple';
  const hash = await hashPassword(password);

  assert.match(hash, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]+$/);
  assert.notEqual(hash, password);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword('incorrect password', hash), false);
  assert.equal(await verifyPassword(password, 'invalid-hash'), false);
});
