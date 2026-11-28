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
/**
 * Current DUAL market, supply, volume, and historical-extreme metrics.
 * @export
 * @interface NetworkTokenMarketData
 */
export interface NetworkTokenMarketData {
    /**
     * Current DUAL price keyed by lowercase currency code.
     */
    currentPrice?: { [key: string]: number; };
    /**
     * Total value locked in the network, when reported by the market-data source.
     */
    totalValueLocked?: any | null;
    /**
     * Market capitalization divided by total value locked.
     */
    mcapToTvlRatio?: number;
    /**
     * Fully diluted valuation to TVL ratio.
     */
    fdvToTvlRatio?: number;
    /**
     * Return-on-investment data supplied by the market-data source.
     */
    roi?: any | null;
    /**
     * All-time high prices in various currencies.
     */
    ath?: { [key: string]: number; };
    /**
     * All-time high change percentages in various currencies.
     */
    athChangePercentage?: { [key: string]: number; };
    /**
     * All-time high dates in various currencies.
     */
    athDate?: { [key: string]: string; };
    /**
     * All-time low prices in various currencies.
     */
    atl?: { [key: string]: number; };
    /**
     * All-time low change percentages in various currencies.
     */
    atlChangePercentage?: { [key: string]: number; };
    /**
     * All-time low dates in various currencies.
     */
    atlDate?: { [key: string]: string; };
    /**
     * Market capitalization in various currencies.
     */
    marketCap?: { [key: string]: number; };
    /**
     * DUAL's rank among tracked tokens by market capitalization.
     */
    marketCapRank?: number;
    /**
     * Fully diluted valuation in various currencies.
     */
    fullyDilutedValuation?: { [key: string]: number; };
    /**
     * Total trading volume in various currencies.
     */
    totalVolume?: { [key: string]: number; };
    /**
     * Highest price in the last 24 hours in various currencies.
     */
    high24h?: { [key: string]: number; };
    /**
     * Lowest price in the last 24 hours in various currencies.
     */
    low24h?: { [key: string]: number; };
    /**
     * Price change in the last 24 hours.
     */
    priceChange24h?: number;
    /**
     * Price change percentage in the last 24 hours.
     */
    priceChangePercentage24h?: number;
    /**
     * Price change percentage in the last 7 days.
     */
    priceChangePercentage7d?: number;
    /**
     * Price change percentage in the last 14 days.
     */
    priceChangePercentage14d?: number;
    /**
     * Price change percentage in the last 30 days.
     */
    priceChangePercentage30d?: number;
    /**
     * Price change percentage in the last 60 days.
     */
    priceChangePercentage60d?: number;
    /**
     * Price change percentage in the last 200 days.
     */
    priceChangePercentage200d?: number;
    /**
     * Price change percentage in the last year.
     */
    priceChangePercentage1y?: number;
    /**
     * Market cap change in the last 24 hours.
     */
    marketCapChange24h?: number;
    /**
     * Market cap change percentage in the last 24 hours.
     */
    marketCapChangePercentage24h?: number;
    /**
     * Price change in the last 24 hours in various currencies.
     */
    priceChange24hInCurrency?: { [key: string]: number; };
    /**
     * Price change percentage in the last hour in various currencies.
     */
    priceChangePercentage1hInCurrency?: { [key: string]: number; };
    /**
     * Price change percentage in the last 24 hours in various currencies.
     */
    priceChangePercentage24hInCurrency?: { [key: string]: number; };
    /**
     * Price change percentage in the last 7 days in various currencies.
     */
    priceChangePercentage7dInCurrency?: { [key: string]: number; };
    /**
     * Price change percentage in the last 14 days in various currencies.
     */
    priceChangePercentage14dInCurrency?: { [key: string]: number; };
    /**
     * Price change percentage in the last 30 days in various currencies.
     */
    priceChangePercentage30dInCurrency?: { [key: string]: number; };
    /**
     * Price change percentage in the last 60 days in various currencies.
     */
    priceChangePercentage60dInCurrency?: { [key: string]: number; };
    /**
     * Price change percentage in the last 200 days in various currencies.
     */
    priceChangePercentage200dInCurrency?: { [key: string]: number; };
    /**
     * Price change percentage in the last year in various currencies.
     */
    priceChangePercentage1yInCurrency?: { [key: string]: number; };
    /**
     * Market cap change in the last 24 hours in various currencies.
     */
    marketCapChange24hInCurrency?: { [key: string]: number; };
    /**
     * Market cap change percentage in the last 24 hours in various currencies.
     */
    marketCapChangePercentage24hInCurrency?: { [key: string]: number; };
    /**
     * Total supply of the network token.
     */
    totalSupply?: number;
    /**
     * Maximum supply of the network token.
     */
    maxSupply?: number;
    /**
     * Circulating supply of the network token.
     */
    circulatingSupply?: number;
    /**
     * When the market-data source last updated these values.
     */
    lastUpdated?: Date;
}

