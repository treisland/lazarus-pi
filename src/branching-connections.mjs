export const connectionSides = ['from', 'to'];
export const branchLayouts = ['trunk', 'tree'];
export const branchRouteKeys = ['branchPoint', 'branchFromSplit', 'branchToSplit'];
export const branchLayoutKeys = ['branchLayout', ...branchRouteKeys];
export const branchAnchor = (connection, end) => connection.branchLayout === 'tree'
  ? (end === 'from' ? 'bottom' : 'top') : connection[end + 'Anchor'];
export const branchLayoutData = (connection, offset = {x: 0, y: 0}) => ({
  ...(connection.branchLayout ? {branchLayout: connection.branchLayout} : {}),
  ...Object.fromEntries(branchRouteKeys.filter(key => connection[key]).map(key => [
    key, {x: connection[key].x - offset.x, y: connection[key].y - offset.y}
  ]))
});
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
    for (const key of branchLayoutKeys) delete connection[key];
  }
}

export function branchLabelPoint(connection, center) {
  const size = connection.labelSize || 12;
  if (connection.branchLayout === 'tree') return {x: center.x + (connection.label || '').length * size * .29 + 16, y: center.y};
  return {x: center.x, y: center.y - Math.max(22, size + 8)};
}

export function branchGeometry(connection, position, obstacles = []) {
  const vertical = connection.branchLayout === 'tree';
  const orient = ({x, y}) => vertical ? {x: y, y: x} : {x, y};
  const sides = Object.fromEntries(connectionSides.map(end => [
    end, sideIds(connection, end).map((id, index) => ({id, ...orient(position(end, id, index))}))
  ]));
  const average = points => points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const direction = average(sides.from) <= average(sides.to) ? 1 : -1;
  const first = Math.max(...sides.from.map(point => point.x * direction));
  const last = Math.min(...sides.to.map(point => point.x * direction));
  const points = [...sides.from, ...sides.to];
  const span = Math.max(12, (last - first) / 4);
  const automatic = {
    x: (first + last) * direction / 2,
    y: (Math.min(...points.map(point => point.y)) + Math.max(...points.map(point => point.y))) / 2
  };
  const trace = (vertices, center) => {
    const from = vertices.from, to = vertices.to;
    const left = (from.x+center.x)/2, right = (to.x+center.x)/2;
    return [from, {x:left,y:from.y}, {x:left,y:center.y}, center, {x:right,y:center.y}, {x:right,y:to.y}, to];
  };
  const route = center => ({
    from: connection.branchFromSplit ? orient(connection.branchFromSplit) : {x: center.x - span * direction, y: center.y},
    to: connection.branchToSplit ? orient(connection.branchToSplit) : {x: center.x + span * direction, y: center.y}
  });
  const segments = (splits, center) => [
    trace(splits, center),
    ...connectionSides.flatMap(end => {
      const split = splits[end];
      const ys = [split.y, ...sides[end].map(point => point.y)];
      return [[{x: split.x, y: Math.min(...ys)}, {x: split.x, y: Math.max(...ys)}],
        ...sides[end].map(point => [{x: split.x, y: point.y}, point])];
    })
  ];
  const boxes = obstacles.map(box => {
    const start = orient(box), size = orient({x: box.width, y: box.height});
    return {left: start.x - 8, right: start.x + size.x + 8, top: start.y - 8, bottom: start.y + size.y + 8};
  });
  const intersects = (a, b, box) => a.x === b.x
    ? a.x > box.left && a.x < box.right && Math.max(a.y,b.y) > box.top && Math.min(a.y,b.y) < box.bottom
    : a.y > box.top && a.y < box.bottom && Math.max(a.x,b.x) > box.left && Math.min(a.x,b.x) < box.right;
  const score = (center, splits, nearby) => segments(splits, center).reduce((total, segment) =>
    total + segment.slice(1).reduce((cost, end, index) => {
      const start = segment[index];
      if (start.x === end.x && start.y === end.y) return cost;
      return cost + Math.abs(start.x-end.x) + Math.abs(start.y-end.y) +
        10000 * nearby.filter(box => intersects(start,end,box)).length;
    }, 0), 0);
  let center = connection.branchPoint ? orient(connection.branchPoint) : automatic;
  if (boxes.length && !branchRouteKeys.some(key => connection[key])) {
    const left = Math.min(...points.map(point=>point.x), center.x-span);
    const right = Math.max(...points.map(point=>point.x), center.x+span);
    const nearby = boxes.filter(box => box.right > left && box.left < right);
    const alternatives = nearby.flatMap(box => [box.top, box.bottom])
      .sort((a,b) => Math.abs(a-center.y) - Math.abs(b-center.y)).slice(0, 24);
    let best = score(center, route(center), nearby);
    for (const y of alternatives) {
      const candidate = {...automatic, y};
      const cost = score(candidate, route(candidate), nearby) + Math.abs(y - automatic.y) * .1;
      if (cost < best) { center = candidate; best = cost; }
    }
  }
  const splits = route(center);
  const pathTo = vertices => vertices.map((point, index) => {
    const {x,y} = orient(point);
    return (index ? 'L ' : 'M ') + x + ' ' + y;
  }).join(' ');
  const path = segments(splits, center).map(pathTo).join(' ');
  for (const end of connectionSides) {
    const split = splits[end];
    sides[end] = sides[end].map(point => ({
      id: point.id, ...orient(point), path: pathTo([{x: split.x, y: point.y}, point]),
      pathFromSplit: pathTo([split, {x: split.x, y: point.y}, point]),
      angle: (split.x <= point.x ? 0 : Math.PI) + (vertical ? Math.PI / 2 : 0) * (split.x <= point.x ? 1 : -1)
    }));
  }
  return {center: orient(center), splits: {from: orient(splits.from), to: orient(splits.to)}, sides, path, trunkPath:pathTo(trace(splits,center))};
}
