import test from 'node:test';
import assert from 'node:assert/strict';
import { groundAt, project } from '../src/isometric-art.js';

test('click coordinates in the isometric view map back to their ground tiles', () => {
  for (const [x, z] of [[0, 0],[-18,10.5],[30,-30],[3.25,8.5]]) {
    assert.deepEqual(groundAt(...project(x,z)), { x, z });
  }
});
