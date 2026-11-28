// @ts-nocheck
/* tslint:disable */
/* eslint-disable */
/**
 * Dual API
 * Dual turns the things your product issues — tickets, warranties, memberships, loyalty cards — into **smart objects**: items that belong to a named owner, look the way you design them, and carry a complete, provable record of everything that has ever happened to them.  Nothing about an object changes quietly. Every change is signed by whoever made it, priced, and written into a history that is later recorded on a public blockchain. That lets you issue a ticket, let its owner transfer it, and still prove months later exactly where it came from.  Most integrations follow the same path:  1. Create a **wallet** to sign with and an **organization** to own the work    and pay for it. 2. Design a **template** — what one of your items is — and a **face**, which    is how it looks. 3. **Mint** items from that template, then transfer, update or redeem them. 4. Read where things stand whenever you like, and let **webhooks** tell you    the moment something happens.  ## Base URL  ``` https://api.dual.network ```  Every path in this reference hangs off that address, and everything is HTTPS.  ## Request limits  The public gateway accepts request bodies up to 1 MiB by default. Authentication routes under `/auth/` and `/request-access` accept up to 64 KiB. `POST /assets` accepts up to 11 MiB including multipart framing; the storage service\'s file limit still applies (10 MiB by default). Larger bodies receive HTTP 413 (error code 3). Account rate limits use the same JSON field decoding and email normalization as wallet lookup, including consumer Gmail dot and plus aliases. Invalid or incomplete JSON is rejected with HTTP 400 before forwarding.  Authority lookups have a 5-second budget. Upstreams have 30 seconds to send response headers; a proxied request has a 60-second total budget, extended to 120 seconds for asset uploads. Expired request budgets return HTTP 504 with error code 4 when response headers have not already been sent; an interrupted streaming response cannot change its status. Retry only when safe for the operation.  ## Signing in  There are two ways to identify yourself, and some things need neither.  | What you send | Header | When to use it | | --- | --- | --- | | An access token | `Authorization: Bearer <access_token>` | Anything done on behalf of a signed-in person | | An API key | `x-api-key: <key>` | Backend-to-backend calls with no interactive sign-in | | Nothing | — | Public information, and signing up or in |  Each endpoint below shows which of these it accepts. An endpoint with none shown is open to everyone.  ### Access tokens  Signing in — with a password, a passkey or a crypto wallet — gives you an `access_token` and a `refresh_token`.  The access token is short-lived, about fifteen minutes, and goes on every request. When it runs out, send the refresh token to `POST /auth/refresh-token` and you will get a fresh pair back, without asking the person to sign in again.  Each refresh retires the token you sent and gives you a new one, so always keep the newest pair and discard the old. If an already-used refresh token turns up again, we treat it as stolen and end that session everywhere — so never keep an old one around \"just in case\".  ### API keys  Create a key with `POST /api-keys`. You see the secret once, in that response, and never again — store it at that moment, because a lost key can only be replaced. A key belongs to the organization that made it, does only what its creator was allowed to do, lasts up to a year, and cannot be used to sign anyone in.  ### Permissions  Everything that is not public needs a permission, such as `objects.read` or `webhooks.create`. A signed-in person has the permissions their role gives them; an API key has the ones it was created with. Ask for something you do not have permission for and you get a `401` — the same answer as an expired token — so check the message before assuming the token is the problem.  ## OAuth and OpenID Connect  An app that acts for a person, without ever seeing their password, signs in with OAuth 2.0 and OpenID Connect. The person approves the app on a Dual consent screen. The app then receives an access token and, if it asks for `offline_access`, a refresh token.  Send the access token as `Authorization: Bearer <access_token>`, like any other. It lasts about fifteen minutes, and it does only what the person approved and their role allows. It cannot create API keys, change the account or switch organization. Production issues the tokens, and the sandbox gateway accepts them too.  The provider\'s own endpoints follow the OAuth and OpenID Connect standards, so a standard client library needs only the base URL and reads the rest from the discovery document. They are not listed as operations in this reference.  | Address | What it does | | --- | --- | | `GET /.well-known/openid-configuration` | Discovery: the addresses and capabilities of the provider | | `GET /oauth/keys` | The public keys that sign the tokens | | `GET /oauth/authorize` | Starts sign-in and sends the person to the consent screen | | `POST /oauth/token` | Exchanges a code for tokens, or a refresh token for a new pair | | `POST /oauth/revoke` | Ends a refresh token |  An app is registered with Dual first, together with the addresses it receives people back on. It is a public client: it has no secret, it uses the authorization code flow, and it must send a PKCE `code_challenge` with `code_challenge_method=S256`. `plain` and a missing challenge are refused. A code works once.  Each refresh retires the refresh token you sent and gives you a new one. If a retired one turns up again, we end the whole grant. The next refresh also fails, and the grant ends, if the person has left the organization or their role no longer covers what they approved. A grant lasts 90 days at the most. Refresh one request at a time per grant; after `invalid_grant`, do not retry with the same refresh token.  The consent screen finishes a request with `GET` and `POST /oidc/auth-requests/{authRequestId}`. People see and revoke the apps they approved with `GET /oidc/grants` and `DELETE /oidc/grants/{grantId}`.  ## Working in one organization at a time  Authenticated management data — objects, templates, faces, files, webhooks and keys — is scoped to one organization, and you only see organizations your credential may access. Guessing another organization\'s identifier does not cross that boundary: the resource simply reads as missing. Public endpoints are the deliberate exception; they expose only published views and network-wide figures described on those endpoints.  Which organization you are working in is decided by the token or key you send. To move to another one, call `POST /organizations/switch`; it hands back a new access token for that organization, and the refresh token you already hold carries on working.  ## Pagination  Lists come back a page at a time, under a named array, with a `next` marker whenever there is more to fetch.  ```http GET /objects?limit=25 ```  ```json {   \"objects\": [ { \"id\": \"665f1c2d4b1a2c3d4e5f6a7b\" } ],   \"next\": \"7b226964...\" } ```  Send that value back as `?next=` for the following page, keeping every other parameter the same — `sortBy` and `order` are part of what the marker means. No `next` in the response means you have reached the end.  | Parameter | Default | Notes | | --- | --- | --- | | `limit` | 25 | Between 1 and 25 | | `order` | `desc` | Newest first, or `asc` for oldest first | | `sortBy` | `id` | Resource field to sort by; use a field documented by the endpoint | | `next` | — | Treat it as a token: pass it back, never build one |  ## Filtering  Every list has filters of its own, and they all share the same way of asking for a date range:  ```http GET /objects?when_created[$gte]=2026-01-01T00:00:00Z&when_created[$lt]=2026-02-01T00:00:00Z ```  `$gt` and `$gte` set the start of the window, `$lt` and `$lte` set the end; the `e` versions include the moment itself. The `/stats` endpoints use simple `from` and `to` instead. `to` is exclusive there, so back-to-back ranges never count the same record twice.  ## Identifiers, times and amounts  - Resource identifiers are normally 24-character hexadecimal strings. - Times are UTC, written like `2026-01-01T12:00:00Z`. - DUAL balances, fees and other precise amounts are sent as strings rather   than numbers, so nothing is rounded away in transit. A field ending in   `_wei` is in wei, the smallest unit of DUAL. - Blockchain addresses start with `0x`.  ## Errors  Every failure returns the same JSON body, whatever the status:  ```json {   \"code\": 3,   \"message\": \"limit must be 25 or less\",   \"details\": {} } ```  `code` is meant for your code and never changes meaning; `message` is meant for a person reading a log and may be reworded at any time. Make decisions on the status and on `code`.  | Status | What happened | | --- | --- | | `400` | Something in the request is wrong. Fix it before trying again | | `401` | Not signed in, signed in with something expired, or not allowed to do this | | `403` | Signed in, but this particular thing is not yours to touch | | `404` | The resource does not exist or is not visible to you | | `413` | The request body exceeds the route limit | | `409` | The thing is not in a state where this makes sense right now | | `422` | The request is well formed but breaks a rule | | `429` | Too many requests. Slow down | | `500` | Something went wrong on our side | | `503` | We could not take the request safely. Try again shortly | | `504` | The authority or upstream request exceeded its time budget |  ### Error codes  | `code` | Meaning | Usually seen with | | --- | --- | --- | | 3 | Something in the request is wrong | 400, 413, 422 | | 4 | A request deadline was exceeded | 504 | | 5 | Not found | 404 | | 7 | Not allowed | 403 | | 8 | Too many requests | 429 | | 10 | Another request got there first — try again | 409 | | 12 | Not available | 501 | | 13 | Something went wrong on our side | 500 | | 14 | A required service is temporarily unavailable | 503 | | 16 | Not signed in | 401 |  ## How often you can call  Each token or key gets roughly 5 requests a second, and can burst to 30 for a moment. Callers with no token are counted by network address instead. Go over and you get a `429`; wait a little longer each time before retrying, with a bit of randomness so that everyone does not come back at once.  ## Finding one request again  Every response carries an `x-request-id`. Send your own on the way in and we will keep it; otherwise we make one for you. Quote it when you contact support and we can find the exact call in seconds.  ## Why an action cannot be replayed  Actions are signed by the wallet behind them, not merely sent by someone holding a token. Each signature names the objects the action touches with their current nonces, and every change moves an object\'s nonce on, so a copy of an old request is worthless once it has run. An action that creates objects signs a random salt instead, and the new objects\' identifiers follow from it, so it cannot create them twice. Every signature also carries a deadline. **Actions & fees** walks through the whole sequence.  ## Stability  We add things without warning: a new endpoint, a new optional parameter, a new field in a response. Build your side to ignore anything it does not recognise and those additions will never disturb you.  We do not take things away without warning. Anything being retired is marked `deprecated` here first, keeps working while it carries that mark, and is announced before it goes. 
 *
 * The version of the OpenAPI document: 1.0.0
 * 
 *
 * NOTE: This class is auto generated by OpenAPI Generator (https://openapi-generator.tech).
 * https://openapi-generator.tech
 * Do not edit the class manually.
 */

