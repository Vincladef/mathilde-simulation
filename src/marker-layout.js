export function placeMarker(anchor, label, viewport, panels) {
  const edge = 8;
  const gap = 10;
  const right = viewport.width - label.width - edge;
  const bottom = viewport.height - label.height - edge;
  if (right < edge || bottom < edge) return null;

  const desiredX = anchor.x - label.width / 2;
  const desiredY = anchor.y - label.height - 7;
  const fits = (x, y) => x >= edge && x <= right && y >= edge && y <= bottom &&
    panels.every(panel => x + label.width <= panel.left - gap || x >= panel.right + gap ||
      y + label.height <= panel.top - gap || y >= panel.bottom + gap);

  if (fits(desiredX, desiredY)) return { x: desiredX, y: desiredY };

  const candidatesX = [Math.min(right, Math.max(edge, desiredX)), edge, right];
  const candidatesY = [Math.min(bottom, Math.max(edge, desiredY)), edge, bottom];
  for (const panel of panels) {
    candidatesX.push(panel.left - gap - label.width, panel.right + gap);
    candidatesY.push(panel.top - gap - label.height, panel.bottom + gap);
  }

  // The closest valid position is the desired position or an edge of a blocked region.
  let closest = null;
  let distance = Infinity;
  for (const x of candidatesX) {
    for (const y of candidatesY) {
      const offset = (x - desiredX) ** 2 + (y - desiredY) ** 2;
      if (offset >= distance || !fits(x, y)) continue;
      closest = { x, y };
      distance = offset;
    }
  }
  return closest;
}
