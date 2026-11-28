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

import * as runtime from '../runtime';
import {
    type BalanceHistoryOut,
    BalanceHistoryOutFromJSON,
    BalanceHistoryOutToJSON,
} from '../models/BalanceHistoryOut';
import {
    type BalanceOut,
    BalanceOutFromJSON,
    BalanceOutToJSON,
} from '../models/BalanceOut';
import {
    type ExecuteRequest,
    ExecuteRequestFromJSON,
    ExecuteRequestToJSON,
} from '../models/ExecuteRequest';
import {
    type ExecuteResult,
    ExecuteResultFromJSON,
    ExecuteResultToJSON,
} from '../models/ExecuteResult';
import {
    type FeesOut,
    FeesOutFromJSON,
    FeesOutToJSON,
} from '../models/FeesOut';
import {
    type ListActionLogsOut,
    ListActionLogsOutFromJSON,
    ListActionLogsOutToJSON,
} from '../models/ListActionLogsOut';
import {
    type ListPaymentsOut,
    ListPaymentsOutFromJSON,
    ListPaymentsOutToJSON,
} from '../models/ListPaymentsOut';
import {
    type ModelError,
    ModelErrorFromJSON,
    ModelErrorToJSON,
} from '../models/ModelError';
import {
    type NetworkFees,
    NetworkFeesFromJSON,
    NetworkFeesToJSON,
} from '../models/NetworkFees';
import {
    type NonceOut,
    NonceOutFromJSON,
    NonceOutToJSON,
} from '../models/NonceOut';
import {
    type PaymentType,
    PaymentTypeFromJSON,
    PaymentTypeToJSON,
} from '../models/PaymentType';
import {
    type PrepareExecuteOut,
    PrepareExecuteOutFromJSON,
    PrepareExecuteOutToJSON,
} from '../models/PrepareExecuteOut';
import {
    type PrepareExecuteRequest,
    PrepareExecuteRequestFromJSON,
    PrepareExecuteRequestToJSON,
} from '../models/PrepareExecuteRequest';
import {
    type SandboxFaucetClaim,
    SandboxFaucetClaimFromJSON,
    SandboxFaucetClaimToJSON,
} from '../models/SandboxFaucetClaim';
import {
    type SandboxFaucetStatus,
    SandboxFaucetStatusFromJSON,
    SandboxFaucetStatusToJSON,
} from '../models/SandboxFaucetStatus';
import {
    type StatsOut,
    StatsOutFromJSON,
    StatsOutToJSON,
} from '../models/StatsOut';

export interface ClaimSandboxFaucetRequest {
    /**
     * Identifier of the organization. Each endpoint states whether it must be the
     * caller's active organization or may be used without authentication.
     * 
     */
    organizationId: string;
}

export interface ExecuteActionRequest {
    /**
     * The action, its refs, salt and deadline, and the signature.
     */
    executeRequest: ExecuteRequest;
}

export interface ExecuteAsWalletRequest {
    /**
     * Identifier of the organization. Each endpoint states whether it must be the
     * caller's active organization or may be used without authentication.
     * 
     */
    organizationId: string;
    /**
     * Identifier of the linked account to act as.
     */
    walletId: string;
    /**
     * The action, as for `POST /ebus/execute`, without `auth`.
     */
    executeRequest: ExecuteRequest;
}

export interface GetAuthNonceRequest {
    /**
     * The wallet address to look up.
     */
    address: string;
}

export interface GetOrganizationActionStatsRequest {
    /**
     * Identifier of the organization. Each endpoint states whether it must be the
     * caller's active organization or may be used without authentication.
     * 
     */
    organizationId: string;
    /**
     * Start of the window, inclusive. Omit for "since the beginning".
     * Replaces the when_created[$gt] and when_created[$gte] pair: an aggregate has
     * no use for both an open and a closed lower bound.
     * 
     */
    from?: Date;
    /**
     * End of the window, exclusive. Omit for "up to now". Half-open with from, so
     * adjacent windows tile without double-counting the boundary record.
     * 
     */
    to?: Date;
    /**
     * Which optional parts of the aggregate to compute. The total is always
     * returned; a breakdown and a series each cost a grouping pass, so a caller
     * that only needs the headline number does not pay for them.
     * 
     */
    include?: Array<GetOrganizationActionStatsIncludeEnum>;
    /**
     * Bucket size for a time series. It fixes how many points the series has over
     * the requested window, so a long window with a small interval is an expensive
     * request.
     * 
     */
    interval?: GetOrganizationActionStatsIntervalEnum;
    /**
     * How many groups to keep in a breakdown, largest first. Bounds the response
     * for a high-cardinality dimension such as template, where an organization may
     * have thousands.
     * 
     * It does not bound a series. The number of buckets in a series is already
     * fixed by from, to and interval; capping it separately would silently truncate
     * the window a caller explicitly asked for.
     * 
     */
    top?: number;
    /**
     * Dimension used for optional breakdowns and split series. Use `action`
     * for the action name, such as `mint` or `transfer`; use `status` for
     * `pending`, `completed` or `failed`. With `include=series`, each point's
     * `key` identifies its action or status group. Values outside this list
     * are rejected.
     * 
     */
    groupBy?: GetOrganizationActionStatsGroupByEnum;
}

export interface GetOrganizationBalanceRequest {
    /**
     * Identifier of the organization. Each endpoint states whether it must be the
     * caller's active organization or may be used without authentication.
     * 
     */
    organizationId: string;
}

export interface GetOrganizationBalanceHistoryRequest {
    /**
     * Identifier of the organization. Each endpoint states whether it must be the
     * caller's active organization or may be used without authentication.
     * 
     */
    organizationId: string;
    /**
     * Bucket size for a time series. It fixes how many points the series has over
     * the requested window, so a long window with a small interval is an expensive
     * request.
     * 
     */
    interval?: GetOrganizationBalanceHistoryIntervalEnum;
    /**
     * Named time window relative to now. Endpoints that also expose `from` and `to`
     * can use those parameters for an exact window instead.
     * 
     */
    timeRange?: GetOrganizationBalanceHistoryTimeRangeEnum;
    /**
     * Include changes strictly after this moment.
     */
    whenCreated$gt?: Date;
    /**
     * Include changes strictly before this moment.
     */
    whenCreated$lt?: Date;
    /**
     * Include changes at or after this moment.
     */
    whenCreated$gte?: Date;
    /**
     * Include changes at or before this moment.
     */
    whenCreated$lte?: Date;
}

export interface GetOrganizationFeeStatsRequest {
    /**
     * Identifier of the organization. Each endpoint states whether it must be the
     * caller's active organization or may be used without authentication.
     * 
     */
    organizationId: string;
    /**
     * Start of the window, inclusive. Omit for "since the beginning".
     * Replaces the when_created[$gt] and when_created[$gte] pair: an aggregate has
     * no use for both an open and a closed lower bound.
     * 
     */
    from?: Date;
    /**
     * End of the window, exclusive. Omit for "up to now". Half-open with from, so
     * adjacent windows tile without double-counting the boundary record.
     * 
     */
    to?: Date;
    /**
     * Which optional parts of the aggregate to compute. The total is always
     * returned; a breakdown and a series each cost a grouping pass, so a caller
     * that only needs the headline number does not pay for them.
     * 
     */
    include?: Array<GetOrganizationFeeStatsIncludeEnum>;
    /**
     * Bucket size for a time series. It fixes how many points the series has over
     * the requested window, so a long window with a small interval is an expensive
     * request.
     * 
     */
    interval?: GetOrganizationFeeStatsIntervalEnum;
    /**
     * How many groups to keep in a breakdown, largest first. Bounds the response
     * for a high-cardinality dimension such as template, where an organization may
     * have thousands.
     * 
     * It does not bound a series. The number of buckets in a series is already
     * fixed by from, to and interval; capping it separately would silently truncate
     * the window a caller explicitly asked for.
     * 
     */
    top?: number;
    /**
     * Split the figures by this. It shapes the breakdown, and with
     * `include=series` it splits the series too — one line per group, with the
     * group named in each point's `key`. Only the values listed here work;
     * anything else is refused.
     * 
     */
    groupBy?: GetOrganizationFeeStatsGroupByEnum;
}

export interface GetPublicActionStatsRequest {
    /**
     * Start of the window, inclusive. Omit for "since the beginning".
     * Replaces the when_created[$gt] and when_created[$gte] pair: an aggregate has
     * no use for both an open and a closed lower bound.
     * 
     */
    from?: Date;
    /**
     * End of the window, exclusive. Omit for "up to now". Half-open with from, so
     * adjacent windows tile without double-counting the boundary record.
     * 
     */
    to?: Date;
    /**
     * Which optional parts of the aggregate to compute. The total is always
     * returned; a breakdown and a series each cost a grouping pass, so a caller
     * that only needs the headline number does not pay for them.
     * 
     */
    include?: Array<GetPublicActionStatsIncludeEnum>;
    /**
     * Bucket size for a time series. It fixes how many points the series has over
     * the requested window, so a long window with a small interval is an expensive
     * request.
     * 
     */
    interval?: GetPublicActionStatsIntervalEnum;
    /**
     * How many groups to keep in a breakdown, largest first. Bounds the response
     * for a high-cardinality dimension such as template, where an organization may
     * have thousands.
     * 
     * It does not bound a series. The number of buckets in a series is already
     * fixed by from, to and interval; capping it separately would silently truncate
     * the window a caller explicitly asked for.
     * 
     */
    top?: number;
    /**
     * Dimension used for optional breakdowns and split series. Use `action`
     * for the action name, such as `mint` or `transfer`; use `status` for
     * `pending`, `completed` or `failed`. With `include=series`, each point's
     * `key` identifies its action or status group. Values outside this list
     * are rejected.
     * 
     */
    groupBy?: GetPublicActionStatsGroupByEnum;
}