import { mapValues, parseDate, parseDateTime, serializeDate, serializeDateTime } from '../runtime';
import type { ChangeType } from './ChangeType';
import {
    ChangeTypeFromJSON,
    ChangeTypeFromJSONTyped,
    ChangeTypeToJSON,
    ChangeTypeToJSONTyped,
} from './ChangeType';
import type { ProtocolVersion } from './ProtocolVersion';
import {
    ProtocolVersionFromJSON,
    ProtocolVersionFromJSONTyped,
    ProtocolVersionToJSON,
    ProtocolVersionToJSONTyped,
} from './ProtocolVersion';

/**
 * One thing that happened to an object: what was done, who did it, what the
 * object looked like before and after, and which batch made it permanent.
 * 
 * Records written before protocol version 4 took effect have
 * `protocol_version` 3 and carry the version 3 fingerprints (`*_state_hash`,
 * `*_content_hash`, `*_integrity_hash`). Records written after carry
 * `prev_leaf`, `leaf` and `content_commitment` instead.
 * 
 * @export
 * @interface StateChange
 */
export interface StateChange {
    /**
     * Identifier of this history entry.
     */
    id: string;
    /**
     * Wallet that submitted the action responsible for this change.
     */
    walletId?: string;
    /**
     * Object whose state changed.
     */
    objectId: string;
    /**
     * Action-log entry that caused this change.
     */
    actionId: string;
    /**
     * What was done, for example `mint`, `transfer` or `redeem`.
     */
    actionName: string;
    /**
     * 
     */
    changeType: ChangeType;
    /**
     * Exactly what the action changed, for actions that set or remove
     * attributes. Left out for other kinds of change.
     * 
     * For `set_attributes` and `delete_attributes` it is the signed attribute
     * payload plus the openings:
     * 
     * - `version`: `1`.
     * - `id`: the object id.
     * - `expected_object_nonce`: the object's nonce before the action.
     * - `set`: `[{key, leaf}]`, sorted by key, every attribute of the action,
     *   private ones too (`set_attributes`).
     * - `delete`: the deleted keys, sorted (`delete_attributes`).
     * - `openings`: `[{key, category, content_type, public, value, salt}]`
     *   for the public attributes of a set only; `value` is the canonical JCS
     *   text (RFC 8785). A private opening is never returned.
     * 
     * Remove `openings`, then `SHA256(JCS(change))` is the `data_hash` the
     * action signed.
     * 
     */
    change?: object;
    /**
     * The object's fingerprint before this change.
     * Only on `protocol_version` 3 records.
     * 
     */
    prevStateHash?: string;
    /**
     * The object's fingerprint after it.
     * Only on `protocol_version` 3 records.
     * 
     */
    nextStateHash?: string;
    /**
     * The history fingerprint before this change.
     * Only on `protocol_version` 3 records.
     * 
     */
    prevIntegrityHash?: string;
    /**
     * The history fingerprint after it.
     * Only on `protocol_version` 3 records.
     * 
     */
    nextIntegrityHash?: string;
    /**
     * How many times the object had changed before this one.
     */
    prevNonce: number;
    /**
     * How many times it had changed after.
     */
    nextNonce: number;
    /**
     * A fingerprint of everything the object carried before.
     * Only on `protocol_version` 3 records.
     * 
     */
    prevContentHash?: string;
    /**
     * A fingerprint of everything it carried after.
     * Only on `protocol_version` 3 records.
     * 
     */
    nextContentHash?: string;
    /**
     * 
     */
    protocolVersion: ProtocolVersion;
    /**
     * The object's fingerprint (`leaf`) before this change; `0x` and 64 zeros
     * when the change created the object.
     * Only on `protocol_version` 4 records.
     * 
     */
    prevLeaf?: string;
    /**
     * The object's fingerprint after this change. After a delete it is the
     * fingerprint of the deleted object, so the history stays checkable.
     * Only on `protocol_version` 4 records.
     * 
     */
    leaf?: string;
    /**
     * A fingerprint of everything the object carried after this change; `0x`
     * and 64 zeros after a delete.
     * Only on `protocol_version` 4 records.
     * 
     */
    contentCommitment?: string;
    /**
     * Who held the object before.
     */
    prevOwner: string;
    /**
     * Who holds it now.
     */
    currentOwner: string;
    /**
     * The proof that this change is included in its batch. Use it to verify the
     * change against what was written on chain.
     * 
     */
    merkleProof: Array<string>;
    /**
     * The batch that made this change permanent. Look it up with
     * `GET /batches/{batchId}`.
     * 
     */
    batchId: string;
    /**
     * The transaction that mirrored this change on chain, where one exists.
     */
    l1TxHash?: string;
    /**
     * When it happened.
     */
    whenCreated: Date;
}



