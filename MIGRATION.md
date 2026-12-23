# Migrating citizen 1.x applications to 2.x

citizen 2.x replaces host-selected JSON files with a project-root JavaScript
configuration module and an optional project environment. The established
`citizen` namespace remains intact, and typed application configuration can
remain alongside it.

The default template literal engine also escapes HTML data by default. Audit
view composition and trusted markup as described in step 7 below.

| 1.x | 2.x |
| --- | --- |
| Node.js 16 or newer | Node.js 22 or newer |
| `app/config/*.json` | Project-root `citizen.config.js` |
| Hostname-selected config files | One config module per project/deployment |
| Secrets mixed into JSON config | Project `.env`, process environment, or secret files |
| `app.config.citizen.forms` | `app.config.citizen.forms` |
| Typed application config such as `app.config.db` | Typed application config such as `app.config.db` |
| citizen settings passed to `app.start()` | `citizen` in `citizen.config.js` |
| Application settings passed to `app.start()` | Still supported as optional application overrides |
| Raw `${…}` output in HTML template literal views | Escaped `${…}` data; `${{…}}` for trusted markup |
| Includes reading the caller's `context.local` or other built-in directives | Pass inputs through route parameters or custom context properties |
| Ignored query strings | Decoded `params.query`, separate from path-only `params.url`, with first-value selection matching `URLSearchParams.get()` |
| Query-bearing request-cache keys | Origin plus pathname; queries do not vary cache keys or eligibility |
| Executable `ctzn_inspect` expressions | Restricted property selectors |

Controller and action configuration remains a typed object and continues to
override citizen settings for an individual request.

## 1. Prepare the project

Create a migration branch and verify that the application runs on its current
citizen version. Preserve every legacy config file until the migrated
application has been tested.

Update the runtime declaration and dependency:

```json
{
  "engines": {
    "node": ">=22.0.0"
  }
}
```

```bash
npm install citizen@2
```

Inventory configuration sources and consumers:

```bash
find app/config -type f -name '*.json' -print
rg -n "app\.start\(|config\.citizen|app\.config|params\.config" app
```

Search for aliases, destructuring, computed properties, templates, and
deployment scripts as well; simple member-expression searches will not find
every use.

## 2. Convert JSON to the config module

Given a 1.x file such as:

```json
{
  "host": "dev.example",
  "citizen": {
    "mode": "development",
    "http": {
      "port": 8080
    },
    "forms": {
      "maxPayloadSize": 1048576
    }
  },
  "db": {
    "max": 10,
    "password": "secret",
    "port": 5432,
    "server": "localhost"
  }
}
```

create a project-root module that preserves the typed, non-secret settings:

```js
// citizen.config.js
export default {
  citizen: {
    forms: {
      maxPayloadSize: 1048576
    },
    http: {
      port: 8080
    },
    mode: 'development'
  },
  db: {
    max: 10,
    port: 5432,
    server: process.env.DB_SERVER || 'localhost'
  }
}
```

Move secrets and values genuinely supplied by the deployment environment out
of the committed module:

```bash
# .env
DB_PASSWORD=secret
DB_SERVER=localhost
```

Read secrets directly where they are consumed so they are not published
through `app.config`:

```js
const connection = connect({
  ...app.config.db,
  password: process.env.DB_PASSWORD
})
```

citizen loads `.env` before importing `citizen.config.js`, so the module may
read deployment values. Environment values remain strings; convert and validate
only values that genuinely cross that boundary. Stable numbers, booleans,
arrays, and objects should remain typed values in the module.

The legacy `host` selector has no replacement. Select the applicable settings
for the deployment or use explicit environment inputs where a value truly
varies.

## 3. Review `app.start()` options

citizen settings must be available before controllers, models, views, and
directories are loaded. Move any `citizen` object passed at startup into
`citizen.config.js`:

```js
// 1.x
app.start({
  citizen: {
    http: { port: 8080 }
  },
  db: {
    max: 20
  }
})
```

```js
// 2.x citizen.config.js
export default {
  citizen: {
    http: { port: 8080 }
  },
  db: {
    max: 10,
    port: 5432
  }
}
```

Application-only startup overrides remain supported:

```js
app.start({
  db: {
    max: 20
  }
})
```

`app.start()` options must be a plain object and cannot contain `citizen`.
They extend application settings from the config module and become publicly
available through `app.config`, so do not pass secrets. Prefer the config module
when application modules need a setting before `app.start()` runs.

## 4. Keep config references namespaced

The runtime paths from 1.x remain valid:

