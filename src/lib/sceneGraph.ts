import type { OutlinerEntry, SceneNode } from "../types/scene";

/** Builds an O(1) lookup map from node ID to SceneNode. */
export function buildNodeMap(nodes: readonly SceneNode[]): Map<string, SceneNode> {
  const map = new Map<string, SceneNode>();
  for (const node of nodes) {
    map.set(node.id, node);
  }
  return map;
}

/**
 * Checks whether a node and all of its ancestors are visible.
 * Includes a visited-set guard against malformed parent cycles.
 */
export function isEffectivelyVisible(
  nodeId: string,
  nodeMap: ReadonlyMap<string, SceneNode>
): boolean {
  const visited = new Set<string>();
  let current = nodeMap.get(nodeId);

  while (current) {
    if (!current.visible) return false;
    if (!current.parentId || visited.has(current.id)) break;
    visited.add(current.id);
    current = nodeMap.get(current.parentId);
  }

  return true;
}

/**
 * Checks whether a node or any of its ancestors is locked.
 * Includes a visited-set guard against malformed parent cycles.
 */
export function isEffectivelyLocked(
  nodeId: string,
  nodeMap: ReadonlyMap<string, SceneNode>
): boolean {
  const visited = new Set<string>();
  let current = nodeMap.get(nodeId);

  while (current) {
    if (current.locked) return true;
    if (!current.parentId || visited.has(current.id)) break;
    visited.add(current.id);
    current = nodeMap.get(current.parentId);
  }

  return false;
}

/** Collects `rootId` and all recursive child IDs in the scene graph. */
export function collectDescendantIds(rootId: string, nodes: readonly SceneNode[]): Set<string> {
  const toDelete = new Set<string>([rootId]);
  const queue: string[] = [rootId];

  while (queue.length > 0) {
    const parentId = queue.shift();
    if (!parentId) continue;

    for (const node of nodes) {
      if (node.parentId === parentId && !toDelete.has(node.id)) {
        toDelete.add(node.id);
        queue.push(node.id);
      }
    }
  }

  return toDelete;
}

/**
 * Produces a depth-first ordered list for the Scene Hierarchy outliner.
 * When `query` is non-empty, returns flat matching entries while preserving effective visibility/lock flags.
 */
export function getOrderedOutlinerEntries(
  nodes: readonly SceneNode[],
  query = ""
): OutlinerEntry[] {
  const nodeMap = buildNodeMap(nodes);
  const childrenByParent = new Map<string | null, SceneNode[]>();

  for (const node of nodes) {
    const parentKey = node.parentId && nodeMap.has(node.parentId) ? node.parentId : null;
    const list = childrenByParent.get(parentKey) ?? [];
    list.push(node);
    childrenByParent.set(parentKey, list);
  }

  const ordered: OutlinerEntry[] = [];
  const visited = new Set<string>();

  function visit(parentId: string | null, depth: number) {
    const children = childrenByParent.get(parentId) ?? [];
    for (const node of children) {
      if (visited.has(node.id)) continue;
      visited.add(node.id);

      const childList = childrenByParent.get(node.id) ?? [];
      ordered.push({
        node,
        depth,
        hasChildren: childList.length > 0,
        effectivelyVisible: isEffectivelyVisible(node.id, nodeMap),
        effectivelyLocked: isEffectivelyLocked(node.id, nodeMap)
      });

      visit(node.id, depth + 1);
    }
  }

  visit(null, 0);

  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return ordered;

  return ordered.filter((entry) => entry.node.name.toLowerCase().includes(normalizedQuery));
}