/**
 * Check if a given object implements the StateChange interface.
 */
export function instanceOfStateChange(value: object): value is StateChange {
    if (!('id' in value) || value['id'] === undefined) return false;
    if ((!('objectId' in (value as Record<string, any>)) && !('object_id' in (value as Record<string, any>))) || ((value as Record<string, any>)['objectId'] === undefined && (value as Record<string, any>)['object_id'] === undefined)) return false;
    if ((!('actionId' in (value as Record<string, any>)) && !('action_id' in (value as Record<string, any>))) || ((value as Record<string, any>)['actionId'] === undefined && (value as Record<string, any>)['action_id'] === undefined)) return false;
    if ((!('actionName' in (value as Record<string, any>)) && !('action_name' in (value as Record<string, any>))) || ((value as Record<string, any>)['actionName'] === undefined && (value as Record<string, any>)['action_name'] === undefined)) return false;
    if ((!('changeType' in (value as Record<string, any>)) && !('change_type' in (value as Record<string, any>))) || ((value as Record<string, any>)['changeType'] === undefined && (value as Record<string, any>)['change_type'] === undefined)) return false;
    if ((!('prevNonce' in (value as Record<string, any>)) && !('prev_nonce' in (value as Record<string, any>))) || ((value as Record<string, any>)['prevNonce'] === undefined && (value as Record<string, any>)['prev_nonce'] === undefined)) return false;
    if ((!('nextNonce' in (value as Record<string, any>)) && !('next_nonce' in (value as Record<string, any>))) || ((value as Record<string, any>)['nextNonce'] === undefined && (value as Record<string, any>)['next_nonce'] === undefined)) return false;
    if ((!('protocolVersion' in (value as Record<string, any>)) && !('protocol_version' in (value as Record<string, any>))) || ((value as Record<string, any>)['protocolVersion'] === undefined && (value as Record<string, any>)['protocol_version'] === undefined)) return false;
    if ((!('prevOwner' in (value as Record<string, any>)) && !('prev_owner' in (value as Record<string, any>))) || ((value as Record<string, any>)['prevOwner'] === undefined && (value as Record<string, any>)['prev_owner'] === undefined)) return false;
    if ((!('currentOwner' in (value as Record<string, any>)) && !('current_owner' in (value as Record<string, any>))) || ((value as Record<string, any>)['currentOwner'] === undefined && (value as Record<string, any>)['current_owner'] === undefined)) return false;
    if ((!('merkleProof' in (value as Record<string, any>)) && !('merkle_proof' in (value as Record<string, any>))) || ((value as Record<string, any>)['merkleProof'] === undefined && (value as Record<string, any>)['merkle_proof'] === undefined)) return false;
    if ((!('batchId' in (value as Record<string, any>)) && !('batch_id' in (value as Record<string, any>))) || ((value as Record<string, any>)['batchId'] === undefined && (value as Record<string, any>)['batch_id'] === undefined)) return false;
    if ((!('whenCreated' in (value as Record<string, any>)) && !('when_created' in (value as Record<string, any>))) || ((value as Record<string, any>)['whenCreated'] === undefined && (value as Record<string, any>)['when_created'] === undefined)) return false;
    return true;
}

