import type { DiagramEdge, DiagramNode } from "@/types/curriculum";

// Schedule independent branches together. For a cycle, start at the first
// authored edge and consume each edge once, including the return path.
export function planFlow(edges: DiagramEdge[]) {
  let pending = edges.filter(e => e.active);
  const starts = new Map<string, number>();
  const waves: { start: number; edges: DiagramEdge[] }[] = [];
  let end = 0;
  while (pending.length) {
    const targets = new Set(pending.map(e => e.to));
    let ready = pending.filter(e => !targets.has(e.from));
    if (!ready.length) ready = pending.filter(e => e.from === pending[0].from);
    waves.push({ start: end, edges: ready });
    for (const edge of ready) starts.set(edge.id, end);
    end += Math.max(...ready.map(e => travel(e) + 115 * Math.max(0, (e.packets ?? 3) - 1))) + 100;
    pending = pending.filter(e => !starts.has(e.id));
  }
  return { starts, waves, duration: Math.max(2400, end + 900) };
}

export function travel(edge: DiagramEdge) {
  return edge.variant === "fast" ? 640 : edge.variant === "bottleneck" ? 1450 : 920;
}

// A local outage disables incident links. Do not invent failover paths.
export function outage(nodes: DiagramNode[], edges: DiagramEdge[], id?: string) {
  if (!id) return { nodes, edges, affected: 0 };
  let affected = 0;
  const links = edges.map(e => {
    if (!e.active || (e.from !== id && e.to !== id)) return e;
    affected++;
    return e.to === id
      ? { ...e, variant: "error" as const, label: "Offline" }
      : { ...e, active: false };
  });
  return {
    nodes: nodes.map(n => n.id === id ? { ...n, status: "error" as const, badge: "OFFLINE" } : n),
    edges: links, affected,
  };
}
