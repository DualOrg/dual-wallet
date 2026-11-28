import type { ObjectDetail } from "@/app/_domain/inventory";

export interface ExternalFaceObject {
  id: string;
  template_id: string;
  version: number;
  metadata: {
    name: string;
    description?: string;
    category?: string;
    edition?: number;
    image?: { url: string };
  };
  when_created: string;
  when_modified: string;
}

export interface ExternalFaceDetailObject extends ExternalFaceObject {
  owner: string;
  custom: object;
  content_hash: string;
  state_hash: string;
}

export interface AuthenticatedExternalFaceContext {
  object: ExternalFaceObject | ExternalFaceDetailObject;
  actions: string[];
  config: object | null;
  variant: "card" | "detail";
  revision: {
    contentHash: string;
    stateHash: string;
  };
}

function toExternalFaceObject(item: ObjectDetail): ExternalFaceObject {
  return {
    id: item.id,
    template_id: item.templateId,
    version: item.version,
    metadata: {
      name: item.name,
      description: item.description,
      category: item.category,
      edition: item.edition,
      image: item.imageUrl ? { url: item.imageUrl } : undefined,
    },
    when_created: item.createdAt.toISOString(),
    when_modified: item.modifiedAt.toISOString(),
  };
}

// The bridge payload keeps its content_hash/state_hash names. A protocol
// version 4 object fills them with its content commitment and its leaf, which
// covers owner, nonce, flags and content, so a face still sees each change.
function revision(item: ObjectDetail) {
  return {
    contentHash: item.contentCommitment ?? item.contentHash ?? "",
    stateHash: item.leaf ?? item.stateHash ?? "",
  };
}

export function toInventoryCardExternalFaceContext(
  item: ObjectDetail,
): AuthenticatedExternalFaceContext {
  return {
    object: toExternalFaceObject(item),
    actions: [],
    config: item.display?.config ?? null,
    variant: "card",
    revision: revision(item),
  };
}

export function toAuthenticatedExternalFaceDetailContext(
  item: ObjectDetail,
  actions: string[] = [],
  config: object | null = item.display?.config ?? null,
): AuthenticatedExternalFaceContext {
  const current = revision(item);
  return {
    object: {
      ...toExternalFaceObject(item),
      owner: item.owner,
      custom: item.custom ?? {},
      content_hash: current.contentHash,
      state_hash: current.stateHash,
    },
    actions: Array.from(new Set(actions)),
    config,
    variant: "detail",
    revision: current,
  };
}
