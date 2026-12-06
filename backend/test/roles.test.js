import assert from 'node:assert/strict';
import test from 'node:test';
import { canSalesAccessModule, roles } from '../src/auth/roles.js';

test('only the three configured CRM roles are accepted', () => {
  assert.deepEqual(roles, ['ADMIN', 'MANAGER', 'SALES']);
});

test('sales can access CRM messaging routes but not administrative modules', () => {
  assert.equal(canSalesAccessModule('GET', '/conversations'), true);
  assert.equal(canSalesAccessModule('POST', '/messages'), true);
  assert.equal(canSalesAccessModule('POST', '/broadcasts/campaign-1/run'), true);
  assert.equal(canSalesAccessModule('GET', '/search'), false);
  assert.equal(canSalesAccessModule('PUT', '/auto-replies'), false);
  assert.equal(canSalesAccessModule('GET', '/agents'), false);
  assert.equal(canSalesAccessModule('GET', '/env'), false);
  assert.equal(canSalesAccessModule('GET', '/settings'), false);
  assert.equal(canSalesAccessModule('GET', '/broadcasts/campaign-1/extra'), false);
});
