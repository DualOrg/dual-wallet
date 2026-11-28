export interface ObjectDetail {
  id: string;
  name: string;
  description?: string;
  category?: string;
  edition?: number;
  imageUrl?: string;
  owner: string;
  templateId: string;
  version: number;
  // Protocol version 3 fingerprints; absent on version 4 records.
  stateHash?: string;
  contentHash?: string;
  // Protocol version 4 fingerprints; absent on version 3 records.
  leaf?: string;
  contentCommitment?: string;
  createdAt: Date;
  modifiedAt: Date;
  custom?: object;
  system?: object;
  display?: ObjectPresentation;
}

export interface ObjectPresentation {
  kind: "document" | "external-document" | "image";
  url: string;
  mediaType: string;
  aspectRatio?: string;
  interactive: boolean;
  revision: string;
  config?: object;
  // Validated in the adapter from config.theme.colors.surface. Painted behind
  // the face so the reserved box matches it while loading and wherever the
  // frame letterboxes, instead of flashing the page background through.
  surface?: string;
}

export interface InventoryObject extends ObjectDetail {
  actions: string[];
}

export type ActivityStatus = "pending" | "completed" | "failed";
export type ActivityVersion = 1 | 2 | 3 | 4;
// Mirrors AuthBundleTypeEnum in the generated SDK. "internal" is an unsigned
// protocol action created only by trusted backend migrations — no controller
// signed it, so it has no counterpart among the client-side signing methods.
export type ActivityAuthenticationType =
  "eoa" | "webauthn" | "session_key" | "personal_sign" | "internal";

export interface ActivityParameters {
  id?: string;
  templateId?: string;
  num?: number;
  to?: string;
  dataHash?: string;
}

export interface ActivityAffectedObject {
  id: string;
  templateId: string;
  // Version 3 and earlier logs.
  prevStateHash?: string;
  nextStateHash?: string;
  prevIntegrityHash?: string;
  integrityHash?: string;
  // Version 4 logs.
  prevLeaf?: string;
  newLeaf?: string;
  stateChangeId: string;
  changeType: string;
}

export interface ActivityPermit {
  commitment: string;
  actionType: string;
  nonce: number;
  recipient?: string;
  deadline?: number;
}

export interface ActivityAccess {
  type: "public" | "private" | "whitelist" | "token";
}

export interface ActivityEntry {
  id: string;
  name: string;
  status: ActivityStatus;
  hash: string;
  account: string;
  controller: string;
  version: ActivityVersion;
  affectedCount: number;
  totalFee: string;
  createdAt: Date;
  detail: ActivityDetail;
}

export interface ActivityDetail {
  id: string;
  batchId?: string;
  name: string;
  alias?: string;
  params: ActivityParameters;
  messageHash: string;
  account: string;
  controller: string;
  hash: string;
  affectedObjects: ActivityAffectedObject[];
  baseFee: string;
  baseFeeWei: string;
  dynamicFee: string;
  dynamicFeeWei: string;
  additionalFee?: string;
  additionalFeeWei?: string;
  tokenPrice: string;
  totalFee: string;
  totalFeeWei: string;
  // Version 3 and earlier: the account nonce. Version 4 signs a salt and a
  // deadline instead.
  nonce?: number;
  salt?: string;
  deadline?: number;
  permit?: ActivityPermit;
  access?: ActivityAccess;
  authenticationType: ActivityAuthenticationType;
  version: ActivityVersion;
  whenModified: Date;
  whenCreated: Date;
}

export function shortId(value: string, size = 7) {
  if (value.length <= size * 2 + 1) return value;
  return `${value.slice(0, size)}…${value.slice(-size)}`;
}