```js
app.config.citizen.forms.maxPayloadSize
params.config.citizen.forms.enabled
config.citizen.mode
app.config.db.port
```

Do not flatten citizen paths. Application properties remain at the top level,
so an application-owned `forms` object cannot collide with
`app.config.citizen.forms`.

Controller and action config remains relative to the citizen namespace:

```js
export const config = {
  controller: {
    contentTypes: ['application/json']
  },
  submit: {
    forms: {
      maxPayloadSize: 1000000
    }
  }
}
```

## 5. Review global CORS

Move a legacy global `citizen.cors` object under `citizen` in the root module.
Controller and action policies extend that baseline:

```js
// citizen.config.js
export default {
  citizen: {
    cors: {
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Origin': process.env.CORS_ALLOW_ORIGIN
    }
  }
}
```

```js
// route controller
export const config = {
  submit: {
    cors: {
      'Access-Control-Allow-Methods': 'OPTIONS, POST'
    }
  },
  private: {
    cors: false
  }
}
```

If an environment value such as `CORS_ALLOW_ORIGIN` is required, validate it in
the config module or deployment configuration. Retest preflight, credentialed,
and disallowed requests after consolidating repeated controller policies.

## 6. Use the project-root convention

Run from the project root so citizen finds `<cwd>/app`, `.env`, and
`citizen.config.js`. A process that must start elsewhere can set
`CITIZEN_APP_PATH` to an absolute app path before importing citizen. This
bootstrap value cannot be placed in `.env` or changed by the config module.

Add `.env` to `.gitignore` and commit a safe `.env.example`. After every old
value has been classified, archive or remove `app/config/*.json`. citizen
deliberately refuses to start while JSON config files remain so an incomplete
migration cannot silently use defaults.

Classify each old value as one of:

- a citizen setting under `citizen` in `citizen.config.js`;
- a typed, non-secret application setting in `citizen.config.js`;
- a deployment input or secret in the environment;
- a controller/action override;
- obsolete and intentionally removed.

## 7. Migrate template literal views

In `text/html` responses from the default engine, ordinary `${expression}`
escapes `&`, `<`, `>`, `"`, and `'`. Keep request and application data in ordinary
interpolations, including error messages and stacks. Null/undefined output is
unchanged, and intermediate templates or JSON inside an ordinary expression
retain their native values; only the final result is escaped.

Audit every expression that produces markup:

- Use `${{local.trustedHtml}}` for HTML already trusted or sanitized by your
  application. Raw output does not sanitize HTML.