/**
 * Check if a given object implements the NetworkTokenMarketData interface.
 */
export function instanceOfNetworkTokenMarketData(value: object): value is NetworkTokenMarketData {
    return true;
}

export function NetworkTokenMarketDataFromJSON(json: any): NetworkTokenMarketData {
    return NetworkTokenMarketDataFromJSONTyped(json, false);
}

export function NetworkTokenMarketDataFromJSONTyped(json: any, ignoreDiscriminator: boolean): NetworkTokenMarketData {
    if (json == null) {
        return json;
    }
    return {
        
        'currentPrice': json['current_price'] == null ? undefined : json['current_price'],
        'totalValueLocked': json['total_value_locked'] === undefined ? undefined : json['total_value_locked'] === null ? null : json['total_value_locked'],
        'mcapToTvlRatio': json['mcap_to_tvl_ratio'] == null ? undefined : json['mcap_to_tvl_ratio'],
        'fdvToTvlRatio': json['fdv_to_tvl_ratio'] == null ? undefined : json['fdv_to_tvl_ratio'],
        'roi': json['roi'] === undefined ? undefined : json['roi'] === null ? null : json['roi'],
        'ath': json['ath'] == null ? undefined : json['ath'],
        'athChangePercentage': json['ath_change_percentage'] == null ? undefined : json['ath_change_percentage'],
        'athDate': json['ath_date'] == null ? undefined : json['ath_date'],
        'atl': json['atl'] == null ? undefined : json['atl'],
        'atlChangePercentage': json['atl_change_percentage'] == null ? undefined : json['atl_change_percentage'],
        'atlDate': json['atl_date'] == null ? undefined : json['atl_date'],
        'marketCap': json['market_cap'] == null ? undefined : json['market_cap'],
        'marketCapRank': json['market_cap_rank'] == null ? undefined : json['market_cap_rank'],
        'fullyDilutedValuation': json['fully_diluted_valuation'] == null ? undefined : json['fully_diluted_valuation'],
        'totalVolume': json['total_volume'] == null ? undefined : json['total_volume'],
        'high24h': json['high_24h'] == null ? undefined : json['high_24h'],
        'low24h': json['low_24h'] == null ? undefined : json['low_24h'],
        'priceChange24h': json['price_change_24h'] == null ? undefined : json['price_change_24h'],
        'priceChangePercentage24h': json['price_change_percentage_24h'] == null ? undefined : json['price_change_percentage_24h'],
        'priceChangePercentage7d': json['price_change_percentage_7d'] == null ? undefined : json['price_change_percentage_7d'],
        'priceChangePercentage14d': json['price_change_percentage_14d'] == null ? undefined : json['price_change_percentage_14d'],
        'priceChangePercentage30d': json['price_change_percentage_30d'] == null ? undefined : json['price_change_percentage_30d'],
        'priceChangePercentage60d': json['price_change_percentage_60d'] == null ? undefined : json['price_change_percentage_60d'],
        'priceChangePercentage200d': json['price_change_percentage_200d'] == null ? undefined : json['price_change_percentage_200d'],
        'priceChangePercentage1y': json['price_change_percentage_1y'] == null ? undefined : json['price_change_percentage_1y'],
        'marketCapChange24h': json['market_cap_change_24h'] == null ? undefined : json['market_cap_change_24h'],
        'marketCapChangePercentage24h': json['market_cap_change_percentage_24h'] == null ? undefined : json['market_cap_change_percentage_24h'],
        'priceChange24hInCurrency': json['price_change_24h_in_currency'] == null ? undefined : json['price_change_24h_in_currency'],
        'priceChangePercentage1hInCurrency': json['price_change_percentage_1h_in_currency'] == null ? undefined : json['price_change_percentage_1h_in_currency'],
        'priceChangePercentage24hInCurrency': json['price_change_percentage_24h_in_currency'] == null ? undefined : json['price_change_percentage_24h_in_currency'],
        'priceChangePercentage7dInCurrency': json['price_change_percentage_7d_in_currency'] == null ? undefined : json['price_change_percentage_7d_in_currency'],
        'priceChangePercentage14dInCurrency': json['price_change_percentage_14d_in_currency'] == null ? undefined : json['price_change_percentage_14d_in_currency'],
        'priceChangePercentage30dInCurrency': json['price_change_percentage_30d_in_currency'] == null ? undefined : json['price_change_percentage_30d_in_currency'],
        'priceChangePercentage60dInCurrency': json['price_change_percentage_60d_in_currency'] == null ? undefined : json['price_change_percentage_60d_in_currency'],
        'priceChangePercentage200dInCurrency': json['price_change_percentage_200d_in_currency'] == null ? undefined : json['price_change_percentage_200d_in_currency'],
        'priceChangePercentage1yInCurrency': json['price_change_percentage_1y_in_currency'] == null ? undefined : json['price_change_percentage_1y_in_currency'],
        'marketCapChange24hInCurrency': json['market_cap_change_24h_in_currency'] == null ? undefined : json['market_cap_change_24h_in_currency'],
        'marketCapChangePercentage24hInCurrency': json['market_cap_change_percentage_24h_in_currency'] == null ? undefined : json['market_cap_change_percentage_24h_in_currency'],
        'totalSupply': json['total_supply'] == null ? undefined : json['total_supply'],
        'maxSupply': json['max_supply'] == null ? undefined : json['max_supply'],
        'circulatingSupply': json['circulating_supply'] == null ? undefined : json['circulating_supply'],
        'lastUpdated': json['last_updated'] == null ? undefined : (parseDateTime(json['last_updated'])),
    };
}

