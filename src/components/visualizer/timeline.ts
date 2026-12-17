import type { DiagramEdge, DiagramNode } from "@/types/curriculum";

export const DROP_MS = 280;
export const EDGE_DRAW_MS = 240;
export const SIBLING_STAGGER_MS = 100;
export const PILL_POP_MS = 200;
export const MAX_CASCADE_MS = 1800;

export function computeRevealTimeline(nodes: DiagramNode[], edges: DiagramEdge[]) {
  const nodeRevealMs = new Map<string, number>();
  const edgeRevealMs = new Map<string, number>();
  const pillRevealMs = new Map<string, number>();

  if (nodes.length === 0) {
    return { nodeRevealMs, edgeRevealMs, pillRevealMs };
  }

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  const outEdges = new Map<string, DiagramEdge[]>(nodes.map((n) => [n.id, []]));

  for (const e of edges) {
    if (!nodeById.has(e.from) || !nodeById.has(e.to)) continue;
    inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
    outEdges.get(e.from)!.push(e);
  }

  for (const list of outEdges.values()) {
    list.sort((a, b) => {
      const na = nodeById.get(a.to)!;
      const nb = nodeById.get(b.to)!;
      return na.y !== nb.y ? na.y - nb.y : na.x - nb.x;
    });
  }

  let roots = nodes
    .filter((n) => (inDegree.get(n.id) ?? 0) === 0)
    .sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));

  if (roots.length === 0) {
    const sorted = [...nodes].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
    roots = [sorted[0]];
  }

  const queue: string[] = [];
  roots.forEach((r, idx) => {
    nodeRevealMs.set(r.id, idx * SIBLING_STAGGER_MS);
    queue.push(r.id);
  });

  const visited = new Set<string>();
  while (queue.length > 0) {
    queue.sort((a, b) => (nodeRevealMs.get(a) ?? 0) - (nodeRevealMs.get(b) ?? 0));
    const u = queue.shift()!;
    if (visited.has(u)) continue;
    visited.add(u);

    const tU = nodeRevealMs.get(u) ?? 0;
    const outgoing = outEdges.get(u) ?? [];

    outgoing.forEach((edge, idx) => {
      const tEdge = tU + DROP_MS * 0.78 + idx * SIBLING_STAGGER_MS;
      const prevEdgeT = edgeRevealMs.get(edge.id);
      if (prevEdgeT === undefined || tEdge < prevEdgeT) {
        edgeRevealMs.set(edge.id, tEdge);
      }

      const tTarget = tEdge + EDGE_DRAW_MS * 0.85;
      const prevTargetT = nodeRevealMs.get(edge.to);
      if (prevTargetT === undefined || tTarget < prevTargetT) {
        nodeRevealMs.set(edge.to, tTarget);
        if (!visited.has(edge.to)) {
          queue.push(edge.to);
        }
      }
    });
  }

  const maxReached = Math.max(0, ...Array.from(nodeRevealMs.values()));
  const unreached = nodes
    .filter((n) => !nodeRevealMs.has(n.id))
    .sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  unreached.forEach((n, idx) => {
    nodeRevealMs.set(n.id, maxReached + (idx + 1) * SIBLING_STAGGER_MS);
  });

  for (const e of edges) {
    if (!edgeRevealMs.has(e.id)) {
      const tFrom = nodeRevealMs.get(e.from) ?? 0;
      edgeRevealMs.set(e.id, tFrom + DROP_MS * 0.78);
    }
  }

  let rawEnd = 0;
  for (const t of nodeRevealMs.values()) {
    rawEnd = Math.max(rawEnd, t + DROP_MS + 100);
  }
  for (const t of edgeRevealMs.values()) {
    rawEnd = Math.max(rawEnd, t + EDGE_DRAW_MS);
  }
  const scale = rawEnd > MAX_CASCADE_MS ? MAX_CASCADE_MS / rawEnd : 1;

  if (scale < 1) {
    for (const [id, t] of nodeRevealMs.entries()) {
      nodeRevealMs.set(id, t * scale);
    }
    for (const [id, t] of edgeRevealMs.entries()) {
      edgeRevealMs.set(id, t * scale);
    }
  }

  for (const [id, t] of nodeRevealMs.entries()) {
    pillRevealMs.set(id, t + DROP_MS * scale + 100 * scale);
  }

  return { nodeRevealMs, edgeRevealMs, pillRevealMs };
}