- Keep direct top-level references such as `${include._head}` as they are,
  including in the views of [nested includes](README.md#nested-includes).
  Include values remain strings. References inside conditionals, nested
  template literals, or concatenations and controller-chain output need
  explicit raw syntax, for example `${{route.chain.article.output}}`.
- Change layout loops to
  `${{Object.keys(route.chain).map(name => route.chain[name].output).join('')}}`.
- Convert markup concatenation into a nested template whose data is escaped:
  ``${{cookie.username ? `<p>Welcome, ${cookie.username}</p>` : '<a href="/login">Login</a>'}}``.
  Direct helper results, ternary strings, and `.join()` separators inside raw
  expressions are emitted raw; do not mechanically mark untrusted
  concatenations as raw.
- Inside raw expressions, untagged nested templates are markup builders, even
  when used as keys or comparison values. Build intermediate data outside the
  raw expression. Ordinary nested interpolations own their final escaping
  boundary. Tagged template strings and substitutions stay native; the
  expression selecting the tag follows normal transformation rules. Raw
  markers within tagged substitutions fail compilation.
- Write `${ {a: 1} }` for an object expression. Adjacent `${{a: 1}}` is now
  interpreted as raw syntax and fails because `a: 1` is not an expression.

Use supported output contexts: HTML text and quoted ordinary attributes.
HTML escaping does not filter URL schemes or protect unquoted attributes,
JavaScript-bearing attributes, or `<script>`/`<style>` content. Prefer
`data-state="${JSON.stringify(local.state)}"` for client-side data. For a JSON
script data block, serialize it in the controller with
`JSON.stringify(state).replaceAll('<', '\\u003c')`, then emit only that serialized
JSON with `${{…}}`. This prevents embedded `</script>` and `<!--` sequences;
the replacement is not a serializer for arbitrary JavaScript or CSS.

View code remains trusted JavaScript; `eval()` and `with` are outside the
escaping protection contract. Plain-text responses normalize raw markers but
do not escape values. JSON/JSONP and third-party engines are unchanged.

Check include controllers for reads of `context.local` and other built-in
directives. Even first-level includes now receive only custom context
properties. For example, a document controller can pass the full document
to its includes while publishing only its title in `local`.

```js
return {
  document,
  local: { title: document.title },
  include: { recipients: '/_recipients' }
}
```

Read `context.document` in the recipients controller. Return custom properties
to pass them to [nested includes](README.md#nested-includes).

Test representative normal and error views, includes, layouts, and cached
responses before deploying. Syntax failures name the view path and never fall
back to an older compiled function or raw source.

## 8. Review query data, caching, and debug selectors

Query strings now reach `params.query`, while `params.url` remains the citizen
path scope. Query names and values are decoded once, stay flat and
case-sensitive, and remain strings; repeated decoded names use their first
value, matching `URLSearchParams.get()`, including an empty first value.
Use `params.route.parsed.searchParams.getAll(name)` when every occurrence is
needed. Path values keep their existing encoding. Review callback handlers and
applications that parsed query strings manually.

Queries do not select framework routing fields. `action`, `direct`, controller
names, `callback`, and `ctzn_*` in a query are ordinary data. Routing, JSONP
callbacks, and per-request debug controls continue to read citizen path params.
String `next` and first-level include targets inherit the original query scope
independently. Nested includes inherit their immediate parent's query scope.
Each target's own query values override inherited query values only.

Action-cache keys use the action's own pathname. Request-cache keys now use the
origin plus pathname, without a query. All query variants, including a bare
trailing `?`, use the same entry and the same eligibility checks. There is no
query-specific bypass or configuration. Queries do not participate in cache
`urlParams` allowlists.

Review each cached route: a hit skips its cached controller, so auth callbacks
and other routes that must act on query values on every request should remain
uncached. A conditional cache directive returned by the controller cannot
prevent a pre-existing cache hit. Put values that distinguish cached output in
the citizen path, or leave that route uncached. Inherited values do not vary a
child action's key. Use `params.route.cacheKey` for exact action clearing
and the origin plus pathname for request clearing.

Object `next` without `params.route` now uses the selected controller/action as
its action-cache key, such as `/article` or `/article/action/edit`, while its
public route fields and inherited data remain intact. These entries are shared
across parent requests. If the output depends on inherited values, express
them in a string `next` target's pathname or leave that action uncached.

Requested actions and explicit `next`/include targets retain their path
allowlist checks, including inherited path parameters. Route-less object
`next` has no own path inputs, so its action-cache allowlist does not check
inherited values. Error handling, including the `exit` policy, is unchanged.
Query names stay outside those checks because they are absent from `params.url`.

Replace executable `ctzn_inspect` expressions with selectors rooted at
`params`, `request`, `response`, or `context`. Dot properties, quoted literal
bracket keys, and nonnegative integer indexes work. Calls, computed expressions,
assignments, optional chaining, parentheses, and prototype-related segments
are rejected before any property reads. Function values can be inspected but
cannot be invoked by a selector. Missing properties retain `undefined`, and
invalid selectors or throwing getters produce fixed diagnostics without
failing the request. Trusted getters can still run during ordinary reads.

The `ctzn_inspect` path value remains URL-encoded. Spaces, double quotes, and
Unicode characters are encoded, and raw backslashes normalize to slashes;
JavaScript string escapes cannot be passed through this URL control. Select
the whole `params.query` map to inspect query keys with spaces or Unicode.

Debug controls remain path-only, and a selector can inspect `params.query`.
Query values cannot enable debug or replace a path selector. Production
suppression and the existing output formatting remain in place.

## 9. Check application hook signatures

Check `app/controllers/hooks/application.js`. The application error hook now
receives `(params, request, response, context, err)`, matching the 1.x scaffold.
The 1.x runtime passed `err` first; if your hook was adapted to that order, move
`err` last, keeping your existing hook body. Hooks that kept the original
scaffold's parameter order already match:

```javascript
export const error = async (params, request, response, context, err) => {
  // Existing error handling
}
```

The application start hook receives only `config`: `start(config)`.

## 10. Review negotiation, bodies, errors, and streaming

Dynamic responses now negotiate against the effective endpoint `contentTypes`.
With the default list, `Accept: */*` selects HTML instead of plain text. Missing,
empty, or whitespace-only Accept also uses the endpoint's first configured type,
so JSON-only actions naturally return JSON. Quality weights, specificity, and client order preserve
explicit preferences such as Axios's JSON-first default. An unavailable preferred
type can fall back to an acceptable offered type; no match becomes 406 unless
application code forces a supported type. Wildcards do not override explicit
quality-zero exclusions. Use bare configured media types; non-q Accept parameters
are ignored and parameter-based variants remain unsupported.

Audit fetch/curl clients that relied on the old plain-text fallback and send an
explicit Accept header where appropriate. A selected stream-only type requires
a stream, a supported bodyless response, or an explicit buffered format override;
an ordinary object does not implicitly become SSE or JSON.

JSON bodies now use strict UTF-8. Remove ASCII-escaping/latin1 workarounds and
send `application/json` with no charset or UTF-8. Malformed JSON/UTF-8 returns 400;
unsupported charsets return 415. Payload limits count bytes, accept an exact fit
and chunked uploads, and reject overflow with 413 before closing the connection.
Existing controller/action `forms.maxPayloadSize` overrides can increase a gateway
limit without loosening other endpoints.

Multipart field names, text values and uploaded filenames now use UTF-8. In
1.0, citizen exposed these as binary strings. If your controller used
`Buffer.from(value, 'latin1').toString('utf8')` to repair multipart text, remove
that conversion and use the value in `params.form` directly. Clients that send
multipart text as Latin-1 must send UTF-8. Keep using
`Buffer.from(file.binary, 'latin1')` for uploaded file contents.

File fields in `params.form` now contain arrays in submission order. Replace
`params.form.upload[filename]` with `params.form.upload?.[0]` for a single-file
input, or iterate over `params.form.upload ?? []` for a multi-file input.
Each entry carries its own filename, so two files named alike can both be read.

`errors: 'exit'` exits only for application errors (500–599); 4xx remains nonfatal
and does not invoke the application error hook. JSON errors now include a body
without a layout, retaining their message/stack diagnostics. Unresolved and
stream-only formats use JSON errors before commit. Error disclosure policy has
not been changed. Errors after commit terminate the response without re-rendering.

To adopt managed streaming, set `citizen.streaming.enabled: true` application-wide
or declare `streaming: { enabled: true }` in controller/action config, and return
a source instead of writing directly. Action settings override controller settings, which override
the application default (`enabled: false`); use `streaming: { enabled: false }`
to opt out. Use the SSE descriptor for event records and remove application SSE
framing/heartbeat timers when adopting it. Forward `request.signal` to upstream
work and release producer resources on
cancellation. Keep fallible authorization/setup before returning the source:
headers flush before the first pull. Managed streams cannot be returned from
includes/later actions or combined with rendering/cache directives. Declared
entry endpoints also bypass Citizen caches for buffered fallbacks. Enabling the
application default applies that lifecycle and cache bypass to every dynamic
endpoint unless it opts out; controllers may still return buffered responses.
SSE heartbeat and initial retry defaults live in `streaming.sse`, with controller,
action, and descriptor overrides. The defaults are `heartbeat: 15000` and
`retry: false` (no initial retry directive); raw streams ignore both options.

Review proxy buffering/compression, cache policy for every dual-format branch,
read timeouts, disconnect propagation, error interception, and upload ceilings.
Request buffering does not need to be disabled merely to stream responses.
Citizen's buffering header is a hint; verify incremental delivery through your
actual deployment. See [Streaming responses](README.md#streaming-responses),
[Streaming behind Nginx](README.md#streaming-behind-nginx), and the
[acceptance test commands](docs/testing-streaming.md).

## 11. Verify

Confirm that no active JSON configuration or startup citizen settings remain:

```bash
find app/config -type f -name '*.json' -print
rg -n -U "app\.start\([\s\S]*?citizen" app
```

Then verify that:

1. `.env` is ignored and `.env.example` contains no secrets.
2. The app starts with and without a local `.env` as appropriate.
3. Deployment environment values remain authoritative over `.env`.
4. Typed citizen and application settings appear under the expected `app.config` paths.
5. `app.start()` application overrides merge without changing `app.config.citizen`.
6. Controller/action overrides, CORS, HTTP/HTTPS, sessions, caching, logs, and watchers behave as expected.
7. The normal test suite and representative endpoint smoke tests pass under Node.js 22.
8. Ordinary view data is escaped, trusted markup composition works, and cached HTML retains the same behavior.
9. Query callbacks, path-only routing and cache identity, cache allowlists and exact clearing, and debug query data behave as documented.

Cases requiring manual review include multiple host configs, computed startup
values, config aliases, dynamic property access, and secret-bearing tracked
files.
