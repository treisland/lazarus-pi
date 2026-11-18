export const connectionSides = ['from', 'to'];
export const branchLimit = 50;
export const isBranched = connection => connection.branches !== undefined;
export const sideIds = (connection, end) => [connection[end], ...(connection.branches?.[end] || [])];
export const hasEndpoint = (connection, id) => connection.from === id || connection.to === id ||
  Boolean(connection.branches?.from.includes(id) || connection.branches?.to.includes(id));
export const connectionIds = connection => connectionSides.flatMap(end => sideIds(connection, end));

export function setBranchSide(connection, end, ids) {
  connection.branches ??= {from: [], to: []};
  if (connection[end] !== ids[0]) {
    connection[end] = ids[0];
    delete connection[end + 'Detail'];
    delete connection[end + 'Point'];
  }
  connection.branches[end] = ids.slice(1);
  if (!connection.branches.from.length && !connection.branches.to.length) {
    delete connection.branches;
    delete connection.branchPoint;
  }
}

export function branchGeometry(connection, position, manualPoint = connection.branchPoint) {
  const sides = Object.fromEntries(connectionSides.map(end => [
    end, sideIds(connection, end).map((id, index) => ({id, ...position(end, id, index)}))
  ]));
  const averageX = points => points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const direction = averageX(sides.from) <= averageX(sides.to) ? 1 : -1;
  const x1 = Math.max(...sides.from.map(point => point.x * direction));
  const x2 = Math.min(...sides.to.map(point => point.x * direction));
  const points = [...sides.from, ...sides.to];
  const center = manualPoint || {
    x: (x1 + x2) * direction / 2,
    y: (Math.min(...points.map(point => point.y)) + Math.max(...points.map(point => point.y))) / 2
  };
  const span = Math.max(12, (x2 - x1) / 4);
  const pathTo = points => points.map((point, index) =>
    (index ? 'L ' : 'M ') + point.x + ' ' + point.y).join(' ');
  const rails = {};
  for (const end of connectionSides) {
    const x = center.x + (end === 'from' ? -span : span) * direction;
    const ys = [center.y, ...sides[end].map(point => point.y)];
    rails[end] = pathTo([{x, y: Math.min(...ys)}, {x, y: Math.max(...ys)}]);
    for (const point of sides[end]) {
      point.path = pathTo([{x, y: point.y}, point]);
      point.angle = x <= point.x ? 0 : Math.PI;
    }
  }
  return {
    center, sides,
    path: [rails.from, pathTo([{x: center.x - span, y: center.y}, {x: center.x + span, y: center.y}]),
      rails.to, ...points.map(point => point.path)].join(' ')
  };
}