export interface GetPublicFeeStatsRequest {
    /**
     * Start of the window, inclusive. Omit for "since the beginning".
     * Replaces the when_created[$gt] and when_created[$gte] pair: an aggregate has
     * no use for both an open and a closed lower bound.
     * 
     */
    from?: Date;
    /**
     * End of the window, exclusive. Omit for "up to now". Half-open with from, so
     * adjacent windows tile without double-counting the boundary record.
     * 
     */
    to?: Date;
    /**
     * Which optional parts of the aggregate to compute. The total is always
     * returned; a breakdown and a series each cost a grouping pass, so a caller
     * that only needs the headline number does not pay for them.
     * 
     */
    include?: Array<GetPublicFeeStatsIncludeEnum>;
    /**
     * Bucket size for a time series. It fixes how many points the series has over
     * the requested window, so a long window with a small interval is an expensive
     * request.
     * 
     */
    interval?: GetPublicFeeStatsIntervalEnum;
    /**
     * How many groups to keep in a breakdown, largest first. Bounds the response
     * for a high-cardinality dimension such as template, where an organization may
     * have thousands.
     * 
     * It does not bound a series. The number of buckets in a series is already
     * fixed by from, to and interval; capping it separately would silently truncate
     * the window a caller explicitly asked for.
     * 
     */
    top?: number;
    /**
     * Split the figures by this. It shapes the breakdown, and with
     * `include=series` it splits the series too — one line per group, with the
     * group named in each point's `key`. Only the values listed here work;
     * anything else is refused.
     * 
     */
    groupBy?: GetPublicFeeStatsGroupByEnum;
}

export interface GetSandboxFaucetStatusRequest {
    /**
     * Identifier of the organization. Each endpoint states whether it must be the
     * caller's active organization or may be used without authentication.
     * 
     */
    organizationId: string;
}

export interface ListActionLogsRequest {
    /**
     * Return only the resource with this identifier. Equivalent to fetching it by
     * path, but usable together with the other list filters.
     * 
     */
    id?: string;
    /**
     * Return only resources associated with this organization. On protected
     * endpoints, authorization may restrict or replace this value with the
     * credential's active organization.
     * 
     */
    orgId?: string;
    /**
     * How many items to return in one page. The default and the maximum are both
     * 25; a larger value is rejected with `400`.
     * 
     */
    limit?: number;
    /**
     * Search the endpoint's supported text and identifier fields. Matching may be
     * an exact identifier lookup or a case-insensitive prefix search, depending on
     * the resource. Alphanumeric characters only.
     * 
     */
    autocomplete?: string;
    /**
     * Cursor for the next page, taken verbatim from the `next` field of the previous
     * response. Keep every other query parameter the same between pages: `sortBy`
     * and `order` are part of what the cursor means. An absent or empty `next` in a
     * response means there are no more pages.
     * 
     * The value is opaque. Do not parse it or build one yourself.
     * 
     */
    next?: string;
    /**
     * Sort direction. Defaults to `desc`: newest first when sorting by
     * `when_created`, which is the default for object lists.
     * 
     */
    order?: ListActionLogsOrderEnum;
    /**
     * Field used to sort the result. Supported fields depend on the endpoint; use
     * `when_created` for chronological ordering where it is available. The default
     * is the resource identifier, except for object lists, which default to
     * `when_created` (object identifiers do not follow creation order).
     * Identifiers break ties so cursor paging stays stable.
     * 
     */
    sortBy?: string;
    /**
     * Return only the action with this hash.
     */
    hash?: string;
    /**
     * Return only actions settled in this batch.
     */
    batchId?: string;
    /**
     * Return only actions run by this wallet.
     */
    walletId?: string;
    /**
     * Return only actions that touched this object.
     */
    objectId?: string;
    /**
     * Return only actions run from this address.
     */
    account?: string;
    /**
     * Return only actions in this state: `pending`, `completed` or `failed`.
     * 
     */
    status?: string;
    /**
     * Run strictly after this moment.
     */
    whenCreated$gt?: Date;
    /**
     * Run strictly before this moment.
     */
    whenCreated$lt?: Date;
    /**
     * Run at or after this moment.
     */
    whenCreated$gte?: Date;
    /**
     * Run at or before this moment.
     */
    whenCreated$lte?: Date;
}

export interface ListActionLogsPublicRequest {
    /**
     * Return only the resource with this identifier. Equivalent to fetching it by
     * path, but usable together with the other list filters.
     * 
     */
    id?: string;
    /**
     * How many items to return in one page. The default and the maximum are both
     * 25; a larger value is rejected with `400`.
     * 
     */
    limit?: number;
    /**
     * Search the endpoint's supported text and identifier fields. Matching may be
     * an exact identifier lookup or a case-insensitive prefix search, depending on
     * the resource. Alphanumeric characters only.
     * 
     */
    autocomplete?: string;
    /**
     * Cursor for the next page, taken verbatim from the `next` field of the previous
     * response. Keep every other query parameter the same between pages: `sortBy`
     * and `order` are part of what the cursor means. An absent or empty `next` in a
     * response means there are no more pages.
     * 
     * The value is opaque. Do not parse it or build one yourself.
     * 
     */
    next?: string;
    /**
     * Sort direction. Defaults to `desc`: newest first when sorting by
     * `when_created`, which is the default for object lists.
     * 
     */
    order?: ListActionLogsPublicOrderEnum;
    /**
     * Field used to sort the result. Supported fields depend on the endpoint; use
     * `when_created` for chronological ordering where it is available. The default
     * is the resource identifier, except for object lists, which default to
     * `when_created` (object identifiers do not follow creation order).
     * Identifiers break ties so cursor paging stays stable.
     * 
     */
    sortBy?: string;
    /**
     * Return only the action with this hash.
     */
    hash?: string;
    /**
     * Return only actions settled in this batch.
     */
    batchId?: string;
    /**
     * Return only actions run by this wallet.
     */
    walletId?: string;
    /**
     * Return only actions that touched this object.
     */
    objectId?: string;
    /**
     * Return only actions run from this address.
     */
    account?: string;
    /**
     * Return only actions in this state: `pending`, `completed` or `failed`.
     * 
     */
    status?: string;
    /**
     * Run strictly after this moment.
     */
    whenCreated$gt?: Date;
    /**
     * Run strictly before this moment.
     */
    whenCreated$lt?: Date;
    /**
     * Run at or after this moment.
     */
    whenCreated$gte?: Date;
    /**
     * Run at or before this moment.
     */
    whenCreated$lte?: Date;
}

export interface ListOrganizationPaymentsRequest {
    /**
     * Identifier of the organization. Each endpoint states whether it must be the
     * caller's active organization or may be used without authentication.
     * 
     */
    organizationId: string;
    /**
     * How many items to return in one page. The default and the maximum are both
     * 25; a larger value is rejected with `400`.
     * 
     */
    limit?: number;
    /**
     * Cursor for the next page, taken verbatim from the `next` field of the previous
     * response. Keep every other query parameter the same between pages: `sortBy`
     * and `order` are part of what the cursor means. An absent or empty `next` in a
     * response means there are no more pages.
     * 
     * The value is opaque. Do not parse it or build one yourself.
     * 
     */
    next?: string;
    /**
     * Sort direction. Defaults to `desc`: newest first when sorting by
     * `when_created`, which is the default for object lists.
     * 
     */
    order?: ListOrganizationPaymentsOrderEnum;
    /**
     * Return only payments of this type.
     */
    type?: PaymentType;
    /**
     * Include payments strictly after this moment.
     */
    whenCreated$gt?: Date;
    /**
     * Include payments strictly before this moment.
     */
    whenCreated$lt?: Date;
    /**
     * Include payments at or after this moment.
     */
    whenCreated$gte?: Date;
    /**
     * Include payments at or before this moment.
     */
    whenCreated$lte?: Date;
}

export interface ListPaymentsRequest {
    /**
     * Return only resources associated with this organization. On protected
     * endpoints, authorization may restrict or replace this value with the
     * credential's active organization.
     * 
     */
    orgId?: string;
    /**
     * How many items to return in one page. The default and the maximum are both
     * 25; a larger value is rejected with `400`.
     * 
     */
    limit?: number;
    /**
     * Cursor for the next page, taken verbatim from the `next` field of the previous
     * response. Keep every other query parameter the same between pages: `sortBy`
     * and `order` are part of what the cursor means. An absent or empty `next` in a
     * response means there are no more pages.
     * 
     * The value is opaque. Do not parse it or build one yourself.
     * 
     */
    next?: string;
    /**
     * Sort direction. Defaults to `desc`: newest first when sorting by
     * `when_created`, which is the default for object lists.
     * 
     */
    order?: ListPaymentsOrderEnum;
    /**
     * Return only payments of this type.
     */
    type?: PaymentType;
    /**
     * Include payments strictly after this moment.
     */
    whenCreated$gt?: Date;
    /**
     * Include payments strictly before this moment.
     */
    whenCreated$lt?: Date;
    /**
     * Include payments at or after this moment.
     */
    whenCreated$gte?: Date;
    /**
     * Include payments at or before this moment.
     */
    whenCreated$lte?: Date;
}

export interface PrepareActionRequest {
    /**
     * The action you are about to take.
     */
    prepareExecuteRequest: PrepareExecuteRequest;
}

/**
 * 
 */
export class EbusApi extends runtime.BaseAPI {

