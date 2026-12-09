import { requestJson } from "./apiClient";
import type { AiStatusDto, ScenePlanResponseDto } from "../types/ai";
import type { SceneNode } from "../types/scene";

export async function getAiStatus(): Promise<AiStatusDto> {
  return requestJson<AiStatusDto>("/api/ai/status");
}

export async function generateScenePlan(input: {
  prompt: string;
  sceneId: string;
  sceneName: string;
  selectedId: string | null;
  nodes: readonly SceneNode[];
}): Promise<ScenePlanResponseDto> {
  const data = await requestJson<{ result: ScenePlanResponseDto }>("/api/ai/plan", {
    method: "POST",
    body: JSON.stringify({
      prompt: input.prompt,
      sceneContext: {
        sceneId: input.sceneId,
        sceneName: input.sceneName,
        selectedId: input.selectedId,
        nodes: input.nodes.map((node) => ({
          id: node.id,
          name: node.name,
          kind: node.kind,
          parentId: node.parentId,
          visible: node.visible,
          locked: node.locked,
          position: node.position,
          rotation: node.rotation,
          scale: node.scale,
          ...(node.kind === "mesh" ? { primitive: node.primitive } : {}),
          ...(node.kind === "asset" ? { assetId: node.assetId } : {})
        }))
      }
    })
  });
  return data.result;
}