export function StateChangeFromJSON(json: any): StateChange {
    return StateChangeFromJSONTyped(json, false);
}

export function StateChangeFromJSONTyped(json: any, ignoreDiscriminator: boolean): StateChange {
    if (json == null) {
        return json;
    }
    return {
        
        'id': json['id'],
        'walletId': json['wallet_id'] == null ? undefined : json['wallet_id'],
        'objectId': json['object_id'],
        'actionId': json['action_id'],
        'actionName': json['action_name'],
        'changeType': ChangeTypeFromJSON(json['change_type']),
        'change': json['change'] == null ? undefined : json['change'],
        'prevStateHash': json['prev_state_hash'] == null ? undefined : json['prev_state_hash'],
        'nextStateHash': json['next_state_hash'] == null ? undefined : json['next_state_hash'],
        'prevIntegrityHash': json['prev_integrity_hash'] == null ? undefined : json['prev_integrity_hash'],
        'nextIntegrityHash': json['next_integrity_hash'] == null ? undefined : json['next_integrity_hash'],
        'prevNonce': json['prev_nonce'],
        'nextNonce': json['next_nonce'],
        'prevContentHash': json['prev_content_hash'] == null ? undefined : json['prev_content_hash'],
        'nextContentHash': json['next_content_hash'] == null ? undefined : json['next_content_hash'],
        'protocolVersion': ProtocolVersionFromJSON(json['protocol_version']),
        'prevLeaf': json['prev_leaf'] == null ? undefined : json['prev_leaf'],
        'leaf': json['leaf'] == null ? undefined : json['leaf'],
        'contentCommitment': json['content_commitment'] == null ? undefined : json['content_commitment'],
        'prevOwner': json['prev_owner'],
        'currentOwner': json['current_owner'],
        'merkleProof': json['merkle_proof'],
        'batchId': json['batch_id'],
        'l1TxHash': json['l1_tx_hash'] == null ? undefined : json['l1_tx_hash'],
        'whenCreated': (json['when_created'] == null ? json['when_created'] : parseDateTime(json['when_created'])),
    };
}

