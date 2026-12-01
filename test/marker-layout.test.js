import test from 'node:test';
import assert from 'node:assert/strict';
import { placeMarker } from '../src/marker-layout.js';

const label = { width: 106, height: 29 };

test('a marker with clear space stays directly above its destination', () => {
  const viewport = { width: 1440, height: 813 };
  const panels = [{ left: 25, top: 115, right: 305, bottom: 730 }];
  assert.deepEqual(placeMarker({ x: 368, y: 423 }, label, viewport, panels), { x: 315, y: 387 });
});

test('the marker moves just beyond the panel that covers the destination', () => {
  const viewport = { width: 1024, height: 768 };
  const panels = [{ left: 13, top: 115, right: 261, bottom: 690 }];
  assert.deepEqual(placeMarker({ x: 212, y: 361 }, label, viewport, panels), { x: 271, y: 325 });
});

test('camera movement can push an otherwise visible marker into the panel margin', () => {
  const viewport = { width: 1440, height: 813 };
  const panels = [{ left: 25, top: 115, right: 305, bottom: 730 }];
  assert.deepEqual(placeMarker({ x: 346, y: 473 }, label, viewport, panels), { x: 315, y: 437 });
});

test('placement can use space above a panel when another panel blocks the side', () => {
  const viewport = { width: 400, height: 300 };
  const panels = [
    { left: 0, top: 100, right: 210, bottom: 250 },
    { left: 290, top: 100, right: 400, bottom: 250 }
  ];
  assert.deepEqual(placeMarker({ x: 150, y: 180 }, label, viewport, panels), { x: 97, y: 61 });
});