export function NetworkTokenMarketDataToJSON(json: any): NetworkTokenMarketData {
    return NetworkTokenMarketDataToJSONTyped(json, false);
}

export function NetworkTokenMarketDataToJSONTyped(value?: NetworkTokenMarketData | null, ignoreDiscriminator: boolean = false): any {
    if (value == null) {
        return value;
    }

    return {
        
        'current_price': value['currentPrice'],
        'total_value_locked': value['totalValueLocked'],
        'mcap_to_tvl_ratio': value['mcapToTvlRatio'],
        'fdv_to_tvl_ratio': value['fdvToTvlRatio'],
        'roi': value['roi'],
        'ath': value['ath'],
        'ath_change_percentage': value['athChangePercentage'],
        'ath_date': value['athDate'],
        'atl': value['atl'],
        'atl_change_percentage': value['atlChangePercentage'],
        'atl_date': value['atlDate'],
        'market_cap': value['marketCap'],
        'market_cap_rank': value['marketCapRank'],
        'fully_diluted_valuation': value['fullyDilutedValuation'],
        'total_volume': value['totalVolume'],
        'high_24h': value['high24h'],
        'low_24h': value['low24h'],
        'price_change_24h': value['priceChange24h'],
        'price_change_percentage_24h': value['priceChangePercentage24h'],
        'price_change_percentage_7d': value['priceChangePercentage7d'],
        'price_change_percentage_14d': value['priceChangePercentage14d'],
        'price_change_percentage_30d': value['priceChangePercentage30d'],
        'price_change_percentage_60d': value['priceChangePercentage60d'],
        'price_change_percentage_200d': value['priceChangePercentage200d'],
        'price_change_percentage_1y': value['priceChangePercentage1y'],
        'market_cap_change_24h': value['marketCapChange24h'],
        'market_cap_change_percentage_24h': value['marketCapChangePercentage24h'],
        'price_change_24h_in_currency': value['priceChange24hInCurrency'],
        'price_change_percentage_1h_in_currency': value['priceChangePercentage1hInCurrency'],
        'price_change_percentage_24h_in_currency': value['priceChangePercentage24hInCurrency'],
        'price_change_percentage_7d_in_currency': value['priceChangePercentage7dInCurrency'],
        'price_change_percentage_14d_in_currency': value['priceChangePercentage14dInCurrency'],
        'price_change_percentage_30d_in_currency': value['priceChangePercentage30dInCurrency'],
        'price_change_percentage_60d_in_currency': value['priceChangePercentage60dInCurrency'],
        'price_change_percentage_200d_in_currency': value['priceChangePercentage200dInCurrency'],
        'price_change_percentage_1y_in_currency': value['priceChangePercentage1yInCurrency'],
        'market_cap_change_24h_in_currency': value['marketCapChange24hInCurrency'],
        'market_cap_change_percentage_24h_in_currency': value['marketCapChangePercentage24hInCurrency'],
        'total_supply': value['totalSupply'],
        'max_supply': value['maxSupply'],
        'circulating_supply': value['circulatingSupply'],
        'last_updated': value['lastUpdated'] == null ? value['lastUpdated'] : serializeDateTime(value['lastUpdated']),
    };
}