    /**
     * Creates request options for claimSandboxFaucet without sending the request
     */
    async claimSandboxFaucetRequestOpts(requestParameters: ClaimSandboxFaucetRequest): Promise<runtime.RequestOpts> {
        if (requestParameters['organizationId'] == null) {
            throw new runtime.RequiredError(
                'organizationId',
                'Required parameter "organizationId" was null or undefined when calling claimSandboxFaucet().'
            );
        }

        const queryParameters: any = {};

        const headerParameters: runtime.HTTPHeaders = {};

        if (this.configuration && this.configuration.apiKey) {
            headerParameters["x-api-key"] = await this.configuration.apiKey("x-api-key"); // api-key-auth authentication
        }

        if (this.configuration && this.configuration.accessToken) {
            const token = this.configuration.accessToken;
            const tokenString = await token("bearer-auth", []);

            if (tokenString) {
                headerParameters["Authorization"] = `Bearer ${tokenString}`;
            }
        }

        let urlPath = `/organizations/{organizationId}/faucet`;
        urlPath = urlPath.replace('{organizationId}', encodeURIComponent(String(requestParameters['organizationId'])));

        return {
            path: urlPath,
            method: 'POST',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * Credits 10,000 sandbox DUAL to the organization\'s sandbox action-fee balance. Requires `organizations.update` permission and the authenticated organization\'s scope. No request body, recipient wallet or amount is accepted. The sandbox deployment\'s fixed platform enables this endpoint; production returns 404.  The cooldown is shared by all organization members and API keys: one successful claim per rolling seven days, including exactly at `next_claim_at`. Credit, cooldown and balance history commit atomically. Concurrent or repeated requests cannot grant a second credit during that window. A retry after a committed claim returns 429; reload the status and balance if the previous response was lost.  Sandbox DUAL pays the existing action fees. It has no monetary value and cannot be withdrawn, transferred on chain or used against production balances. This is a ledger credit; it does not create an on-chain deposit or mint a wallet token. 
     * Claim 10,000 sandbox DUAL
     */
    async claimSandboxFaucetRaw(requestParameters: ClaimSandboxFaucetRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<SandboxFaucetClaim>> {
        const requestOptions = await this.claimSandboxFaucetRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => SandboxFaucetClaimFromJSON(jsonValue));
    }

    /**
     * Credits 10,000 sandbox DUAL to the organization\'s sandbox action-fee balance. Requires `organizations.update` permission and the authenticated organization\'s scope. No request body, recipient wallet or amount is accepted. The sandbox deployment\'s fixed platform enables this endpoint; production returns 404.  The cooldown is shared by all organization members and API keys: one successful claim per rolling seven days, including exactly at `next_claim_at`. Credit, cooldown and balance history commit atomically. Concurrent or repeated requests cannot grant a second credit during that window. A retry after a committed claim returns 429; reload the status and balance if the previous response was lost.  Sandbox DUAL pays the existing action fees. It has no monetary value and cannot be withdrawn, transferred on chain or used against production balances. This is a ledger credit; it does not create an on-chain deposit or mint a wallet token. 
     * Claim 10,000 sandbox DUAL
     */
    async claimSandboxFaucet(requestParameters: ClaimSandboxFaucetRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<SandboxFaucetClaim> {
        const response = await this.claimSandboxFaucetRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for executeAction without sending the request
     */
    async executeActionRequestOpts(requestParameters: ExecuteActionRequest): Promise<runtime.RequestOpts> {
        if (requestParameters['executeRequest'] == null) {
            throw new runtime.RequiredError(
                'executeRequest',
                'Required parameter "executeRequest" was null or undefined when calling executeAction().'
            );
        }

        const queryParameters: any = {};

        const headerParameters: runtime.HTTPHeaders = {};

        headerParameters['Content-Type'] = 'application/json';

        if (this.configuration && this.configuration.apiKey) {
            headerParameters["x-api-key"] = await this.configuration.apiKey("x-api-key"); // api-key-auth authentication
        }

        if (this.configuration && this.configuration.accessToken) {
            const token = this.configuration.accessToken;
            const tokenString = await token("bearer-auth", []);

            if (tokenString) {
                headerParameters["Authorization"] = `Bearer ${tokenString}`;
            }
        }

        let urlPath = `/ebus/execute`;

        return {
            path: urlPath,
            method: 'POST',
            headers: headerParameters,
            query: queryParameters,
            body: ExecuteRequestToJSON(requestParameters['executeRequest']),
        };
    }

    /**
     * Do something to an object: create one, hand it over, update it, redeem it, destroy it. This is the only endpoint that changes an object, and everything it does is signed, priced and recorded.  **What to send.** One action — `mint`, `transfer`, `redeem` and the rest are listed on the request below, and exactly one of them is set. Along with it, the `refs`, `salt` and `deadline` that `POST /ebus/prepare` gave you, and the signature over its challenge.  **What happens.** We check the signature, work out who signed, check they are allowed to do this to this object, price the action, take the fee from the organization\'s balance and apply the change — all together, so an action either happens completely or not at all. Nothing is charged for an action that is refused.  **What you get back.** The action\'s identifier and what it did — for a `mint`, the identifiers of the objects it created. The action then appears in `GET /ebus/action-logs`, reaches every webhook watching for it, and is settled on chain shortly afterwards in a batch.  **Custodial accounts.** Where Dual holds the keys, you can leave the signature out and we sign on the account\'s behalf. Accounts with their own passkey or crypto wallet must sign for themselves.  The HTTP credential is optional when `auth` contains a valid self-custodial signature; this lets a relayer submit a signed action without receiving the owner\'s access token. A custodial action must use an access token or API key with the `ebus.actions.create` permission. 
     * Run an action
     */
    async executeActionRaw(requestParameters: ExecuteActionRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<ExecuteResult>> {
        const requestOptions = await this.executeActionRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => ExecuteResultFromJSON(jsonValue));
    }

    /**
     * Do something to an object: create one, hand it over, update it, redeem it, destroy it. This is the only endpoint that changes an object, and everything it does is signed, priced and recorded.  **What to send.** One action — `mint`, `transfer`, `redeem` and the rest are listed on the request below, and exactly one of them is set. Along with it, the `refs`, `salt` and `deadline` that `POST /ebus/prepare` gave you, and the signature over its challenge.  **What happens.** We check the signature, work out who signed, check they are allowed to do this to this object, price the action, take the fee from the organization\'s balance and apply the change — all together, so an action either happens completely or not at all. Nothing is charged for an action that is refused.  **What you get back.** The action\'s identifier and what it did — for a `mint`, the identifiers of the objects it created. The action then appears in `GET /ebus/action-logs`, reaches every webhook watching for it, and is settled on chain shortly afterwards in a batch.  **Custodial accounts.** Where Dual holds the keys, you can leave the signature out and we sign on the account\'s behalf. Accounts with their own passkey or crypto wallet must sign for themselves.  The HTTP credential is optional when `auth` contains a valid self-custodial signature; this lets a relayer submit a signed action without receiving the owner\'s access token. A custodial action must use an access token or API key with the `ebus.actions.create` permission. 
     * Run an action
     */
    async executeAction(requestParameters: ExecuteActionRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<ExecuteResult> {
        const response = await this.executeActionRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for executeAsWallet without sending the request
     */
    async executeAsWalletRequestOpts(requestParameters: ExecuteAsWalletRequest): Promise<runtime.RequestOpts> {
        if (requestParameters['organizationId'] == null) {
            throw new runtime.RequiredError(
                'organizationId',
                'Required parameter "organizationId" was null or undefined when calling executeAsWallet().'
            );
        }

        if (requestParameters['walletId'] == null) {
            throw new runtime.RequiredError(
                'walletId',
                'Required parameter "walletId" was null or undefined when calling executeAsWallet().'
            );
        }

        if (requestParameters['executeRequest'] == null) {
            throw new runtime.RequiredError(
                'executeRequest',
                'Required parameter "executeRequest" was null or undefined when calling executeAsWallet().'
            );
        }

        const queryParameters: any = {};

        const headerParameters: runtime.HTTPHeaders = {};

        headerParameters['Content-Type'] = 'application/json';

        if (this.configuration && this.configuration.apiKey) {
            headerParameters["x-api-key"] = await this.configuration.apiKey("x-api-key"); // api-key-auth authentication
        }


        let urlPath = `/organizations/{organizationId}/wallets/{walletId}/execute`;
        urlPath = urlPath.replace('{organizationId}', encodeURIComponent(String(requestParameters['organizationId'])));
        urlPath = urlPath.replace('{walletId}', encodeURIComponent(String(requestParameters['walletId'])));

        return {
            path: urlPath,
            method: 'POST',
            headers: headerParameters,
            query: queryParameters,
            body: ExecuteRequestToJSON(requestParameters['executeRequest']),
        };
    }

    /**
     * Run an action for one of the organization\'s linked accounts (see `POST /organizations/{organizationId}/wallets/link`). Dual signs as that account, so the object rules — owner, permit, template access — apply to that account, not to the API key.  The body is the body of `POST /ebus/execute` without `auth`; a body with `auth` is refused with `400`. Leave `refs`, `salt` and `deadline` out and Dual reads the objects\' current nonces, draws the salt and sets the deadline one hour ahead; such a request runs again when you repeat it. Send all three to be safe against a retry and against a concurrent change of the objects (a stale ref answers `409`, code 10). On `set_attributes` and `delete_attributes`, `expected_object_nonce` still works as before.  The account has to be a linked, custodial account of the organization in the path. An account that is not in the organization, or is not linked, answers `404`. One that signs with its own passkey or crypto wallet answers `409` with `not_custodial`.  The action log records the account as the actor and the API key\'s wallet as `executed_by`.  Call it with an API key of the organization in the path. The wallet that created the key needs the grant `wallets.execute-as` in its access list; it is not a role permission. Without the grant the answer is `403`. 
     * Run an action as a linked account
     */
    async executeAsWalletRaw(requestParameters: ExecuteAsWalletRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<ExecuteResult>> {
        const requestOptions = await this.executeAsWalletRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => ExecuteResultFromJSON(jsonValue));
    }

    /**
     * Run an action for one of the organization\'s linked accounts (see `POST /organizations/{organizationId}/wallets/link`). Dual signs as that account, so the object rules — owner, permit, template access — apply to that account, not to the API key.  The body is the body of `POST /ebus/execute` without `auth`; a body with `auth` is refused with `400`. Leave `refs`, `salt` and `deadline` out and Dual reads the objects\' current nonces, draws the salt and sets the deadline one hour ahead; such a request runs again when you repeat it. Send all three to be safe against a retry and against a concurrent change of the objects (a stale ref answers `409`, code 10). On `set_attributes` and `delete_attributes`, `expected_object_nonce` still works as before.  The account has to be a linked, custodial account of the organization in the path. An account that is not in the organization, or is not linked, answers `404`. One that signs with its own passkey or crypto wallet answers `409` with `not_custodial`.  The action log records the account as the actor and the API key\'s wallet as `executed_by`.  Call it with an API key of the organization in the path. The wallet that created the key needs the grant `wallets.execute-as` in its access list; it is not a role permission. Without the grant the answer is `403`. 
     * Run an action as a linked account
     */
    async executeAsWallet(requestParameters: ExecuteAsWalletRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<ExecuteResult> {
        const response = await this.executeAsWalletRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for getAuthNonce without sending the request
     * @deprecated
     */
    async getAuthNonceRequestOpts(requestParameters: GetAuthNonceRequest): Promise<runtime.RequestOpts> {
        if (requestParameters['address'] == null) {
            throw new runtime.RequiredError(
                'address',
                'Required parameter "address" was null or undefined when calling getAuthNonce().'
            );
        }

        const queryParameters: any = {};

        if (requestParameters['address'] != null) {
            queryParameters['address'] = requestParameters['address'];
        }

        const headerParameters: runtime.HTTPHeaders = {};


        let urlPath = `/ebus/nonce`;

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * Deprecated, and removed once every Dual client signs version 4 actions.  Version 3 actions were tied to a per-wallet counter. Version 4 actions are tied to the nonces of the objects they name instead (`refs` on `POST /ebus/execute`), so no action reads this number any more. The route returns the wallet\'s number as it stood when version 4 began; it no longer changes.  No sign-in needed. The counter is public, and knowing it grants nothing. 
     * Get a wallet\'s version 3 action number
     * @deprecated
     */
    async getAuthNonceRaw(requestParameters: GetAuthNonceRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<NonceOut>> {
        const requestOptions = await this.getAuthNonceRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => NonceOutFromJSON(jsonValue));
    }

    /**
     * Deprecated, and removed once every Dual client signs version 4 actions.  Version 3 actions were tied to a per-wallet counter. Version 4 actions are tied to the nonces of the objects they name instead (`refs` on `POST /ebus/execute`), so no action reads this number any more. The route returns the wallet\'s number as it stood when version 4 began; it no longer changes.  No sign-in needed. The counter is public, and knowing it grants nothing. 
     * Get a wallet\'s version 3 action number
     * @deprecated
     */
    async getAuthNonce(requestParameters: GetAuthNonceRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<NonceOut> {
        const response = await this.getAuthNonceRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for getNetworkFees without sending the request
     */
    async getNetworkFeesRequestOpts(): Promise<runtime.RequestOpts> {
        const queryParameters: any = {};

        const headerParameters: runtime.HTTPHeaders = {};


        let urlPath = `/public/network/fees`;

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * What one action costs right now.  The price has two parts: a fixed base fee, and a moving part that follows what it currently costs the network to prove and settle work. Both are given in DUAL and in wei, alongside the token price they were worked out from.  Quote this before committing a user to a price. The price moves, so read it fresh rather than caching it for long.  Open to everyone. No sign-in needed. 
     * Get the current fee
     */
    async getNetworkFeesRaw(initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<NetworkFees>> {
        const requestOptions = await this.getNetworkFeesRequestOpts();
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => NetworkFeesFromJSON(jsonValue));
    }

    /**
     * What one action costs right now.  The price has two parts: a fixed base fee, and a moving part that follows what it currently costs the network to prove and settle work. Both are given in DUAL and in wei, alongside the token price they were worked out from.  Quote this before committing a user to a price. The price moves, so read it fresh rather than caching it for long.  Open to everyone. No sign-in needed. 
     * Get the current fee
     */
    async getNetworkFees(initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<NetworkFees> {
        const response = await this.getNetworkFeesRaw(initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for getOrganizationActionStats without sending the request
     */
    async getOrganizationActionStatsRequestOpts(requestParameters: GetOrganizationActionStatsRequest): Promise<runtime.RequestOpts> {
        if (requestParameters['organizationId'] == null) {
            throw new runtime.RequiredError(
                'organizationId',
                'Required parameter "organizationId" was null or undefined when calling getOrganizationActionStats().'
            );
        }

        const queryParameters: any = {};

        if (requestParameters['from'] != null) {
            queryParameters['from'] = runtime.serializeDateTime(requestParameters['from'] as any);
        }

        if (requestParameters['to'] != null) {
            queryParameters['to'] = runtime.serializeDateTime(requestParameters['to'] as any);
        }

        if (requestParameters['include'] != null) {
            queryParameters['include'] = requestParameters['include']!.join(runtime.COLLECTION_FORMATS["csv"]);
        }

        if (requestParameters['interval'] != null) {
            queryParameters['interval'] = requestParameters['interval'];
        }

        if (requestParameters['top'] != null) {
            queryParameters['top'] = requestParameters['top'];
        }

        if (requestParameters['groupBy'] != null) {
            queryParameters['group_by'] = requestParameters['groupBy'];
        }

        const headerParameters: runtime.HTTPHeaders = {};

        if (this.configuration && this.configuration.apiKey) {
            headerParameters["x-api-key"] = await this.configuration.apiKey("x-api-key"); // api-key-auth authentication
        }

        if (this.configuration && this.configuration.accessToken) {
            const token = this.configuration.accessToken;
            const tokenString = await token("bearer-auth", []);

            if (tokenString) {
                headerParameters["Authorization"] = `Bearer ${tokenString}`;
            }
        }

        let urlPath = `/organizations/{organizationId}/stats/actions`;
        urlPath = urlPath.replace('{organizationId}', encodeURIComponent(String(requestParameters['organizationId'])));

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * How many actions your organization has run — the headline number behind an activity dashboard.  Ask for `include=breakdown` to split it by one dimension, and `include=series` to get it over time; both are extra work, so the plain total is what you get by default.  You have to be a member of the organization in the path. The figures never quietly widen to the whole network if a token is missing or expired — the request fails instead, so a dashboard cannot show network numbers under your own name.  For network-wide figures, use the matching endpoint under `/public/stats/`.  Requires the `stats.actions.read` permission. 
     * Your action statistics
     */
    async getOrganizationActionStatsRaw(requestParameters: GetOrganizationActionStatsRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<StatsOut>> {
        const requestOptions = await this.getOrganizationActionStatsRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => StatsOutFromJSON(jsonValue));
    }

    /**
     * How many actions your organization has run — the headline number behind an activity dashboard.  Ask for `include=breakdown` to split it by one dimension, and `include=series` to get it over time; both are extra work, so the plain total is what you get by default.  You have to be a member of the organization in the path. The figures never quietly widen to the whole network if a token is missing or expired — the request fails instead, so a dashboard cannot show network numbers under your own name.  For network-wide figures, use the matching endpoint under `/public/stats/`.  Requires the `stats.actions.read` permission. 
     * Your action statistics
     */
    async getOrganizationActionStats(requestParameters: GetOrganizationActionStatsRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<StatsOut> {
        const response = await this.getOrganizationActionStatsRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for getOrganizationBalance without sending the request
     */
    async getOrganizationBalanceRequestOpts(requestParameters: GetOrganizationBalanceRequest): Promise<runtime.RequestOpts> {
        if (requestParameters['organizationId'] == null) {
            throw new runtime.RequiredError(
                'organizationId',
                'Required parameter "organizationId" was null or undefined when calling getOrganizationBalance().'
            );
        }

        const queryParameters: any = {};

        const headerParameters: runtime.HTTPHeaders = {};

        if (this.configuration && this.configuration.apiKey) {
            headerParameters["x-api-key"] = await this.configuration.apiKey("x-api-key"); // api-key-auth authentication
        }

        if (this.configuration && this.configuration.accessToken) {
            const token = this.configuration.accessToken;
            const tokenString = await token("bearer-auth", []);

            if (tokenString) {
                headerParameters["Authorization"] = `Bearer ${tokenString}`;
            }
        }

        let urlPath = `/organizations/{organizationId}/balance`;
        urlPath = urlPath.replace('{organizationId}', encodeURIComponent(String(requestParameters['organizationId'])));

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * How much DUAL the organization has left to spend on actions.  Every action costs something, and it comes out of this balance. Top it up by sending DUAL on chain; payments appear in `GET /organizations/{organizationId}/payments` and are added here once credited.  Watch this figure and warn people before it runs out — an action fails when there is not enough left to pay for it.  In sandbox, top up with `POST /organizations/{organizationId}/faucet`; sandbox credits are isolated from production. Amounts are returned in base units (18 decimals).  Requires the `organizations.read` permission. 
     * Get an organization\'s balance
     */
    async getOrganizationBalanceRaw(requestParameters: GetOrganizationBalanceRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<BalanceOut>> {
        const requestOptions = await this.getOrganizationBalanceRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => BalanceOutFromJSON(jsonValue));
    }

    /**
     * How much DUAL the organization has left to spend on actions.  Every action costs something, and it comes out of this balance. Top it up by sending DUAL on chain; payments appear in `GET /organizations/{organizationId}/payments` and are added here once credited.  Watch this figure and warn people before it runs out — an action fails when there is not enough left to pay for it.  In sandbox, top up with `POST /organizations/{organizationId}/faucet`; sandbox credits are isolated from production. Amounts are returned in base units (18 decimals).  Requires the `organizations.read` permission. 
     * Get an organization\'s balance
     */
    async getOrganizationBalance(requestParameters: GetOrganizationBalanceRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<BalanceOut> {
        const response = await this.getOrganizationBalanceRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for getOrganizationBalanceHistory without sending the request
     */
    async getOrganizationBalanceHistoryRequestOpts(requestParameters: GetOrganizationBalanceHistoryRequest): Promise<runtime.RequestOpts> {
        if (requestParameters['organizationId'] == null) {
            throw new runtime.RequiredError(
                'organizationId',
                'Required parameter "organizationId" was null or undefined when calling getOrganizationBalanceHistory().'
            );
        }

        const queryParameters: any = {};

        if (requestParameters['interval'] != null) {
            queryParameters['interval'] = requestParameters['interval'];
        }

        if (requestParameters['timeRange'] != null) {
            queryParameters['time_range'] = requestParameters['timeRange'];
        }

        if (requestParameters['whenCreated$gt'] != null) {
            queryParameters['when_created[$gt]'] = runtime.serializeDateTime(requestParameters['whenCreated$gt'] as any);
        }

        if (requestParameters['whenCreated$lt'] != null) {
            queryParameters['when_created[$lt]'] = runtime.serializeDateTime(requestParameters['whenCreated$lt'] as any);
        }

        if (requestParameters['whenCreated$gte'] != null) {
            queryParameters['when_created[$gte]'] = runtime.serializeDateTime(requestParameters['whenCreated$gte'] as any);
        }

        if (requestParameters['whenCreated$lte'] != null) {
            queryParameters['when_created[$lte]'] = runtime.serializeDateTime(requestParameters['whenCreated$lte'] as any);
        }

        const headerParameters: runtime.HTTPHeaders = {};

        if (this.configuration && this.configuration.apiKey) {
            headerParameters["x-api-key"] = await this.configuration.apiKey("x-api-key"); // api-key-auth authentication
        }

        if (this.configuration && this.configuration.accessToken) {
            const token = this.configuration.accessToken;
            const tokenString = await token("bearer-auth", []);

            if (tokenString) {
                headerParameters["Authorization"] = `Bearer ${tokenString}`;
            }
        }

        let urlPath = `/organizations/{organizationId}/balance/history`;
        urlPath = urlPath.replace('{organizationId}', encodeURIComponent(String(requestParameters['organizationId'])));

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * How the balance has moved, one point per period — the line behind a spending chart.  Choose the period with `interval` and the range with `time_range` or the `when_created` dates. Each point is the balance as it stood at the end of that period.  Requires the `organizations.read` permission. 
     * Get an organization\'s balance over time
     */
    async getOrganizationBalanceHistoryRaw(requestParameters: GetOrganizationBalanceHistoryRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<BalanceHistoryOut>> {
        const requestOptions = await this.getOrganizationBalanceHistoryRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => BalanceHistoryOutFromJSON(jsonValue));
    }

    /**
     * How the balance has moved, one point per period — the line behind a spending chart.  Choose the period with `interval` and the range with `time_range` or the `when_created` dates. Each point is the balance as it stood at the end of that period.  Requires the `organizations.read` permission. 
     * Get an organization\'s balance over time
     */
    async getOrganizationBalanceHistory(requestParameters: GetOrganizationBalanceHistoryRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<BalanceHistoryOut> {
        const response = await this.getOrganizationBalanceHistoryRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for getOrganizationFeeStats without sending the request
     */
    async getOrganizationFeeStatsRequestOpts(requestParameters: GetOrganizationFeeStatsRequest): Promise<runtime.RequestOpts> {
        if (requestParameters['organizationId'] == null) {
            throw new runtime.RequiredError(
                'organizationId',
                'Required parameter "organizationId" was null or undefined when calling getOrganizationFeeStats().'
            );
        }

        const queryParameters: any = {};

        if (requestParameters['from'] != null) {
            queryParameters['from'] = runtime.serializeDateTime(requestParameters['from'] as any);
        }

        if (requestParameters['to'] != null) {
            queryParameters['to'] = runtime.serializeDateTime(requestParameters['to'] as any);
        }

        if (requestParameters['include'] != null) {
            queryParameters['include'] = requestParameters['include']!.join(runtime.COLLECTION_FORMATS["csv"]);
        }

        if (requestParameters['interval'] != null) {
            queryParameters['interval'] = requestParameters['interval'];
        }

        if (requestParameters['top'] != null) {
            queryParameters['top'] = requestParameters['top'];
        }

        if (requestParameters['groupBy'] != null) {
            queryParameters['group_by'] = requestParameters['groupBy'];
        }

        const headerParameters: runtime.HTTPHeaders = {};

        if (this.configuration && this.configuration.apiKey) {
            headerParameters["x-api-key"] = await this.configuration.apiKey("x-api-key"); // api-key-auth authentication
        }

        if (this.configuration && this.configuration.accessToken) {
            const token = this.configuration.accessToken;
            const tokenString = await token("bearer-auth", []);

            if (tokenString) {
                headerParameters["Authorization"] = `Bearer ${tokenString}`;
            }
        }

        let urlPath = `/organizations/{organizationId}/stats/fees`;
        urlPath = urlPath.replace('{organizationId}', encodeURIComponent(String(requestParameters['organizationId'])));

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * What your organization has spent on fees, in DUAL and in wei.  Ask for `include=breakdown` to split it by one dimension, and `include=series` to get it over time; both are extra work, so the plain total is what you get by default.  You have to be a member of the organization in the path. The figures never quietly widen to the whole network if a token is missing or expired — the request fails instead, so a dashboard cannot show network numbers under your own name.  For network-wide figures, use the matching endpoint under `/public/stats/`.  Requires the `stats.actions.read` permission. 
     * Your fee statistics
     */
    async getOrganizationFeeStatsRaw(requestParameters: GetOrganizationFeeStatsRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<FeesOut>> {
        const requestOptions = await this.getOrganizationFeeStatsRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => FeesOutFromJSON(jsonValue));
    }

    /**
     * What your organization has spent on fees, in DUAL and in wei.  Ask for `include=breakdown` to split it by one dimension, and `include=series` to get it over time; both are extra work, so the plain total is what you get by default.  You have to be a member of the organization in the path. The figures never quietly widen to the whole network if a token is missing or expired — the request fails instead, so a dashboard cannot show network numbers under your own name.  For network-wide figures, use the matching endpoint under `/public/stats/`.  Requires the `stats.actions.read` permission. 
     * Your fee statistics
     */
    async getOrganizationFeeStats(requestParameters: GetOrganizationFeeStatsRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<FeesOut> {
        const response = await this.getOrganizationFeeStatsRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for getPublicActionStats without sending the request
     */
    async getPublicActionStatsRequestOpts(requestParameters: GetPublicActionStatsRequest): Promise<runtime.RequestOpts> {
        const queryParameters: any = {};

        if (requestParameters['from'] != null) {
            queryParameters['from'] = runtime.serializeDateTime(requestParameters['from'] as any);
        }

        if (requestParameters['to'] != null) {
            queryParameters['to'] = runtime.serializeDateTime(requestParameters['to'] as any);
        }

        if (requestParameters['include'] != null) {
            queryParameters['include'] = requestParameters['include']!.join(runtime.COLLECTION_FORMATS["csv"]);
        }

        if (requestParameters['interval'] != null) {
            queryParameters['interval'] = requestParameters['interval'];
        }

        if (requestParameters['top'] != null) {
            queryParameters['top'] = requestParameters['top'];
        }

        if (requestParameters['groupBy'] != null) {
            queryParameters['group_by'] = requestParameters['groupBy'];
        }

        const headerParameters: runtime.HTTPHeaders = {};


        let urlPath = `/public/stats/actions`;

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * How many actions have been run — the headline number behind an activity dashboard.  Ask for `include=breakdown` to split it by one dimension, and `include=series` to get it over time; both are extra work, so the plain total is what you get by default.  These figures cover the whole network and take no sign-in. For your own organization\'s numbers, use the matching endpoint under `/organizations/{organizationId}/stats/`. 
     * Action statistics
     */
    async getPublicActionStatsRaw(requestParameters: GetPublicActionStatsRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<StatsOut>> {
        const requestOptions = await this.getPublicActionStatsRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => StatsOutFromJSON(jsonValue));
    }

    /**
     * How many actions have been run — the headline number behind an activity dashboard.  Ask for `include=breakdown` to split it by one dimension, and `include=series` to get it over time; both are extra work, so the plain total is what you get by default.  These figures cover the whole network and take no sign-in. For your own organization\'s numbers, use the matching endpoint under `/organizations/{organizationId}/stats/`. 
     * Action statistics
     */
    async getPublicActionStats(requestParameters: GetPublicActionStatsRequest = {}, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<StatsOut> {
        const response = await this.getPublicActionStatsRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for getPublicFeeStats without sending the request
     */
    async getPublicFeeStatsRequestOpts(requestParameters: GetPublicFeeStatsRequest): Promise<runtime.RequestOpts> {
        const queryParameters: any = {};

        if (requestParameters['from'] != null) {
            queryParameters['from'] = runtime.serializeDateTime(requestParameters['from'] as any);
        }

        if (requestParameters['to'] != null) {
            queryParameters['to'] = runtime.serializeDateTime(requestParameters['to'] as any);
        }

        if (requestParameters['include'] != null) {
            queryParameters['include'] = requestParameters['include']!.join(runtime.COLLECTION_FORMATS["csv"]);
        }

        if (requestParameters['interval'] != null) {
            queryParameters['interval'] = requestParameters['interval'];
        }

        if (requestParameters['top'] != null) {
            queryParameters['top'] = requestParameters['top'];
        }

        if (requestParameters['groupBy'] != null) {
            queryParameters['group_by'] = requestParameters['groupBy'];
        }

        const headerParameters: runtime.HTTPHeaders = {};


        let urlPath = `/public/stats/fees`;

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * What has been spent on fees, in DUAL and in wei.  Ask for `include=breakdown` to split it by one dimension, and `include=series` to get it over time; both are extra work, so the plain total is what you get by default.  These figures cover the whole network and take no sign-in. For your own organization\'s numbers, use the matching endpoint under `/organizations/{organizationId}/stats/`. 
     * Fee statistics
     */
    async getPublicFeeStatsRaw(requestParameters: GetPublicFeeStatsRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<FeesOut>> {
        const requestOptions = await this.getPublicFeeStatsRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => FeesOutFromJSON(jsonValue));
    }

    /**
     * What has been spent on fees, in DUAL and in wei.  Ask for `include=breakdown` to split it by one dimension, and `include=series` to get it over time; both are extra work, so the plain total is what you get by default.  These figures cover the whole network and take no sign-in. For your own organization\'s numbers, use the matching endpoint under `/organizations/{organizationId}/stats/`. 
     * Fee statistics
     */
    async getPublicFeeStats(requestParameters: GetPublicFeeStatsRequest = {}, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<FeesOut> {
        const response = await this.getPublicFeeStatsRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for getSandboxFaucetStatus without sending the request
     */
    async getSandboxFaucetStatusRequestOpts(requestParameters: GetSandboxFaucetStatusRequest): Promise<runtime.RequestOpts> {
        if (requestParameters['organizationId'] == null) {
            throw new runtime.RequiredError(
                'organizationId',
                'Required parameter "organizationId" was null or undefined when calling getSandboxFaucetStatus().'
            );
        }

        const queryParameters: any = {};

        const headerParameters: runtime.HTTPHeaders = {};

        if (this.configuration && this.configuration.apiKey) {
            headerParameters["x-api-key"] = await this.configuration.apiKey("x-api-key"); // api-key-auth authentication
        }

        if (this.configuration && this.configuration.accessToken) {
            const token = this.configuration.accessToken;
            const tokenString = await token("bearer-auth", []);

            if (tokenString) {
                headerParameters["Authorization"] = `Bearer ${tokenString}`;
            }
        }

        let urlPath = `/organizations/{organizationId}/faucet`;
        urlPath = urlPath.replace('{organizationId}', encodeURIComponent(String(requestParameters['organizationId'])));

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * Returns the fixed grant and the organization\'s weekly eligibility on the sandbox gateway. The faucet is unavailable in production (404), including when a client supplies a sandbox header. Requires `organizations.read` permission and the authenticated organization\'s scope. Organization IDs are shared across platforms. 
     * Get sandbox faucet eligibility
     */
    async getSandboxFaucetStatusRaw(requestParameters: GetSandboxFaucetStatusRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<SandboxFaucetStatus>> {
        const requestOptions = await this.getSandboxFaucetStatusRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => SandboxFaucetStatusFromJSON(jsonValue));
    }

    /**
     * Returns the fixed grant and the organization\'s weekly eligibility on the sandbox gateway. The faucet is unavailable in production (404), including when a client supplies a sandbox header. Requires `organizations.read` permission and the authenticated organization\'s scope. Organization IDs are shared across platforms. 
     * Get sandbox faucet eligibility
     */
    async getSandboxFaucetStatus(requestParameters: GetSandboxFaucetStatusRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<SandboxFaucetStatus> {
        const response = await this.getSandboxFaucetStatusRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for listActionLogs without sending the request
     */
    async listActionLogsRequestOpts(requestParameters: ListActionLogsRequest): Promise<runtime.RequestOpts> {
        const queryParameters: any = {};

        if (requestParameters['id'] != null) {
            queryParameters['id'] = requestParameters['id'];
        }

        if (requestParameters['orgId'] != null) {
            queryParameters['org_id'] = requestParameters['orgId'];
        }

        if (requestParameters['limit'] != null) {
            queryParameters['limit'] = requestParameters['limit'];
        }

        if (requestParameters['autocomplete'] != null) {
            queryParameters['autocomplete'] = requestParameters['autocomplete'];
        }

        if (requestParameters['next'] != null) {
            queryParameters['next'] = requestParameters['next'];
        }

        if (requestParameters['order'] != null) {
            queryParameters['order'] = requestParameters['order'];
        }

        if (requestParameters['sortBy'] != null) {
            queryParameters['sortBy'] = requestParameters['sortBy'];
        }

        if (requestParameters['hash'] != null) {
            queryParameters['hash'] = requestParameters['hash'];
        }

        if (requestParameters['batchId'] != null) {
            queryParameters['batch_id'] = requestParameters['batchId'];
        }

        if (requestParameters['walletId'] != null) {
            queryParameters['wallet_id'] = requestParameters['walletId'];
        }

        if (requestParameters['objectId'] != null) {
            queryParameters['object_id'] = requestParameters['objectId'];
        }

        if (requestParameters['account'] != null) {
            queryParameters['account'] = requestParameters['account'];
        }

        if (requestParameters['status'] != null) {
            queryParameters['status'] = requestParameters['status'];
        }

        if (requestParameters['whenCreated$gt'] != null) {
            queryParameters['when_created[$gt]'] = runtime.serializeDateTime(requestParameters['whenCreated$gt'] as any);
        }

        if (requestParameters['whenCreated$lt'] != null) {
            queryParameters['when_created[$lt]'] = runtime.serializeDateTime(requestParameters['whenCreated$lt'] as any);
        }

        if (requestParameters['whenCreated$gte'] != null) {
            queryParameters['when_created[$gte]'] = runtime.serializeDateTime(requestParameters['whenCreated$gte'] as any);
        }

        if (requestParameters['whenCreated$lte'] != null) {
            queryParameters['when_created[$lte]'] = runtime.serializeDateTime(requestParameters['whenCreated$lte'] as any);
        }

        const headerParameters: runtime.HTTPHeaders = {};

        if (this.configuration && this.configuration.apiKey) {
            headerParameters["x-api-key"] = await this.configuration.apiKey("x-api-key"); // api-key-auth authentication
        }

        if (this.configuration && this.configuration.accessToken) {
            const token = this.configuration.accessToken;
            const tokenString = await token("bearer-auth", []);

            if (tokenString) {
                headerParameters["Authorization"] = `Bearer ${tokenString}`;
            }
        }

        let urlPath = `/ebus/action-logs`;

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * Everything your organization has done, newest first — the audit trail. Each entry records what was done, who signed it, what it affected, what it cost, and which batch settled it.  `status` follows an action to the chain: `pending` while it is waiting to be settled, `completed` once its batch is anchored, `failed` if settling could not be completed.  The answer is scoped to the organization your token or key belongs to, so `org_id` is not needed and changes nothing for an ordinary caller. Use `account`, `wallet_id` or the other filters to narrow it further.  For the whole network, with no sign-in, call `GET /public/action-logs`. 
     * List actions
     */
    async listActionLogsRaw(requestParameters: ListActionLogsRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<ListActionLogsOut>> {
        const requestOptions = await this.listActionLogsRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => ListActionLogsOutFromJSON(jsonValue));
    }

    /**
     * Everything your organization has done, newest first — the audit trail. Each entry records what was done, who signed it, what it affected, what it cost, and which batch settled it.  `status` follows an action to the chain: `pending` while it is waiting to be settled, `completed` once its batch is anchored, `failed` if settling could not be completed.  The answer is scoped to the organization your token or key belongs to, so `org_id` is not needed and changes nothing for an ordinary caller. Use `account`, `wallet_id` or the other filters to narrow it further.  For the whole network, with no sign-in, call `GET /public/action-logs`. 
     * List actions
     */
    async listActionLogs(requestParameters: ListActionLogsRequest = {}, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<ListActionLogsOut> {
        const response = await this.listActionLogsRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for listActionLogsPublic without sending the request
     */
    async listActionLogsPublicRequestOpts(requestParameters: ListActionLogsPublicRequest): Promise<runtime.RequestOpts> {
        const queryParameters: any = {};

        if (requestParameters['id'] != null) {
            queryParameters['id'] = requestParameters['id'];
        }

        if (requestParameters['limit'] != null) {
            queryParameters['limit'] = requestParameters['limit'];
        }

        if (requestParameters['autocomplete'] != null) {
            queryParameters['autocomplete'] = requestParameters['autocomplete'];
        }

        if (requestParameters['next'] != null) {
            queryParameters['next'] = requestParameters['next'];
        }

        if (requestParameters['order'] != null) {
            queryParameters['order'] = requestParameters['order'];
        }

        if (requestParameters['sortBy'] != null) {
            queryParameters['sortBy'] = requestParameters['sortBy'];
        }

        if (requestParameters['hash'] != null) {
            queryParameters['hash'] = requestParameters['hash'];
        }

        if (requestParameters['batchId'] != null) {
            queryParameters['batch_id'] = requestParameters['batchId'];
        }

        if (requestParameters['walletId'] != null) {
            queryParameters['wallet_id'] = requestParameters['walletId'];
        }

        if (requestParameters['objectId'] != null) {
            queryParameters['object_id'] = requestParameters['objectId'];
        }

        if (requestParameters['account'] != null) {
            queryParameters['account'] = requestParameters['account'];
        }

        if (requestParameters['status'] != null) {
            queryParameters['status'] = requestParameters['status'];
        }

        if (requestParameters['whenCreated$gt'] != null) {
            queryParameters['when_created[$gt]'] = runtime.serializeDateTime(requestParameters['whenCreated$gt'] as any);
        }

        if (requestParameters['whenCreated$lt'] != null) {
            queryParameters['when_created[$lt]'] = runtime.serializeDateTime(requestParameters['whenCreated$lt'] as any);
        }

        if (requestParameters['whenCreated$gte'] != null) {
            queryParameters['when_created[$gte]'] = runtime.serializeDateTime(requestParameters['whenCreated$gte'] as any);
        }

        if (requestParameters['whenCreated$lte'] != null) {
            queryParameters['when_created[$lte]'] = runtime.serializeDateTime(requestParameters['whenCreated$lte'] as any);
        }

        const headerParameters: runtime.HTTPHeaders = {};


        let urlPath = `/public/action-logs`;

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * Everything the network has done, newest first — the audit trail behind a public explorer. Each entry records what was done, who signed it, what it affected, what it cost, and which batch settled it.  `status` follows an action to the chain: `pending` while it is waiting to be settled, `completed` once its batch is anchored, `failed` if settling could not be completed.  This is the whole network, and it has no organization filter. To read the actions of one organization, sign in and call `GET /ebus/action-logs` instead; that endpoint answers for the organization your token belongs to.  Open to everyone. No sign-in needed. 
     * List public actions
     */
    async listActionLogsPublicRaw(requestParameters: ListActionLogsPublicRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<ListActionLogsOut>> {
        const requestOptions = await this.listActionLogsPublicRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => ListActionLogsOutFromJSON(jsonValue));
    }

    /**
     * Everything the network has done, newest first — the audit trail behind a public explorer. Each entry records what was done, who signed it, what it affected, what it cost, and which batch settled it.  `status` follows an action to the chain: `pending` while it is waiting to be settled, `completed` once its batch is anchored, `failed` if settling could not be completed.  This is the whole network, and it has no organization filter. To read the actions of one organization, sign in and call `GET /ebus/action-logs` instead; that endpoint answers for the organization your token belongs to.  Open to everyone. No sign-in needed. 
     * List public actions
     */
    async listActionLogsPublic(requestParameters: ListActionLogsPublicRequest = {}, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<ListActionLogsOut> {
        const response = await this.listActionLogsPublicRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for listOrganizationPayments without sending the request
     */
    async listOrganizationPaymentsRequestOpts(requestParameters: ListOrganizationPaymentsRequest): Promise<runtime.RequestOpts> {
        if (requestParameters['organizationId'] == null) {
            throw new runtime.RequiredError(
                'organizationId',
                'Required parameter "organizationId" was null or undefined when calling listOrganizationPayments().'
            );
        }

        const queryParameters: any = {};

        if (requestParameters['limit'] != null) {
            queryParameters['limit'] = requestParameters['limit'];
        }

        if (requestParameters['next'] != null) {
            queryParameters['next'] = requestParameters['next'];
        }

        if (requestParameters['order'] != null) {
            queryParameters['order'] = requestParameters['order'];
        }

        if (requestParameters['type'] != null) {
            queryParameters['type'] = requestParameters['type'];
        }

        if (requestParameters['whenCreated$gt'] != null) {
            queryParameters['when_created[$gt]'] = runtime.serializeDateTime(requestParameters['whenCreated$gt'] as any);
        }

        if (requestParameters['whenCreated$lt'] != null) {
            queryParameters['when_created[$lt]'] = runtime.serializeDateTime(requestParameters['whenCreated$lt'] as any);
        }

        if (requestParameters['whenCreated$gte'] != null) {
            queryParameters['when_created[$gte]'] = runtime.serializeDateTime(requestParameters['whenCreated$gte'] as any);
        }

        if (requestParameters['whenCreated$lte'] != null) {
            queryParameters['when_created[$lte]'] = runtime.serializeDateTime(requestParameters['whenCreated$lte'] as any);
        }

        const headerParameters: runtime.HTTPHeaders = {};

        if (this.configuration && this.configuration.apiKey) {
            headerParameters["x-api-key"] = await this.configuration.apiKey("x-api-key"); // api-key-auth authentication
        }

        if (this.configuration && this.configuration.accessToken) {
            const token = this.configuration.accessToken;
            const tokenString = await token("bearer-auth", []);

            if (tokenString) {
                headerParameters["Authorization"] = `Bearer ${tokenString}`;
            }
        }

        let urlPath = `/organizations/{organizationId}/payments`;
        urlPath = urlPath.replace('{organizationId}', encodeURIComponent(String(requestParameters['organizationId'])));

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * Every balance change from a payment, newest first: chain deposits, card top-ups and sandbox faucet credits, and chargebacks as negative amounts.  Fees and other deductions are in the balance history.  Requires the `organizations.read` permission. 
     * List an organization\'s payments
     */
    async listOrganizationPaymentsRaw(requestParameters: ListOrganizationPaymentsRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<ListPaymentsOut>> {
        const requestOptions = await this.listOrganizationPaymentsRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => ListPaymentsOutFromJSON(jsonValue));
    }

    /**
     * Every balance change from a payment, newest first: chain deposits, card top-ups and sandbox faucet credits, and chargebacks as negative amounts.  Fees and other deductions are in the balance history.  Requires the `organizations.read` permission. 
     * List an organization\'s payments
     */
    async listOrganizationPayments(requestParameters: ListOrganizationPaymentsRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<ListPaymentsOut> {
        const response = await this.listOrganizationPaymentsRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for listPayments without sending the request
     */
    async listPaymentsRequestOpts(requestParameters: ListPaymentsRequest): Promise<runtime.RequestOpts> {
        const queryParameters: any = {};

        if (requestParameters['orgId'] != null) {
            queryParameters['org_id'] = requestParameters['orgId'];
        }

        if (requestParameters['limit'] != null) {
            queryParameters['limit'] = requestParameters['limit'];
        }

        if (requestParameters['next'] != null) {
            queryParameters['next'] = requestParameters['next'];
        }

        if (requestParameters['order'] != null) {
            queryParameters['order'] = requestParameters['order'];
        }

        if (requestParameters['type'] != null) {
            queryParameters['type'] = requestParameters['type'];
        }

        if (requestParameters['whenCreated$gt'] != null) {
            queryParameters['when_created[$gt]'] = runtime.serializeDateTime(requestParameters['whenCreated$gt'] as any);
        }

        if (requestParameters['whenCreated$lt'] != null) {
            queryParameters['when_created[$lt]'] = runtime.serializeDateTime(requestParameters['whenCreated$lt'] as any);
        }

        if (requestParameters['whenCreated$gte'] != null) {
            queryParameters['when_created[$gte]'] = runtime.serializeDateTime(requestParameters['whenCreated$gte'] as any);
        }

        if (requestParameters['whenCreated$lte'] != null) {
            queryParameters['when_created[$lte]'] = runtime.serializeDateTime(requestParameters['whenCreated$lte'] as any);
        }

        const headerParameters: runtime.HTTPHeaders = {};

        if (this.configuration && this.configuration.accessToken) {
            const token = this.configuration.accessToken;
            const tokenString = await token("bearer-auth", []);

            if (tokenString) {
                headerParameters["Authorization"] = `Bearer ${tokenString}`;
            }
        }

        let urlPath = `/payments`;

        return {
            path: urlPath,
            method: 'GET',
            headers: headerParameters,
            query: queryParameters,
        };
    }

    /**
     * Operators only: payments across organizations.  Every balance change from a payment, newest first: chain deposits, card top-ups and sandbox faucet credits, and chargebacks as negative amounts. Narrow to one organization with `org_id`. 
     * List payments
     */
    async listPaymentsRaw(requestParameters: ListPaymentsRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<ListPaymentsOut>> {
        const requestOptions = await this.listPaymentsRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => ListPaymentsOutFromJSON(jsonValue));
    }

    /**
     * Operators only: payments across organizations.  Every balance change from a payment, newest first: chain deposits, card top-ups and sandbox faucet credits, and chargebacks as negative amounts. Narrow to one organization with `org_id`. 
     * List payments
     */
    async listPayments(requestParameters: ListPaymentsRequest = {}, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<ListPaymentsOut> {
        const response = await this.listPaymentsRaw(requestParameters, initOverrides);
        return await response.value();
    }

    /**
     * Creates request options for prepareAction without sending the request
     */
    async prepareActionRequestOpts(requestParameters: PrepareActionRequest): Promise<runtime.RequestOpts> {
        if (requestParameters['prepareExecuteRequest'] == null) {
            throw new runtime.RequiredError(
                'prepareExecuteRequest',
                'Required parameter "prepareExecuteRequest" was null or undefined when calling prepareAction().'
            );
        }

        const queryParameters: any = {};

        const headerParameters: runtime.HTTPHeaders = {};

        headerParameters['Content-Type'] = 'application/json';

        if (this.configuration && this.configuration.apiKey) {
            headerParameters["x-api-key"] = await this.configuration.apiKey("x-api-key"); // api-key-auth authentication
        }

        if (this.configuration && this.configuration.accessToken) {
            const token = this.configuration.accessToken;
            const tokenString = await token("bearer-auth", []);

            if (tokenString) {
                headerParameters["Authorization"] = `Bearer ${tokenString}`;
            }
        }

        let urlPath = `/ebus/prepare`;

        return {
            path: urlPath,
            method: 'POST',
            headers: headerParameters,
            query: queryParameters,
            body: PrepareExecuteRequestToJSON(requestParameters['prepareExecuteRequest']),
        };
    }

    /**
     * Describe the action you want to take, and get back exactly what needs to be signed: the objects it names with their current nonces (`refs`), the `salt` and `deadline` it is signed with, and the challenge.  Signing the wrong bytes is the most common way an integration goes wrong, so this endpoint removes the guesswork: whatever it hands you is what the server will check against when you send the action.  ```js const { refs, salt, deadline, challenge, action } = await prepare({ action: { mint: { template_id, num: 1 } } }); const assertion = await navigator.credentials.get({   publicKey: { challenge: base64urlToBytes(challenge) }, }); await execute({ action, refs, salt, deadline, auth: { type: \'webauthn\', /_* … *_/ } }); ```  Preparing changes nothing and costs nothing. It reserves nothing and holds nothing open, so a prepared action you never send simply evaporates after its `deadline`. If one of the named objects changes in between, the action is refused with `409`: prepare again. Actions on other objects do not get in the way.  Send the returned `action`: for `set_attributes` and `delete_attributes` it can carry salts and an `expected_object_nonce` that the service filled in, and the challenge covers them.  With an API key, send the action with `refs`, `salt` and `deadline` to `POST /ebus/execute` without `auth`; the server signs for the key\'s wallet, and a repeat of that request cannot run the action twice.  Requires the `ebus.actions.create` permission. 
     * Prepare an action for signing
     */
    async prepareActionRaw(requestParameters: PrepareActionRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<runtime.ApiResponse<PrepareExecuteOut>> {
        const requestOptions = await this.prepareActionRequestOpts(requestParameters);
        const response = await this.request(requestOptions, initOverrides);

        return new runtime.JSONApiResponse(response, (jsonValue) => PrepareExecuteOutFromJSON(jsonValue));
    }

    /**
     * Describe the action you want to take, and get back exactly what needs to be signed: the objects it names with their current nonces (`refs`), the `salt` and `deadline` it is signed with, and the challenge.  Signing the wrong bytes is the most common way an integration goes wrong, so this endpoint removes the guesswork: whatever it hands you is what the server will check against when you send the action.  ```js const { refs, salt, deadline, challenge, action } = await prepare({ action: { mint: { template_id, num: 1 } } }); const assertion = await navigator.credentials.get({   publicKey: { challenge: base64urlToBytes(challenge) }, }); await execute({ action, refs, salt, deadline, auth: { type: \'webauthn\', /_* … *_/ } }); ```  Preparing changes nothing and costs nothing. It reserves nothing and holds nothing open, so a prepared action you never send simply evaporates after its `deadline`. If one of the named objects changes in between, the action is refused with `409`: prepare again. Actions on other objects do not get in the way.  Send the returned `action`: for `set_attributes` and `delete_attributes` it can carry salts and an `expected_object_nonce` that the service filled in, and the challenge covers them.  With an API key, send the action with `refs`, `salt` and `deadline` to `POST /ebus/execute` without `auth`; the server signs for the key\'s wallet, and a repeat of that request cannot run the action twice.  Requires the `ebus.actions.create` permission. 
     * Prepare an action for signing
     */
    async prepareAction(requestParameters: PrepareActionRequest, initOverrides?: RequestInit | runtime.InitOverrideFunction): Promise<PrepareExecuteOut> {
        const response = await this.prepareActionRaw(requestParameters, initOverrides);
        return await response.value();
    }

}

/**
 * @export
 */
export const GetOrganizationActionStatsIncludeEnum = {
    Breakdown: 'breakdown',
    Series: 'series',
} as const;
export type GetOrganizationActionStatsIncludeEnum = typeof GetOrganizationActionStatsIncludeEnum[keyof typeof GetOrganizationActionStatsIncludeEnum];
/**
 * @export
 */
export const GetOrganizationActionStatsIntervalEnum = {
    Hour: 'hour',
    Day: 'day',
    Week: 'week',
    Month: 'month',
    Year: 'year',
} as const;
export type GetOrganizationActionStatsIntervalEnum = typeof GetOrganizationActionStatsIntervalEnum[keyof typeof GetOrganizationActionStatsIntervalEnum];
/**
 * @export
 */
export const GetOrganizationActionStatsGroupByEnum = {
    Action: 'action',
    Status: 'status',
} as const;
export type GetOrganizationActionStatsGroupByEnum = typeof GetOrganizationActionStatsGroupByEnum[keyof typeof GetOrganizationActionStatsGroupByEnum];
/**
 * @export
 */
export const GetOrganizationBalanceHistoryIntervalEnum = {
    Hour: 'hour',
    Day: 'day',
    Week: 'week',
    Month: 'month',
    Year: 'year',
} as const;
export type GetOrganizationBalanceHistoryIntervalEnum = typeof GetOrganizationBalanceHistoryIntervalEnum[keyof typeof GetOrganizationBalanceHistoryIntervalEnum];
/**
 * @export
 */
export const GetOrganizationBalanceHistoryTimeRangeEnum = {
    All: 'all',
    Today: 'today',
    Week: 'week',
    Month: 'month',
    Year: 'year',
} as const;
export type GetOrganizationBalanceHistoryTimeRangeEnum = typeof GetOrganizationBalanceHistoryTimeRangeEnum[keyof typeof GetOrganizationBalanceHistoryTimeRangeEnum];
/**
 * @export
 */
export const GetOrganizationFeeStatsIncludeEnum = {
    Breakdown: 'breakdown',
    Series: 'series',
} as const;
export type GetOrganizationFeeStatsIncludeEnum = typeof GetOrganizationFeeStatsIncludeEnum[keyof typeof GetOrganizationFeeStatsIncludeEnum];
/**
 * @export
 */
export const GetOrganizationFeeStatsIntervalEnum = {
    Hour: 'hour',
    Day: 'day',
    Week: 'week',
    Month: 'month',
    Year: 'year',
} as const;
export type GetOrganizationFeeStatsIntervalEnum = typeof GetOrganizationFeeStatsIntervalEnum[keyof typeof GetOrganizationFeeStatsIntervalEnum];
/**
 * @export
 */
export const GetOrganizationFeeStatsGroupByEnum = {
    Action: 'action',
} as const;
export type GetOrganizationFeeStatsGroupByEnum = typeof GetOrganizationFeeStatsGroupByEnum[keyof typeof GetOrganizationFeeStatsGroupByEnum];
/**
 * @export
 */
export const GetPublicActionStatsIncludeEnum = {
    Breakdown: 'breakdown',
    Series: 'series',
} as const;
export type GetPublicActionStatsIncludeEnum = typeof GetPublicActionStatsIncludeEnum[keyof typeof GetPublicActionStatsIncludeEnum];
/**
 * @export
 */
export const GetPublicActionStatsIntervalEnum = {
    Hour: 'hour',
    Day: 'day',
    Week: 'week',
    Month: 'month',
    Year: 'year',
} as const;
export type GetPublicActionStatsIntervalEnum = typeof GetPublicActionStatsIntervalEnum[keyof typeof GetPublicActionStatsIntervalEnum];
/**
 * @export
 */
export const GetPublicActionStatsGroupByEnum = {
    Action: 'action',
    Status: 'status',
} as const;
export type GetPublicActionStatsGroupByEnum = typeof GetPublicActionStatsGroupByEnum[keyof typeof GetPublicActionStatsGroupByEnum];
/**
 * @export
 */
export const GetPublicFeeStatsIncludeEnum = {
    Breakdown: 'breakdown',
    Series: 'series',
} as const;
export type GetPublicFeeStatsIncludeEnum = typeof GetPublicFeeStatsIncludeEnum[keyof typeof GetPublicFeeStatsIncludeEnum];
/**
 * @export
 */
export const GetPublicFeeStatsIntervalEnum = {
    Hour: 'hour',
    Day: 'day',
    Week: 'week',
    Month: 'month',
    Year: 'year',
} as const;
export type GetPublicFeeStatsIntervalEnum = typeof GetPublicFeeStatsIntervalEnum[keyof typeof GetPublicFeeStatsIntervalEnum];
/**
 * @export
 */
export const GetPublicFeeStatsGroupByEnum = {
    Action: 'action',
} as const;
export type GetPublicFeeStatsGroupByEnum = typeof GetPublicFeeStatsGroupByEnum[keyof typeof GetPublicFeeStatsGroupByEnum];
/**
 * @export
 */
export const ListActionLogsOrderEnum = {
    Asc: 'asc',
    Desc: 'desc',
} as const;
export type ListActionLogsOrderEnum = typeof ListActionLogsOrderEnum[keyof typeof ListActionLogsOrderEnum];
/**
 * @export
 */
export const ListActionLogsPublicOrderEnum = {
    Asc: 'asc',
    Desc: 'desc',
} as const;
export type ListActionLogsPublicOrderEnum = typeof ListActionLogsPublicOrderEnum[keyof typeof ListActionLogsPublicOrderEnum];
/**
 * @export
 */
export const ListOrganizationPaymentsOrderEnum = {
    Asc: 'asc',
    Desc: 'desc',
} as const;
export type ListOrganizationPaymentsOrderEnum = typeof ListOrganizationPaymentsOrderEnum[keyof typeof ListOrganizationPaymentsOrderEnum];
/**
 * @export
 */
export const ListPaymentsOrderEnum = {
    Asc: 'asc',
    Desc: 'desc',
} as const;
export type ListPaymentsOrderEnum = typeof ListPaymentsOrderEnum[keyof typeof ListPaymentsOrderEnum];
