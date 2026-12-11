/**
 * Grid position for every node of a parent-linked tree: col = depth, row = leaves in order,
 * with each parent centred between its first and last child. Pure; the screen scales it to pixels.
 * @param {Record<string,{id:string,parent:string|null}>} nodes
 * @returns {Record<string,{col:number,row:number}>}
 */
export function layoutTree(nodes) {
  const children = {};
  const roots = [];
  for (const node of Object.values(nodes)) {
    if (node.parent === null) roots.push(node.id);
    else (children[node.parent] ??= []).push(node.id);
  }
  const pos = {};
  let nextLeafRow = 0;
  const place = (id, col) => {
    const kids = children[id] ?? [];
    if (kids.length === 0) {
      pos[id] = { col, row: nextLeafRow++ };
      return;
    }
    for (const kid of kids) place(kid, col + 1);
    pos[id] = { col, row: (pos[kids[0]].row + pos[kids[kids.length - 1]].row) / 2 };
  };
  roots.forEach((root) => place(root, 0));
  return pos;
}