export function StateChangeToJSON(json: any): StateChange {
    return StateChangeToJSONTyped(json, false);
}

export function StateChangeToJSONTyped(value?: StateChange | null, ignoreDiscriminator: boolean = false): any {
    if (value == null) {
        return value;
    }

    return {
        
        'id': value['id'],
        'wallet_id': value['walletId'],
        'object_id': value['objectId'],
        'action_id': value['actionId'],
        'action_name': value['actionName'],
        'change_type': ChangeTypeToJSON(value['changeType']),
        'change': value['change'],
        'prev_state_hash': value['prevStateHash'],
        'next_state_hash': value['nextStateHash'],
        'prev_integrity_hash': value['prevIntegrityHash'],
        'next_integrity_hash': value['nextIntegrityHash'],
        'prev_nonce': value['prevNonce'],
        'next_nonce': value['nextNonce'],
        'prev_content_hash': value['prevContentHash'],
        'next_content_hash': value['nextContentHash'],
        'protocol_version': ProtocolVersionToJSON(value['protocolVersion']),
        'prev_leaf': value['prevLeaf'],
        'leaf': value['leaf'],
        'content_commitment': value['contentCommitment'],
        'prev_owner': value['prevOwner'],
        'current_owner': value['currentOwner'],
        'merkle_proof': value['merkleProof'],
        'batch_id': value['batchId'],
        'l1_tx_hash': value['l1TxHash'],
        'when_created': value['whenCreated'] == null ? value['whenCreated'] : serializeDateTime(value['whenCreated']),
    };
}

