# citizen

citizen is an MVC-based web application framework designed for people interested in quickly building fast, scalable web sites instead of digging around Node's guts or cobbling together a wobbly Jenga tower made out of 50 different packages.

Use citizen as the foundation for a traditional server-side web application, a modular single-page application (SPA), or a RESTful API.

**There were numerous breaking changes in the transition from 0.9.x to 1.0.x.** Please consult the changelog for an itemized list and review this updated documentation thoroughly.


## Benefits

- Convention over configuration, but still flexible
- Zero-configuration server-side routing with SEO-friendly URLs
- Server-side session management
- Key/value store: cache requests, controller actions, objects, and static files
- Simple directives for managing cookies, sessions, redirects, caches, and more
- Powerful code reuse options via includes (components) and chaining
- HTML, JSON, JSONP, and plain text served from the same pattern
- ES module and Node (CommonJS) module support
- Hot module replacement in development mode
- View rendering using template literals or any engine supported by [consolidate](https://github.com/ladjs/consolidate)
- Few direct dependencies

Clearly, this is way more content than any NPM/Github README should contain. I'm working on a site for this documentation.


## Is it production ready?

I use citizen on [my personal site](https://jaysylvester.com) and [originaltrilogy.com](https://originaltrilogy.com). OT.com handles a moderate amount of traffic (a few hundred thousand views each month) on a $30 cloud hosting plan running a single instance of citizen, where the app/process runs for months at a time without crashing. It's very stable.


## Quick Start

These commands will create a new directory for your web app, install citizen, use its scaffolding utility to create the app's skeleton, and start the web server:

```bash
$ mkdir myapp && cd myapp
$ npm install citizen
$ node node_modules/citizen/util/scaffold.js skeleton
$ node app/start.js
```

If everything went well, you'll see confirmation in the console that the web server is running. Go to http://127.0.0.1:3000 in your browser and you'll see a bare index template.

citizen uses [template literals](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals) in its default template engine. You can install [consolidate](https://github.com/ladjs/consolidate), update the [template config](#config-settings), and modify the default view templates accordingly.

For configuration options, see [Configuration](#configuration). For more utilities to help you get started, see [Utilities](#utilities).


<!-- ### Demo App

Check out [model-citizen](https://github.com/jaysylvester/model-citizen), a basic responsive web site built with citizen that demonstrates some of the framework's functionality. -->


### Project Directory Structure

```
.env                  // Local application environment (uncommitted)
.env.example          // Committed environment reference
citizen.config.js     // Typed citizen and application configuration (optional)
package.json
app/
  controllers/
    hooks/            // Application event hooks (optional)
      application.js
      request.js
      response.js
      session.js
    routes/           // Public route controllers
      index.js
  helpers/            // Utility modules (optional)
  models/             // Models (optional)
    index.js
  views/
    error/            // Default error views
      404.html
      500.html
      ENOENT.html
      error.html
    index.html        // Default index view
  start.js
logs/                 // Log files
  access.log
  error.log
web/                  // public static assets
```



### Initializing citizen and starting the web server

Import citizen and start your app:

```js
// app/start.js
import citizen from 'citizen'
    
global.app = citizen
app.start()
```

Run from the terminal:

```bash
$ node app/start.js
```



### Configuration

citizen and application settings share the project-root `citizen.config.js` file. citizen settings belong under `citizen`; other top-level properties belong to the application.

```js
// citizen.config.js
export default {
  citizen: {
    mode: 'development',
    http: {
      port: 8080
    }
  },
  db: {
    host: 'localhost',
    max: 10,
    port: 5432
  }
}
```

citizen maps the exported object directly to `app.config`. In this example, `citizen.http.port` is available as `app.config.citizen.http.port`, while `db.port` is available as `app.config.db.port`.

Project configuration is resolved in this order, from lowest to highest precedence:

1. citizen defaults, with `NODE_ENV` supplying the default `citizen.mode` when present.
2. citizen and application settings exported by `citizen.config.js`.
3. Application settings passed to `app.start()`.

The result is exposed as `app.config`. For each request, citizen copies `app.config` to `params.config`, then applies request configuration in this order:

1. Route controller settings extend `params.config.citizen` for that controller.
2. Controller action settings further extend `params.config.citizen` for that action.

#### Environment

citizen loads the optional project-root `.env` before importing `citizen.config.js`. Its values are available through `process.env`, so the config module can use them where needed:

```bash
# .env
DB_PASSWORD=secret
HTTP_PORT=8080
```

```js
export default {
  citizen: {
    http: {
      port: Number(process.env.HTTP_PORT || 80)
    }
  }
}
```

Values already in the process environment take precedence over `.env`. Keep `.env` out of version control, commit an `.env.example` with safe placeholders, and read secrets directly from `process.env` unless they are intentionally part of the public `app.config` object.

#### Startup configuration

You can also set application configuration at startup through `app.start()`. Startup configuration extends the application settings exported by `citizen.config.js`:

```js
import citizen from 'citizen'

global.app = citizen

app.start({
  db: {
    max: 20
  }
})
```

With the earlier config file, this produces `app.config.db` with `host`, `port`, and the overridden `max` value. Startup configuration cannot contain `citizen` because citizen settings must be resolved before application modules load.

#### Controller configuration

To set custom configuration at the route controller level, export a `config` object (more on route controllers and actions in the [route controllers](#route-controllers) section). The `controller` object applies to every action in that controller; an action-named object applies only to that action and takes precedence.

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

The project config remains available globally as `app.config`. During a request, `params.config` contains a copy of the project config with the applicable controller and action settings; the settings above are available as `params.config.citizen.forms.maxPayloadSize`.

#### Default configuration

citizen begins with the following config, which `citizen.config.js` extends:

```js
{
  citizen: {
    mode               : process.env.NODE_ENV || 'production',
    global             : 'app',
    http: {
      enabled          : true,
      hostname         : '127.0.0.1',
      port             : 80
    },
    https: {
      cert             : '',
      enabled          : false,
      hostname         : '127.0.0.1',
      key              : '',
      pfx              : '',
      port             : 443,
      secureCookies    : true
    },
    connectionQueue    : null,
    templateEngine     : 'templateLiterals',
    compression: {
      enabled          : false,
      force            : false,
      mimeTypes        : [
                          'application/javascript',
                          'application/x-javascript',
                          'application/xml',
                          'application/xml+rss',
                          'image/svg+xml',
                          'text/css',
                          'text/html',
                          'text/javascript',
                          'text/plain',
                          'text/xml'
                          ]
    },
    sessions: {
      enabled          : false,
      lifespan         : 20 // minutes
    },
    layout: {
      controller       : '',
      view             : ''
    },
    includes: {
      maxDepth         : 10
    },
    streaming: {
      enabled          : false,
      sse: {
        heartbeat      : 15000,
        retry          : false
      }
    },
    contentTypes       : [
                          'text/html',
                          'text/plain',
                          'application/json',
                          'application/javascript'
                          ],
    forms: {
      enabled          : true,
      maxPayloadSize   : 524288 // 0.5MB
    },
    cache: {
      application: {
        enabled        : true,
        lifespan       : 15, // minutes
        resetOnAccess  : true,
        encoding       : 'utf-8',
        synchronous    : false
      },
      static: {
        enabled        : false,
        lifespan       : 15, // minutes
        resetOnAccess  : true
      },
      control          : {}
    },
    errors             : 'capture',
    logs: {
      destination      : 'file',
      access           : false, // performance-intensive, opt-in only
      error: {
        client         : true, // 400 errors
        server         : true // 500 errors
      },
      debug            : false,
      maxFileSize      : 10000,
      watcher: {
        interval       : 60000
      }
    },
    development: {
      debug: {
        scope: {
          config       : true,
          context      : true,
          cookie       : true,
          form         : true,
          payload      : true,
          query        : true,
          route        : true,
          session      : true,
          url          : true
        },
        depth          : 4,
        showHidden     : false,
        view           : false
      },
      watcher: {
        custom         : [],
        ignored        : /(^|[/\\])\../, // Ignore dotfiles
        interval       : 100,
        killSession    : false
      }
    },
    urlPath            : '/',
    directories: {
      app              : '<project>/app',
      controllers      : '<project>/app/controllers',
      helpers          : '<project>/app/helpers',
      models           : '<project>/app/models',
      views            : '<project>/app/views',
      logs             : '<project>/logs',
      web              : '<project>/web'
    }
  }
}
```

#### Config settings

`citizen.http` and `citizen.https` also accept options supported by Node's [`http.createServer()`](https://nodejs.org/api/http.html#httpcreateserveroptions-requestlistener) and [`https.createServer()`](https://nodejs.org/api/https.html#httpscreateserveroptions-requestlistener). For HTTPS credentials, provide file paths in `citizen.https.pfx` or in both `citizen.https.key` and `citizen.https.cert`; citizen reads those files only when HTTPS is enabled.

Paths in `citizen.directories`, other than the bootstrap-owned `citizen.directories.app`, may be absolute or relative to the project root. citizen exposes all resolved directory values as absolute paths.

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| `citizen.mode` | String | `NODE_ENV` or `production` | Supported values are `development` and `production`. Development enables verbose logging, URL debugging, and hot module replacement; production enables view caching and quieter output. Unsupported values produce a startup warning and fall back to production; set this explicitly in `citizen.config.js` when `NODE_ENV` uses another value such as `test`. |
| `citizen.global` | String | `app` | Global name populated when `app.start()` runs. |
| `citizen.http.enabled` | Boolean | `true` | Starts the HTTP server. |
| `citizen.http.hostname` | String | `127.0.0.1` | HTTP listen hostname; an empty string listens on all available hosts. |
| `citizen.http.port` | Number | `80` | HTTP listen port. |
| `citizen.https.cert` | String | `''` | Certificate file path used with `citizen.https.key`. |
| `citizen.https.enabled` | Boolean | `false` | Starts the HTTPS server. |
| `citizen.https.hostname` | String | `127.0.0.1` | HTTPS listen hostname; an empty string listens on all available hosts. |
| `citizen.https.key` | String | `''` | Private key file path used with `citizen.https.cert`. |
| `citizen.https.pfx` | String | `''` | PFX file path; used instead of a key/certificate pair. |
| `citizen.https.port` | Number | `443` | HTTPS listen port. |
| `citizen.https.secureCookies` | Boolean | `true` | Marks cookies secure on HTTPS requests unless a cookie explicitly opts out. |
| `citizen.connectionQueue` | Number or null | `null` | Server listen backlog passed to Node. |
| `citizen.templateEngine` | String | `templateLiterals` | View engine name. Other engines require `@ladjs/consolidate` and the corresponding engine package. |
| `citizen.compression.enabled` | Boolean | `false` | Enables response compression. |
| `citizen.compression.force` | Boolean or String | `false` | Forces `gzip` or `deflate`, bypassing client negotiation. |
| `citizen.compression.mimeTypes` | Array | Common text formats | MIME types eligible for compression. Replacing this setting replaces the whole array. |
| `citizen.sessions.enabled` | Boolean | `false` | Enables in-memory sessions. |
| `citizen.sessions.lifespan` | Number | `20` | Session lifetime in minutes. |
| `citizen.layout.controller` | String | `''` | Default layout controller. |
| `citizen.layout.view` | String | `''` | Default layout view. |
| `citizen.includes.maxDepth` | Number | `10` | Maximum number of include levels citizen resolves on one branch. Set a positive integer in `citizen.config.js`. |
| `citizen.streaming.enabled` | Boolean | `false` | Enables managed streaming. |
| `citizen.streaming.sse.heartbeat` | Number or false | `15000` | Idle SSE heartbeat interval in milliseconds; `false` disables heartbeats. |
| `citizen.streaming.sse.retry` | Number or false | `false` | Initial SSE reconnect interval in milliseconds; `false` omits the directive. |
| `citizen.contentTypes` | Array | HTML, text, JSON, JavaScript | Response formats allowed during content negotiation. |
| `citizen.forms.enabled` | Boolean | `true` | Enables citizen's request payload parsing. |
| `citizen.forms.maxPayloadSize` | Number | `524288` | Maximum parsed payload size in bytes. |
| `citizen.cache.application.enabled` | Boolean | `true` | Enables application object and controller-result caching. |
| `citizen.cache.application.encoding` | String | `utf-8` | Encoding for files read into application cache. |
| `citizen.cache.application.lifespan` | Number | `15` | Application cache lifetime in minutes. |
| `citizen.cache.application.resetOnAccess` | Boolean | `true` | Extends cache lifetime when an item is read. |
| `citizen.cache.application.synchronous` | Boolean | `false` | Uses synchronous file reads when caching files. |
| `citizen.cache.control` | Object | `{}` | Maps static paths or wildcard paths to `Cache-Control` header values. |
| `citizen.cache.static.enabled` | Boolean | `false` | Enables in-memory static file caching. |
| `citizen.cache.static.lifespan` | Number | `15` | Static cache lifetime in minutes. |
| `citizen.cache.static.resetOnAccess` | Boolean | `true` | Extends static cache lifetime when an item is read. |
| `citizen.cors` | Object or false | unset | Optional application-wide CORS headers. Controller/action objects merge with this baseline; `false` disables it for a route. |
| `citizen.errors` | String | `capture` | `capture` attempts recovery; `exit` terminates on application errors (500–599). |
| `citizen.logs.destination` | String | `file` | Sends enabled log categories to files (`file`) or stdout/stderr (`stdio`). |
| `citizen.logs.access` | Boolean | `false` | Enables access logging to the configured destination. |
| `citizen.logs.debug` | Boolean | `false` | Enables debug logging to the configured destination. |
| `citizen.logs.error.client` | Boolean | `true` | Logs 4xx errors to the configured destination. |
| `citizen.logs.error.server` | Boolean | `true` | Logs 5xx errors to the configured destination. |
| `citizen.logs.maxFileSize` | Number | `10000` | Rotates log files at this size in KB; `0` disables rotation. |
| `citizen.logs.watcher.interval` | Number | `60000` | Log watcher polling interval in milliseconds. |
| `citizen.development.debug.depth` | Number | `4` | Object inspection depth for debug output. |
| `citizen.development.debug.scope.*` | Boolean | `true` | Includes the named request scope in debug output. |
| `citizen.development.debug.showHidden` | Boolean | `false` | Includes non-enumerable properties in debug output. |
| `citizen.development.debug.view` | Boolean | `false` | Renders debug output into HTML responses. |
| `citizen.development.watcher.custom` | Array | `[]` | Additional app-relative modules to watch and reassign. |
| `citizen.development.watcher.ignored` | RegExp | dotfiles | Chokidar ignore pattern. |
| `citizen.development.watcher.interval` | Number | `100` | File polling interval in milliseconds. |
| `citizen.development.watcher.killSession` | Boolean | `false` | Clears in-memory sessions after watched changes. |
| `citizen.development.watcher.usePolling` | Boolean | unset | Enables Chokidar polling, useful for Docker bind mounts and filesystems without reliable native events. |
| `citizen.urlPath` | String | `/` | Base URL path when the app is mounted below the host root. |
| `citizen.directories.app` | String | `<project>/app` | Selected absolute app directory; read-only within the config module. |
| `citizen.directories.controllers` | String | `app/controllers` | Controller directory. |
| `citizen.directories.helpers` | String | `app/helpers` | Helper directory. |
| `citizen.directories.logs` | String | `<project>/logs` | Log directory. |
| `citizen.directories.models` | String | `app/models` | Model directory. |
| `citizen.directories.views` | String | `app/views` | View directory. |
| `citizen.directories.web` | String | `<project>/web` | Static web root. |

To start outside the project root, set `CITIZEN_APP_PATH` to the absolute app path before importing citizen. Because this locates the project and its `.env`, set it in the process environment rather than inside `.env`:

```bash
CITIZEN_APP_PATH=/srv/site/app node /srv/site/app/start.js
```

citizen uses [Chokidar](https://www.npmjs.com/package/chokidar) for log rotation and development hot reload. Its watcher objects accept Chokidar options directly:

```js
export default {
  citizen: {
    development: {
      watcher: {
        interval: 500,
        usePolling: true
      }
    }
  }
}
```

This documentation assumes the default global app variable name, `app`. Adjust examples if `citizen.global` is changed.

### citizen exports

<table>
  <tr>
    <td>
      <code>app.start()</code>
    </td>
    <td>
      Starts a citizen web application server.
    </td>
  </tr>
  <tr>
    <td>
      <code>app.config</code>
    </td>
    <td>
      The resolved project configuration, including citizen settings such as <code>app.config.citizen.forms.maxPayloadSize</code> and typed application settings such as <code>app.config.db.port</code>.
    </td>
  </tr>
  <tr>
    <td>
      <code>app.controllers</code><br />
      <code>app.models</code><br />
      <code>app.views</code>
    </td>
    <td>
      It's unlikely you'll need to access controllers and views directly, but referencing <code>app.models</code> instead of importing your models manually benefits from citizen's built-in <a href="#hot-module-replacement">hot module replacement</a>.
    </td>
  </tr>
  <tr>
    <td>
      <code>app.helpers</code>
    </td>
    <td>
      All <a href="#helpers">helper/utility modules</a> placed in <code>app/helpers/</code> are imported into the helpers object.
    </td>
  </tr>
  <tr>
    <td>
      <code>app.cache.set()</code><br />
      <code>app.cache.get()</code><br />
      <code>app.cache.exists()</code><br />
      <code>app.cache.clear()</code>
    </td>
    <td>
      <a href="#object-caching">Application cache</a> and key/value store used internally by citizen, also available for your app.
    </td>
  </tr>
  <tr>
    <td>
      <code>app.log()</code>
    </td>
    <td>
      Basic <a href="#logs">console and file logging</a> used by citizen, exported for your use.
    </td>
  </tr>
</table>



## Routing and URLs

The citizen URL structure determines which route controller and action to fire, passes URL parameters, and makes a bit of room for SEO-friendly content that can double as a unique identifier. The structure looks like this:

```
http://www.site.com/controller/seo-content/action/myAction/param/val/param2/val2
```

For example, let's say your site's base URL is:

```
http://www.cleverna.me
```

The default route controller is `index`, and the default action is `handler()`, so the above is the equivalent of the following:

```
http://www.cleverna.me/index/action/handler
```

If you have an `article` route controller, you'd request it like this:

```
http://www.cleverna.me/article
```

citizen keeps path parameters in `params.url` and traditional query parameters in `params.query`. Both are available to controllers, hooks, and views. For `/article/id/237?id=999&page=2`:

```js
params.url   // { id: '237' }
params.query // { id: '999', page: '2' }
```

Path parameter names may contain letters, numbers, underscores, and dashes, but must start with a letter or underscore. Path values keep their existing encoding: `/article/q/a%20b` supplies `params.url.q === 'a%20b'`.

Query names and values are decoded once and remain strings. `?label=two+words&literal=%2B` supplies `{ label: 'two words', literal: '+' }`. Repeated decoded names use the first value, matching `URLSearchParams.get()`; `?tag=first&tag=last` supplies `{ tag: 'first' }`, and `?tag=&tag=last` supplies `{ tag: '' }`. Empty values and bare flags supply `''`. Names are literal and case-sensitive: dots, brackets, empty names, and names such as `__proto__` stay ordinary own properties rather than becoming nested objects. To read every repeated occurrence, use `params.route.parsed.searchParams.getAll('tag')`.

Routing uses the citizen path exclusively. Queries named `action`, `direct`, `callback`, or `ctzn_*`, and queries named after a controller, are ordinary data in `params.query`; they do not select actions, direct responses, JSONP callbacks, debug controls, or descriptors. `/article/action/edit?action=review` selects `edit()` and supplies `params.query.action === 'review'`.

Query data stays decoded in controllers and views. Ordinary `${query.name}` HTML interpolation escapes it by default; see [HTML escaping and trusted markup](#html-escaping-and-trusted-markup). Query strings do not change cache keys or eligibility; developers decide whether a route is appropriate to cache, as described under [Caching Requests and Controller Actions](#caching-requests-and-controller-actions).

The default controller action is `handler()`, but you can specify alternate actions with the `action` parameter (more on this later):

```
http://www.cleverna.me/article/action/edit
```

citizen also lets you optionally insert relevant content into your URLs, like so:

```
http://www.cleverna.me/article/My-Clever-Article-Title/page/2
```

This SEO content must always follow the controller name and precede any name/value pairs, including the controller action. You can access it generically via `route.descriptor` or within the `url` scope (`url.article` in this case), which means you can use it as a unique identifier (more on URL parameters in the [Route Controllers section](#route-controllers)).

### Reserved words

The URL parameters `action` and `direct` are reserved for the framework, so don't use them for your app.



## MVC Patterns

citizen relies on a simple model-view-controller convention. The article pattern mentioned above might use the following structure:

```
app/
  controllers/
    routes/
      article.js
  models/
    article.js    // Optional, name it whatever you want
  views/
    article.html  // The default view file name should match the controller name
```

At least one route controller is required for a given URL, and a route controller's default view file must share its name. Models are optional.

All views for a given route controller can exist in the `app/views/` directory, or they can be placed in a directory whose name matches that of the controller for cleaner organization:

```
app/
  controllers/
    routes/
      article.js
    models/
      article.js
    views/
      article/
        article.html  // The default view
        edit.html     // Alternate article views
        delete.html
```

More on views in the [Views section](#views).

Models and views are optional and don't necessarily need to be associated with a particular controller. If your route controller is going to pass its output to another controller for further processing and final rendering, you don't need to include a matching view (see the [controller next directive](#controller-chaining)).



### Route Controllers

A citizen route controller is just a JavaScript module. Each route controller requires at least one export to serve as an action for the requested route. The default action should be named `handler()`, which is called by citizen when no action is specified in the URL.

```js
// Default route controller action

export const handler = async (params, request, response, context) => {

  // Do some stuff

  return {
    // Send content and directives to the server
  }
}
```

The citizen server calls `handler()` after it processes the initial request and passes it 4 arguments: a `params` object containing the parameters of the request, the Node.js `request` and `response` objects, and the current request's context.

<table>
  <caption>Properties of the <code>params</code> object</caption>
  <tr>
    <td><code>config</code></td>
    <td>Your app's configuration, including any <a href="#controller-configuration">customizations</a> for the current controller action</td>
  </tr>
  <tr>
    <td><code>route</code></td>
    <td>Details of the requested route, such as the URL and the name of the route controller</td>
  </tr>
  <tr>
    <td><code>url</code></td>
    <td>Citizen name/value parameters from the URL pathname</td>
  </tr>
  <tr>
    <td><code>query</code></td>
    <td>Decoded query string parameters, separate from citizen path parameters</td>
  </tr>
  <tr>
    <td><code>form</code></td>
    <td>Data collected from a POST</td>
  </tr>
  <tr>
    <td><code>payload</code></td>
    <td>The raw request payload</td>
  </tr>
  <tr>
    <td><code>cookie</code></td>
    <td>Cookies sent with the request</td>
  </tr>
  <tr>
    <td><code>session</code></td>
    <td>Session variables, if sessions are enabled</td>
  </tr>
</table>


In addition to having access to these objects within your controller, they are also included in your view context automatically so you can reference them within your view templates as local variables (more details in the <a href="#views">Views section</a>).

For example, based on the previous article URL...

```
http://www.cleverna.me/article/My-Clever-Article-Title/id/237/page/2
```

...you'll have the following `params.url` object passed to your controller:

```js
{
  article: 'My-Clever-Article-Title',
  id: '237',
  page: '2'
}
```

The controller name becomes a property in the URL scope that references the descriptor, which makes it well-suited for use as a unique identifier. It's also available in the `params.route` object as `params.route.descriptor`.

The `context` argument contains any data or directives that have been generated by previous controllers in the chain using their `return` statement.

To return the results of the controller action, include a `return` statement with any data and [directives](#controller-directives) you want to pass to citizen.

Using the above URL parameters, I can retrieve the article content from the model and pass it back to the server:

```js
// article controller

export const handler = async (params) => {
  // Get the article
  const article = await app.models.article.get({
    article: params.url.article,
    page: params.url.page
  })
  const author = await app.models.article.getAuthor({
    author: article.author
  })

  // Any data you want available to the view should be placed in the local directive
  return {
    local: {
      article: article,
      author: author
    }
  }
}
```

Alternate actions can be requested using the `action` URL parameter. For example, maybe we want a different action and view to edit an article:

```js
// http://www.cleverna.me/article/My-Clever-Article-Title/id/237/page/2/action/edit

// article controller

export const handler = async (params) => {
  // Get the article
  const article = await app.models.article.get({
    article: params.url.article,
    page: params.url.page
  })
  const author = await app.models.article.getAuthor({
    author: article.author
  })

  // Return the article for view rendering using the local directive
  return {
    local: {
      article: article,
      author: author
    }
  }
}

export const edit = async (params) => {
  // Get the article
  const article = await app.models.article.get({
    article: params.url.article,
    page: params.url.page
  })

  // Use the /views/article/edit.html view for this action
  return {
    local: {
      article: article
    },
    view: 'edit'
  }
}
```

You place any data you want to pass back to citizen within the `return` statement. All the data you want to render in your view should be passed to citizen within an object called `local`, as shown above. Additional objects can be passed to citizen to set directives that provide instructions to the server (see [Controller Directives](#controller-directives)). You can even add your own objects to the context and pass them from controller to controller (more in the [Controller Chaining section](#controller-chaining).)



### Models

Models are optional modules and their structure is completely up to you. citizen doesn't talk to your models directly; it only stores them in `app.models` for your convenience. You can also import them manually into your controllers if you prefer.

The following function, when placed in `app/models/article.js`, will be accessible in your app via `app.models.article.get()`:

```js
// app.models.article.get()
export const get = async (id) => {

  let article = // do some stuff to retrieve the article from the db using the provided ID, then...

  return article
}
```



### Views

citizen uses [template literals](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals) for view rendering by default. You can install [consolidate.js](https://github.com/tj/consolidate.js) and use any supported template engine. Just update the `templateEngine` config setting accordingly.

In `article.html`, you can reference variables you placed within the `local` object passed into the route controller's return statement. citizen also injects properties from the `params` object into your view context automatically, so you have access to those objects as local variables (such as the `url` scope):

```html
<!-- article.html -->

<!doctype html>
<html>
  <body>
    <main>
      <h1>
        ${local.article.title} — Page ${url.page}
      </h1>
      <h2>${local.author.name}, ${local.article.published}</h2>
      <p>
        ${local.article.summary}
      </p>
      <section>
        ${local.article.text}
      </section>
    </main>
  </body>
</html>
```


#### HTML escaping and trusted markup

The default `templateLiterals` engine HTML-escapes the final value of each
`${expression}` in HTML responses. It escapes `&`, `<`, `>`, `"`, and `'`, so
ordinary data is safe in HTML text and quoted ordinary attribute values.
Expressions keep their native JavaScript behavior: `null` and `undefined`
render as those words, arrays keep their comma-separated string conversion,
and nested templates or JSON building inside an ordinary expression are
escaped only at the final output boundary.

Use `${{expression}}` to emit trusted markup:

```html
<h1>${local.title}</h1>
<section>${{local.trustedHtml}}</section>
<ul>${{local.items.map(item => `<li>${item}</li>`).join('')}}</ul>
```

Inside a raw markup builder, ordinary interpolations in untagged nested
templates still escape their values. The list above preserves the `<li>`
markup and escapes each item. Use `.join('')` to avoid commas between elements.
Strings returned directly by helpers, ternary branches, or concatenations in
a raw expression are emitted raw. Only use raw output for content you trust
or have sanitized in your application. Untagged templates used as lookup keys
or comparison values inside a raw builder are also transformed; build those
values outside it. Tagged templates keep their native strings and substitution
values; the enclosing interpolation determines whether their result is
escaped. The expression selecting the tag follows the normal transformation
rules. Raw markers within a tagged template's substitutions are compilation
errors.

Direct include references such as `${include._head}` at the top level of a
view emit the framework-rendered markup without escaping it again. Includes
used in conditionals, nested templates, or other expressions, and controller
chain output, require explicit raw output; see [Includes](#includes-components)
and [Controller Chaining](#controller-chaining).

Templates remain trusted application JavaScript. HTML escaping does not
sanitize raw HTML, filter URL schemes, or provide JavaScript/CSS escaping.
Unquoted attributes, JavaScript-bearing attributes, `<script>`/`<style>`
content, and name resolution through `eval()` or `with` are outside its
protection contract. Pass client-side data through an ordinary quoted attribute
such as `data-state="${JSON.stringify(local.state)}"`. For a JSON script data
block, serialize in the controller with
`JSON.stringify(state).replaceAll('<', '\\u003c')` and emit only that serialized
value with `${{…}}`; this replacement is appropriate for serialized JSON, not
arbitrary JavaScript or CSS.

`text/plain` responses keep native string output without HTML entities and
accept the same raw syntax. JSON/JSONP and third-party template engines keep
their existing behavior. Invalid template or raw-marker syntax fails
compilation with the view path rather than emitting the source or reusing an
older compiled view. Write `${ {a: 1} }` for ordinary object interpolation;
adjacent `${{` and `}}` delimit explicit raw expressions.


#### Rendering alternate views

By default, the server renders the view whose name matches that of the controller. To render a different view, [use the `view` directive in your return statement](#alternate-views).

All views go in `/app/views`. If a controller has multiple views, you can organize them within a directory named after that controller.

```
app/
  controllers/
    routes/
      article.js
      index.js
  views/
    article/
      article.html  // Default article controller view
      edit.html
    index.html      // Default index controller view
```


#### JSON and JSON-P

You can tell a route controller to return its local variables as JSON or JSON-P by setting the appropriate HTTP `Accept` header in your request, letting the same resource serve both a complete HTML view and JSON for AJAX requests and RESTful APIs.

The article route controller `handler()` action would return:

```json
{
  "article": {
    "title": "My Clever Article Title",
    "summary": "Am I not terribly clever?",
    "text": "This is my article text."
  },
  "author": {
    "name": "John Smith",
    "email": "jsmith@cleverna.me"
  }
}
```

Whatever you've added to the controller's return statement `local` object will be returned.

For JSONP, use `callback` in the URL:

```
http://www.cleverna.me/article/My-Clever-Article-Title/callback/foo
```

Returns:

```js
foo({
  "article": {
    "title": "My Clever Article Title",
    "summary": "Am I not terribly clever?",
    "text": "This is my article text."
  },
  "author": {
    "name": "John Smith",
    "email": "jsmith@cleverna.me"
  }
});
```


### Forcing a Content Type

To force a specific content type for a given request, set `response.contentType` in the route controller to your desired output:

```js
export const handler = async (params, request, response) => {
  // Every request will receive a JSON response regardless of the Accept header
  response.contentType = 'application/json'
}
```

You can force a global response type across all requests within an [event hook](#application-event-hooks).

citizen applies the final `response.contentType` when sending the rendered response. An explicit `Content-Type` header directive is retained if the final format matches `response.contentType` at the time that directive was applied. A different final format replaces that header. If you send the response yourself using `response.write()`, `response.writeHead()`, or `response.end()`, set its header yourself before writing:

```js
response.contentType = 'application/json'
response.setHeader('Content-Type', response.contentType)
response.end(JSON.stringify({ message: 'Hello' }))
```



## Streaming responses

Enable streaming application-wide or on the entry controller or action, then
return a Node Readable or async iterable. Citizen applies accumulated hook/action
headers, cookies, session changes, and redirects before taking ownership of the response. It
handles backpressure, cancellation, source cleanup, and completion hooks.

```js
// app/controllers/routes/export.js
import { open } from 'node:fs/promises'

export const config = {
  controller: { streaming: { enabled: true }, contentTypes: ['text/csv'] }
}

export const handler = async (params, request) => {
  // Authorize and prepare the export before returning its stream.
  const filename = await app.models.exports.prepare(params, { signal: request.signal })
  const file = await open(filename)
  return {
    header: { 'Content-Disposition': 'attachment; filename="export.csv"' },
    stream: file.createReadStream()
  }
}
```

`{ stream: source }` and returning `source` directly are equivalent. Raw sources
yield strings (UTF-8), Buffers, or Uint8Arrays; objects are not serialized. Web
ReadableStreams work through their async-iterator interface. Strings, arrays,
and Buffers are chunks, not sources. Raw mode also supports already-encoded SSE,
NDJSON, and binary downloads without another format adapter.

### Server-sent events

Use the SSE descriptor to let Citizen encode event records and manage keepalive
comments. A dual-format action can branch on the negotiated type:

```js
export const config = {
  handler: {
    streaming: { enabled: true },
    contentTypes: ['application/json', 'text/event-stream']
  }
}

export const handler = async (params, request, response) => {
  if ( response.contentType === undefined ) {
    return {} // Citizen returns 406; avoid unnecessary upstream work.
  }
  const job = await app.models.jobs.prepare(params.url.id, {
    session: params.session,
    signal: request.signal
  })
  if ( response.contentType === 'application/json' ) {
    return { local: await job.snapshot() }
  }
  return {
    stream: {
      format: 'sse',
      source: job.events({ signal: request.signal, after: request.lastEventId }),
      heartbeat: 15000,
      retry: 3000
    }
  }
}
```

The model's `events()` yields records such as
`{ event: 'progress', id: '42', data: { completed: 75 } }`. Supported fields:

| Field | Value and behavior |
| --- | --- |
| `data` | Strings pass through; other JSON-compatible values use `JSON.stringify()`. Multiline and empty strings are supported. |
| `event` | Optional event name; a string without CR/LF. |
| `id` | Optional opaque string without CR/LF/NUL. An empty string clears the reconnect ID. |
| `retry` | Nonnegative safe-integer reconnect interval in milliseconds, including zero. |
| `comment` | String, including multiline text; does not dispatch an event. |

A record must contain at least one supported field. Unknown fields, explicit
undefined data, circular values, and non-string serialization results are errors.
A descriptor's optional `serialize(value)` replaces data serialization and must
return a string. Comment-only, ID-only, and retry-only records are valid controls.

SSE descriptors inherit `heartbeat` and `retry` from `streaming.sse`, resolved
per field from application, controller, and action settings. Explicit descriptor
values take precedence. These options do not affect raw streams.

The `heartbeat` default is 15000 milliseconds; use `false` to disable it or a
positive integer up to 2147483647 to change it. Citizen sends an idle comment
while awaiting the next event, with one outstanding source read and no queued
heartbeat backlog under backpressure. A nonnegative integer `retry` writes an
initial retry control. Its default, `false`, omits that control and leaves the
client's retry setting alone. A descriptor can use `retry: false` to override a
configured interval; this does not disable automatic reconnection. Event records
can still update the retry interval with a nonnegative integer.

`request.lastEventId` is a decoded UTF-8 string, null when absent, and `''` when
explicitly empty. Malformed UTF-8 on a declared endpoint returns 400; undeclared
endpoints expose null without validating this header. Treat IDs as untrusted
input. The application owns replay, authorization, event names, and any final
completion event. Citizen does not store events or append a magic EOF record.

Native EventSource uses GET and normally reconnects after EOF. Close it on an
application completion event, or return HTTP 204 on a subsequent request to stop
reconnection:

```js
const events = new EventSource('/jobs/id/42')
events.addEventListener('progress', event => {
  console.log(JSON.parse(event.data))
})
events.addEventListener('stream-error', event => {
  console.error(JSON.parse(event.data))
  events.close()
})
events.addEventListener('complete', () => events.close())
```

To report an application failure to the client, yield a record such as
`{ event: 'stream-error', data: { message: error.message } }` and return. Use a
distinct name to distinguish it from EventSource's transport `error` event, and
close EventSource on this terminal record. Throwing after headers are committed
instead destroys the connection; EventSource normally reconnects and receives no
application error record. A caught failure delivered as an event finishes
normally (`response.completion === 'finished'`) and does not invoke Citizen's
application error hook, so log handled failures in the application as needed.

To stop without creating a source, a declared action sets
`response.statusCode = 204` and returns `{ view: false }`. SSE bodies require 200;
SSE descriptors allow only 200 or 204. Raw streams retain ordinary HTTP statuses.
On declared endpoints, 204/205/304 bypass includes, chaining, layouts, encoding,
and format validation. HEAD and bodyless responses never pull returned sources.

POST/fetch works too, with explicit `Accept: text/event-stream`. Fetch requires
an SSE parser and an application reconnect policy; network chunks are not event
boundaries. Check status and Content-Type before decoding an error, because a
proxy may return an HTML error page:

```js
const response = await fetch('/jobs/id/42', {
  method: 'POST',
  headers: { Accept: 'text/event-stream', 'Content-Type': 'application/json' },
  body: JSON.stringify({ message: 'Hello, 世界' }),
  signal: abortController.signal
})
const type = response.headers.get('content-type') || ''
if ( !response.ok ) {
  const error = type.includes('application/json')
    ? await response.json() : await response.text()
  throw new Error(JSON.stringify(error))
}
if ( !type.startsWith('text/event-stream') ) {
  throw new Error('Expected an event stream')
}
// Feed response.body through your SSE parser, decoding UTF-8 incrementally.
```

#### Token streaming

An LLM token stream uses the same SSE contract. In this POST/fetch example,
the application's `chat.stream()` model wraps its SDK, forwards `signal` to the
SDK request, and returns an async iterable of text chunks. Adapt the SDK's
chunk format in that model; Citizen needs no provider-specific integration.

```js
// app/controllers/routes/chat.js
export const config = {
  controller: { streaming: { enabled: true }, contentTypes: ['text/event-stream'] }
}

export const handler = async (params, request, response) => {
  if ( response.contentType === undefined ) {
    return {}
  }
  const tokens = await app.models.chat.stream(params.payload, { signal: request.signal })
  return {
    stream: {
      format: 'sse',
      source: (async function* () {
        try {
          for await ( const text of tokens ) {
            yield { data: text }
          }
        } catch (error) {
          if ( request.signal.aborted ) {
            throw error
          }
          yield { event: 'stream-error', data: { message: error.message } }
          return
        }
        yield { event: 'complete', data: {} }
      })()
    }
  }
}
```

Send JSON to `/chat` with `Accept: text/event-stream`, using the fetch pattern
above. Setup errors occur before handoff and use Citizen's normal error response;
the generator handles failures during token delivery. The model must honor the
signal and release its SDK resources when iteration ends or is cancelled.

#### Event emitters and callbacks

For an EventEmitter producer, Node's
[`events.on()`](https://nodejs.org/docs/latest-v22.x/api/events.html#eventsonemitter-eventname-options)
provides an async iterator. Inside your source generator, iterate
`on(producer, 'progress', { signal: request.signal, close: ['end'] })` and map
each `[data]` argument array to `{ event: 'progress', data }`. Subscribe before
starting emission, and stop request-owned producers when cancelled; removing
listeners alone does not stop their work. Callback APIs can instead feed an
object-mode [Readable](https://nodejs.org/docs/latest-v22.x/api/stream.html#readablepushchunk-encoding)
used as the SSE source. Keep the adapter's queue bounded:
`events.on()` watermarks require a producer with `pause()`/`resume()`, and a
Readable producer must honor `push()` returning false. Citizen's response
backpressure cannot automatically slow an independent push producer.

### Streaming lifecycle and limits

`streaming` is a configuration object. Its `enabled` property resolves from
`config[action].streaming`, then `config.controller.streaming`, then the
application default `citizen.streaming` (`enabled: false`). To enable it
throughout an application:

```js
// citizen.config.js
export default {
  citizen: { streaming: { enabled: true } }
}
```

A controller or action can opt out with `streaming: { enabled: false }`.
Partial settings inherit omitted fields, so configuring `sse` alone does not
change whether streaming is enabled. Enabling streaming allows both streamed
and buffered returns; it does not force a streamed response.
Streaming settings are checked at dispatch, including selected include/next
targets, before cache lookup or source consumption. Each target
resolves against the application default, without inheriting a preceding
controller's declaration. A merged `params.config.citizen.streaming` is
informational for later actions. Only enabled entry requests receive
`request.signal` before hooks, for forwarding to fetch, database calls, and
producers.

A stream must come from the entry action. Streams from includes, later actions,
or undeclared endpoints are disposed and rejected with 500. Explicit stream
combinations with `include`, `next`, rendered views, cache directives, or refresh
redirects are also 500s. `view: false` and `local` hook metadata are allowed.
Inherited rendering directives are ignored at stream handoff. Server redirects
win before consuming the source, including managed direct requests.

Declared entry requests bypass Citizen's request/action caches, including their
buffered fallbacks and nested work. Declared include/next actions bypass their
own action caches. Returning an explicit cache directive from any declared
action is an error. With `citizen.streaming.enabled: true`, these rules apply to
every dynamic endpoint unless it opts out. Static assets are unaffected. This does not
disable proxy/CDN caches.

Complete fallible setup before returning a source. Citizen flushes headers
before the first iterator pull; even a first-pull failure therefore occurs after
HTTP commit. Before commit, errors retain message/stack diagnostics in the
appropriate buffered format, with JSON used for unresolved or stream-only types.
After commit, Citizen reports genuine errors, aborts work, and destroys the
response without rendering another body. Manual response writers retain their
existing responsibilities; do not write, flush, or end a managed response yourself.

On disconnect or failure, Citizen aborts the signal and destroys a Readable or
requests iterator `return()` without waiting indefinitely. Producers must honor
the signal and release resources in `finally`; arbitrary application promises
cannot be forcibly interrupted. Expected disconnect cancellation does not invoke
the application error hook or exit. An unrelated late bug remains an error.

Managed `response.end` hooks run once after finish, cancellation, or failure and
can inspect `response.completion` (`finished`, `cancelled`, or `failed`) and
`request.signal.aborted`. The property is null before completion. Cancelled and
failed responses do not produce success access logs. On undeclared endpoints,
errors after headers are sent close the response without running the
`response.end` hook; other buffered/manual hook timing is retained.
Node's finish/close events concern its immediate peer;
behind a proxy they do not acknowledge browser consumption. Open streams do not
extend sessions; applications must revalidate continued authorization as needed.

Managed streams default `Cache-Control: no-store` and `X-Accel-Buffering: no` only
when absent. They add no ETag and bypass Citizen compression even when forced.
Explicit non-identity Content-Encoding and Transfer-Encoding are rejected;
Node owns HTTP framing. Raw streams can specify a nonnegative safe-integer
Content-Length, which is checked against UTF-8 byte counts. SSE rejects it.
Citizen sets SSE Content-Type to `text/event-stream; charset=utf-8`; a descriptor
must agree with the selected or explicitly forced representation and headers.

### Content negotiation

All dynamic endpoints negotiate against their effective global/controller/action
`contentTypes`. Entries are bare media types, without parameters or wildcards;
listing a type does not add a buffered renderer. Citizen selects before hooks
and actions, preserving the configured spelling in `response.contentType`.

Each offered type uses its most specific matching Accept range to determine its
quality. Quality zero excludes it even when a broader wildcard allows it.
Candidates rank by quality, range specificity (exact, `type/*`, `*/*`), client
order, then configured order. Missing, empty, or whitespace-only Accept values
and unrestricted `*/*` select the first offered type.
Axios's `application/json, text/plain, */*` still selects
JSON with the default list. Put JSON first for a finite dual-format default.

Matching ignores case and non-quality parameters; parameter-based variants are
not supported. The matcher accepts qvalues from 0 to 1 with up to three decimals,
including `1.000` and the compatibility extension `.5`. Malformed ranges/weights
are skipped. No match leaves the type undefined until an application override;
an unresolved outcome becomes 406. Redirects and supported bodyless responses
retain their own handling. A buffered return requiring an unavailable renderer
is 500. Existing explicit `response.contentType` overrides remain available.

For the unchanged default offered list, `*/*` now selects HTML instead of plain
text. JSON-only endpoints default to JSON. Explicit fetch/curl Accept headers
avoid depending on defaults: `curl -N -H 'Accept: text/event-stream' URL`.

### Streaming behind Nginx

Use this location inside the deployment's existing HTTP(S) server block, adjusting
the route, upstream, timeout, and upload ceiling:

```nginx
location = /events {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Forwarded "for=$remote_addr;host=$http_host;proto=$scheme;";

    proxy_buffering off;
    proxy_cache off;
    proxy_intercept_errors off;
    proxy_ignore_client_abort off;
    gzip off;

    proxy_read_timeout 60s;
    proxy_request_buffering on;
    client_max_body_size 2m;
}
```

An HTTP/2 TLS frontend can use HTTP/1.1 upstream. Preserve external host/protocol
information for cookies, redirects, and CORS. WebSocket upgrade headers and
application-supplied chunked encoding are unnecessary.

Response buffering can hold events. Citizen's X-Accel header is a hint that
Nginx normally consumes; an application override or proxy configuration can
change its effect. Other gateways have different controls. Compression is
optional, but verify decoded events arrive before EOF if enabling it. The tested
Nginx configuration held events with gzip plus buffering and delivered them
incrementally with buffering disabled.

Choose the read timeout for upstream inactivity, including controller setup.
Heartbeats start after handoff and cannot cover slow setup, a blocked connection,
proxy buffering, or absolute client/gateway deadlines. Raw streams get no
synthetic heartbeat bytes. Keep disconnect propagation enabled so Citizen can
cancel upstream work. Error interception can replace its JSON diagnostics.

Disable proxy caching for the **whole dual-format location**, including JSON:
a previously cached snapshot can hide an SSE request before Citizen runs.
Citizen does not automatically add `Vary: Accept`; applications supplying it must
preserve other Vary values and review their cache policy.

Request buffering may remain on for JSON uploads and is independent of response
streaming. It can delay Citizen's hooks until an upload completes. Coordinate
proxy limits with endpoint `forms.maxPayloadSize`; `2m` above is an example,
not a Citizen default. Citizen's overflow closes its upstream connection after
sending 413; it cannot reclaim a body already buffered by a proxy or require a
browser's HTTP/2 connection to close. Proxy-generated 413/504 responses may be HTML.

See the [Nginx proxy directives](https://nginx.org/en/docs/http/ngx_http_proxy_module.html)
and [streaming test instructions](docs/testing-streaming.md) for deployment validation.

&nbsp;

## Helpers

Helpers are optional utility modules and their structure is completely up to you. They're stored in `app.helpers` for your convenience. You can also import them manually into your controllers and models if you prefer.

The following function, when placed in `app/helpers/validate.js`, will be accessible in your app via `app.helpers.validate.email()`:

```js
// app.helpers.validate.email()
export const email = (address) => {
  const emailRegex = new RegExp(/[a-z0-9!##$%&''*+/=?^_`{|}~-]+(?:\.[a-z0-9!##$%&''*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?/i)

  return emailRegex.test(address)
}
```



## Hot Module Replacement

citizen stores all modules in the `app` scope not just for easy retrieval, but to support hot module replacement (HMR). When you save changes to any module or view in development mode, citizen clears the existing module import and re-imports that module in real time.

You'll see a console log noting the affected file, and your app will continue to run. No need to restart.



## Error Handling

citizen does its best to handle errors gracefully without exiting the process. The following controller action will throw an error, but the server will respond with a 500 and keep running:

```js
export const handler = async (params) => {
  // app.models.article.foo() doesn't exist, so this action will throw an error
  const foo = await app.models.article.foo(params.url.article)

  return {
    local: foo
  }
}
```

You can also throw an error manually and customize the error message:

```js
export const handler = async (params) => {
  // Get the article
  const article = await app.models.article.get({
    article: params.url.article,
    page: params.url.page
  })

  // If the article exists, return it
  if ( article ) {
    return {
      local: {
        article: article
      }
    }
  // If the article doesn't exist, throw a 404
  } else {
    // Error messages default to the standard HTTP Status Code response, but you can customize them.
    let err = new Error('The requested article does not exist.')

    // The HTTP status code defaults to 500, but you can specify your own
    err.statusCode = 404

    throw err
  }
}
```

Note that `params.route.controller` is updated from the requested controller to `error`, so any references in your app to the requested controller should take this into account.

Errors are returned in the format requested by the route. If you request [JSON](#json-and-json-p) and the route throws an error, citizen will return the error in JSON format.

The app skeleton created by the [scaffold utility](#scaffold) includes optional error view templates for common client and server errors, but you can create templates for any HTTP error code.

### Capture vs. Exit

citizen's default error handling method is `capture`, which attempts graceful recovery. To exit the process on an application error (HTTP 500–599), set `citizen.errors` to `exit`. Client errors (4xx) never exit or invoke the application error hook, including when an error explicitly requests `result: 'exit'`.

```js
// citizen.config.js
export default {
  citizen: {
    errors: 'exit'
  }
}
```

After the application error handler fires, citizen will exit the process.


### Error Views

To create custom error views for server errors, create a directory called `/app/views/error` and populate it with templates named after the HTTP response code or Node error code.

Keep error messages and stacks in ordinary `${…}` interpolations so they are
HTML-escaped. Missing or failing error views also escape fallback stack text
in HTML responses. A layout should emit the rendered error view with
`${{route.chain.error.output}}`, like other controller-chain output.

```
app/
  views/
    error/
      500.html      // Displays any 500-level error
      404.html      // Displays 404 errors specifically
      ENOENT.html   // Displays bad file read operations
      error.html    // Displays any error without its own template
```


## Controller Directives

In addition to view data, the route controller action's return statement can also pass directives to render alternate views, set cookies and session variables, initiate redirects, call and render includes, cache route controller actions/views (or entire requests), and hand off the request to another controller for further processing.


### Alternate Views

By default, the server renders the view whose name matches that of the controller. To render a different view, use the `view` directive in your return statement:

```js
// article controller

export const edit = async (params) => {
  const article = await app.models.article.get({
    article: params.url.article,
    page: params.url.page
  })

  return {
    local: article,
    // This tells the server to render app/views/article/edit.html
    view: 'edit'
  }
}
```

The view is rendered and stored with the controller action's cached output, so a cached action serves whichever view it rendered on the first request. If your controller chooses between views based on anything other than the citizen path, put that value in the path, use a separate action for each view, or leave the action uncached. See [Caching Requests and Controller Actions](#caching-requests-and-controller-actions).


### Cookies

You set cookies by returning a `cookie` object within the controller action.

```js
export const handler = async (params) => {
  return {
    cookie: {
      // Cookie shorthand sets a cookie called username using the default cookie properties
      username: params.form.username,

      // Sets a cookie called last_active that expires in 20 minutes
      last_active: {
        value: new Date().toISOString(),
        expires: 20
      }
    }
  }
}
```

Here's an example of a complete cookie object's default settings:

```js
myCookie = {
  value: 'myValue',

  // Valid expiration options are:
  // 'now' - deletes an existing cookie
  // 'never' - current time plus 30 years, so effectively never
  // 'session' - expires at the end of the browser session (default)
  // [time in minutes] - expires this many minutes from now
  expires: 'session',

  path: '/',

  // citizen's cookies are accessible via HTTP/HTTPS only by default. To access a
  // cookie via JavaScript, set this to false.
  httpOnly: true,

  // Cookies are insecure when set over HTTP and secure when set over HTTPS.
  // You can override that behavior globally with the https.secureCookies setting
  // in your config or on a case-by-case basis with this setting.
  secure: false
}
```

Once cookies are set on the client, they're available in `params.cookie` within controllers and simply `cookie` within the view:

```html
<!doctype html>
<html>
  <body>
    <section>
      Welcome, ${cookie.username}.
    </section>
  </body>
</html>
```

Cookie variables you set within your controller aren't immediately available within the `params.cookie` scope. citizen has to receive the context from the controller and send the response to the client first, so use a local instance of the variable if you need to access it during the same request.

#### Reserved Words

All cookies set by citizen start with the `ctzn_` prefix to avoid collisions. Don't start your cookie names with `ctzn_` and you should have no problems.

#### Proxy Header

For long-lived responses, also see [Streaming behind Nginx](#streaming-behind-nginx).

If you use citizen behind a proxy, such as NGINX or Apache, make sure you have an HTTP `Forwarded` header in your server configuration so citizen's handling of secure cookies works correctly.

Here's an example of how you might set this up in NGINX:

```
location / {
  proxy_set_header Forwarded         "for=$remote_addr;host=$host;proto=$scheme;";
  proxy_pass                          http://127.0.0.1:8080;
}
```



### Session Variables

If sessions are enabled, you can access session variables via `params.session` in your controller or simply `session` within views. These local scopes reference the current user's session without having to pass a session ID.

By default, a session has four properties: `id`, `started`, `expires`, and `timer`. The session ID is also sent to the client as a cookie called `ctzn_session_id`.

Setting session variables is pretty much the same as setting cookie variables:

```js
return {
  session: {
    username: 'Danny',
    nickname: 'Doc'
  }
}
```

Like cookies, session variables you've just assigned aren't available during the same request within the `params.session` scope, so use a local instance if you need to access this data right away.

Sessions expire based on the `sessions.lifespan` config property, which represents the length of a session in minutes. The default is 20 minutes. The `timer` is reset with each request from the user. When the `timer` runs out, the session is deleted. Any client requests after that time will generate a new session ID and send a new session ID cookie to the client.

To forcibly clear and expire the current user's session:

```js
return {
  session: {
    expires: 'now'
  }
}
```

#### Reserved Words

All session variables set by citizen start with the `ctzn_` prefix to avoid collisions. Don't start your session variable names with `ctzn_` and you should have no problems.


### Redirects

You can pass redirect instructions to the server that will be initiated after the controller action is processed.

The `redirect` object takes a URL string in its shorthand version, or three options: `statusCode`, `url`, and `refresh`. If you don't provide a status code, citizen uses 302 (temporary redirect). The `refresh` option determines whether the redirect uses a [Location header](http://www.w3.org/Protocols/rfc2616/rfc2616-sec14.html#sec14.30) or the non-standard [Refresh header](https://en.wikipedia.org/wiki/List_of_HTTP_header_fields#Refresh).

```js
// Initiate a temporary redirect using the Location header
return {
  redirect: '/login'
}

// Initiate a permanent redirect using the Refresh header, delaying the redirect by 5 seconds
return {
  redirect: {
    url: '/new-url',
    statusCode: 301,
    refresh: 5
  }
}
```

Unlike the Location header, if you use the `refresh` option, citizen will send a rendered view to the client because the redirect occurs client-side.

Using the Location header breaks (in my opinion) the Referer header because the Referer ends up being not the resource that initiated the redirect, but the resource prior to the page that initiated it. To get around this problem, citizen stores a session variable called `ctzn_referer` that contains the URL of the resource that initiated the redirect, which you can use to redirect users properly. For example, if an unauthenticated user attempts to access a secure page and you redirect them to a login form, the address of the secure page will be stored in `ctzn_referer` so you can send them there instead of the previous page.

If you haven't enabled sessions, citizen falls back to creating a cookie named `ctzn_referer` instead.

#### Proxy Header

For long-lived responses, also see [Streaming behind Nginx](#streaming-behind-nginx).

If you use citizen behind a proxy, such as NGINX or Apache, make sure you have an HTTP `Forwarded` header in your server configuration so `ctzn_referer` works correctly.

Here's an example of how you might set this up in NGINX:

```
location / {
  proxy_set_header Forwarded         "for=$remote_addr;host=$host;proto=$scheme;";
  proxy_pass                          http://127.0.0.1:8080;
}
```



### HTTP Headers

You can set HTTP headers using the `header` directive:

```js
return {
  header: {
    'Cache-Control':  'max-age=86400',
    'Date':           new Date().toISOString()
  }
}
```

You can also set headers directly using Node's `response.setHeader()` method, but using citizen's `header` directive preserves those headers in the [request cache](#caching-requests-and-controller-actions), so they'll be applied whenever that controller action is pulled from the cache.



### Includes (Components)

citizen lets you use complete MVC patterns as includes, which are citizen's version of components. Each has its own route controller, model, and view(s). Includes can be used to perform an action or return a complete rendered view. Any route controller can be an include.

Let's say our article pattern's template has the following contents. The head section contains dynamic meta data, and the header's content changes depending on whether the user is logged in or not:

```html
<!doctype html>
<html>
  <head>
    <title>${local.metaData.title}</title>
    <meta name="description" content="${local.metaData.description}">
    <meta name="keywords" content="${local.metaData.keywords}">
    <link rel="stylesheet" type="text/css" href="site.css">
  </head>
  <body>
    <header>
      ${{ cookie.username ? `<p>Welcome, ${cookie.username}</p>` : '<a href="/login">Login</a>' }}
    </header>
    <main>
      <h1>${local.article.title} — Page ${url.page}</h1>
      <p>${local.article.summary}</p>
      <section>${local.article.text}</section>
    </main>
  </body>
</html>
```

It probably makes sense to use includes for the head section and header because you'll use that code everywhere, but rather than simple partials, you can create citizen includes. The head section can use its own model for populating the meta data, and since the header is different for authenticated users, let's pull that logic out of the view and put it in the header's controller. I like to follow the convention of starting partials with an underscore, but that's up to you:

```
app/
  controllers/
    routes/
      _head.js
      _header.js
      article.js
  models/
    _head.js
    article.js
  views/
    _head.html
    _header/
      _header.html
      _header-authenticated.html  // A different header for logged in users
    article.html
```

When the article controller is fired, it has to tell citizen which includes it needs. We do that with the `include` directive:

```js
// article controller

export const handler = async (params) => {
  // Get the article
  const article = await app.models.article.get({
    article: params.url.article,
    page: params.url.page
  })

  return {
    local: {
      article: article
    },
    include: {
      // Include shorthand is a string containing the pathname to the desired route controller
      _head: '/_head/action/article',

      // Long-form include notation can explicitly define a route controller, action, and view
      _header: {
        controller: '_header',

        // If the username cookie exists, use the authenticated action. If not, use the default action.
        action: params.cookie.username ? 'authenticated' : 'handler'
      }
    }
  }
}
```

citizen include patterns have the same requirements as regular patterns, including a controller with a public action. The `include` directive above tells citizen to call the `_head` and `_header` controllers with `(params, request, response, context)`, render their respective views, and add the resulting views to the article's view context.

Here's what our head section controller might look like:

```js
// _head controller

export const article = async (params) => {
  let metaData = await app.models._head({ article: params.url.article })

  return {
    local: {
      metaData: metaData
    }
  }
}
```

And the head section view:

```html
<head>
  <title>${local.metaData.title}</title>
  <meta name="description" content="${local.metaData.description}">
  <meta name="keywords" content="${local.metaData.keywords}">
  <link rel="stylesheet" type="text/css" href="site.css">
</head>
```

Here's what our header controller might look like:

```js
// _header controller

// No need for a return statement, and no need to specify the view
// because handler() renders the default view.
//
// Every route controller needs at least one action, even if it's empty.
export const handler = () => {}

export const authenticated = () => {
  return {
    view: '_header-authenticated'
  }
}
```


And the header views:

```html
<!-- /views/_header/_header.html -->

<header>
  <a href="/login">Login</a>
</header>
```

&nbsp;

```html
<!-- /views/_header/_header-authenticated.html -->

<header>
  <p>Welcome, ${cookie.username}</p>
</header>
```


The rendered includes are stored in the `include` scope:

```html
<!-- /views/article.html -->

<!doctype html>
<html>
  ${include._head}
  <body>
    ${include._header}
    <main>
      <h1>${local.title} — Page ${url.page}</h1>
      <p>${local.summary}</p>
      <section>${local.text}</section>
    </main>
  </body>
</html>
```

Each include receives its own copy of the request parameters and the custom context properties returned by hooks and controllers. The caller's `local` and other built-in directives stay with the caller. Only controllers in the main chain can use directives such as `next`, `redirect`, `header`, and `cookie` to control the response.

A pattern meant to be used as an include can be accessed via HTTP just like any other route controller. You could request the `_header` controller like so and receive a chunk of HTML or JSON as a response:

```
http://cleverna.me/_header
```

This is great for handling the first request server-side and then updating content with a client-side library.


With the default template engine, direct top-level references such as
`${include._head}` emit rendered includes as markup. Include values remain
ordinary strings. In other expressions, choose raw output explicitly, for
example `${{local.showHeader ? include._header : ''}}`; an ordinary conditional
interpolation would escape its final result.


#### Nested includes

An include can return its own `include` directive. As with [controller chaining](#controller-chaining), you can pass data to another controller by returning a custom property alongside `local`. For example, `_header` can pass navigation settings to `_nav`.

```js
// app/controllers/routes/_header.js
export const handler = async () => {
  return {
    navigation: {
      compact: true
    },
    include: {
      _nav: '/_nav'
    }
  }
}
```

```js
// app/controllers/routes/_nav.js
export const handler = async (params, request, response, context) => {
  return {
    local: {
      maxLinks: context.navigation?.compact ? 4 : 10
    }
  }
}
```

```html
<!-- app/views/_header/_header.html -->
<header>${include._nav}</header>
```

The article view still uses `${include._header}`. citizen runs sibling includes in parallel and waits for each include's children before rendering its view. JSON and JSONP preserve the same hierarchy, so the navigation controller's local data appears at `article.include._header.include._nav`.

Custom properties flow down the branch. citizen merges plain objects as it does for `next`, so a child can override one setting and keep the others. Return changes to pass them to your own includes. Siblings, the caller, and the rest of the main chain keep their original context. In this example, only `maxLinks` appears in the menu's `local` data and JSON output.

Use plain objects and arrays for custom context properties. citizen copies them between controllers, so class instances, Maps, and Buffers lose their methods and type. Functions, dates, regular expressions, and timers are passed by reference.

Nested includes inherit their immediate parent's `params.url` and `params.query` values. Each target can override them independently. For example, if `/article/id/7` includes `/_header/page/2?lang=en` and the header includes `/_nav?lang=fr`, the menu receives `params.url.id === '7'`, `params.url.page === '2'`, and `params.query.lang === 'fr'`. The header keeps `params.query.lang === 'en'`.

The first include counts as level 1. Set `citizen.includes.maxDepth` in `citizen.config.js` to change the default limit of 10. A cached include counts as one level. Its children don't count because citizen skips them on a cache hit. Set the limit high enough for the deepest branch with an empty cache, or a page that works now may fail when an entry expires.

Repeating the same target path and query on one branch or exceeding the limit raises an application error with the include path. Separate branches can use the same target.


#### Should I use a citizen include or a view partial?

citizen includes provide rich functionality, but they do have limitations and can be overkill in certain situations.

* **Do you only need to share a chunk of markup across different views?** Use a standard view partial as defined by whatever template engine you're using. The syntax is easy and you don't have to create a full MVC pattern like you would with a citizen include.
* **Do you need to loop over a chunk of markup to render a data set?** The server processes citizen includes and returns them as fully-rendered HTML (or JSON), not compiled templates. You can't loop over them and inject data like you can with view partials. However, you can build an include that returns a complete data set and view.
* **Do you need the ability to render different includes based on logic?** citizen includes can have multiple actions and views because they're full MVC patterns. Using a citizen include, you can call different actions and views based on logic and keep that logic in the controller where it belongs. Using view partials would require registering multiple partials and putting the logic in the view template.
* **Do you want the include to be accessible from the web?** Since a citizen include has a route controller, you can request it via HTTP like any other controller and get back HTML, JSON, or JSONP, which is great for AJAX requests and client-side rendering.


### Controller Chaining

citizen allows you to chain multiple route controllers together in series from a single request using the `next` directive. The requested controller passes its data and rendered view to a subsequent controller, adding its own data and rendering its own view.

You can string as many route controllers together in a single request as you'd like. Each route controller will have its data and view output stored in the `params.route.chain` object.

```js
// The index controller accepts the initial request and hands off execution to the article controller
export const handler = async (params) => {
  let user = await app.models.user.getUser({ userID: params.url.userID })

  return {
    local: {
      user: user
    },

    // Shorthand for next is a string containing the pathname to the route controller.
    // URL paramaters in this route will be parsed and handed to the next controller.
    next: '/article/My-Article/id/5'

    // Or, you can be explicit, but without parameters
    next: {
      // Pass this request to app/controllers/routes/article.js
      controller: 'article',

      // Specifying the action is optional. The next controller will use its default action, handler(), unless you specify a different action here.
      action: 'handler',

      // Specifying the view is optional. The next controller will use its default view unless you tell it to use a different one.
      view: 'article'
    }

    // You can also pass custom directives and data.
    doSomething: true
  }
}
```

Each controller in the chain has access to the previous controller's context and views. The last controller in the chain provides the final rendered view. A layout controller with all your site's global elements is a common use for this.

String `next` and first-level include routes extend the original request's path and query scopes separately. A target's path parameters override inherited `params.url` values; its query parameters override inherited `params.query` values. For example, `/article/page/1?code=parent&page=original` including `/_head/page/2?page=child` supplies `params.url.page === '2'` and `params.query === { code: 'parent', page: 'child' }` to the include without changing the parent's maps. Each target selects its action and descriptor from its own path before inheritance. `/_head?action=meta` still selects `handler()`; use `/_head/action/meta` to select `meta()`. Inherited query data does not get appended to the target's URL.

Object `next` without `params.route` keeps the caller's route fields and inherited path/query data. Its action-cache key follows the selected target: `{ controller: 'article' }` uses `/article`, and `{ controller: 'article', action: 'edit' }` uses `/article/action/edit`. These entries are shared across parent requests. If the output depends on inherited values, put those values in a string `next` target's pathname or leave the target action uncached.

```js
// The article controller does its thing, then hands off execution to the _layout controller
export const handler = async (params, request, response, context) => {
  let article = await getArticle({ id: params.url.id })

  // The context from the previous controller is available to you in the current controller.
  if ( context.doSomething ) {  // Or, params.route.chain.index.context
    await doSomething()
  }

  return {
    local: {
      article: article
    },
    next: '/_layout'
  }
}
```

The rendered view of each controller in the chain is stored in the `route.chain` object:

```html
<!-- index.html, which is stored in route.chain.index.output -->
<h1>Welcome, ${local.user.username}!</h1>

<!-- article.html, which is stored in route.chain.article.output -->
<h1>${local.article.title}</h1>
<p>${local.article.summary}</p>
<section>${local.article.text}</section>
```


The layout controller handles the includes and renders its own view. Because it's the last controller in the chain, this rendered view is what will be sent to the client.

```js
// _layout controller

export const handler = async (params) => {
  return {
    include: {
      _head: '/_head',
      _header: {
        controller: '_header',
        action: params.cookie.username ? 'authenticated' : 'handler'
      },
      _footer: '/_footer
    }
  }
}
```

&nbsp;

```html
<!-- _layout.html -->
<!doctype html>
<html>
  ${include._head}
  <body>
    ${include._header}
    <main>
      <!-- You can render each controller's view explicitly -->
      ${{route.chain.index.output}}
      ${{route.chain.article.output}}

      <!-- Or, you can loop over the route.chain object to output the view from each controller in the chain -->
      ${{Object.keys(route.chain).map( controller => { return route.chain[controller].output }).join('')}}
    </main>
    ${include._footer}
  </body>
</html>
```

You can skip rendering a controller's view in the chain by setting the `view` directive to false:

```js
// This controller action won't render a view
export const handler = async () => {
  return {
    view: false,
    next: '/_layout'
  }
}
```

To bypass `next` in a request, add `/direct/true` to the URL.

```
http://cleverna.me/index/direct/true
```

The requested route controller's `next` directive will be ignored and its view will be returned to the client directly.


### Default Layout

As mentioned in the config section at the beginning of this document, you can specify a default layout controller in your config so you don't have to insert it at the end of every controller chain:

```js
export default {
  citizen: {
    layout: {
      controller: '_layout',
      view: '_layout'
    }
  }
}
```

If you use this method, there's no need to use `next` for the layout. The last controller in the chain will always hand the request to the layout controller for final rendering.


## Performance

citizen provides several ways for you to improve your app's performance, most of which come at the cost of system resources (memory or CPU).


### Caching Requests and Controller Actions

In many cases, a requested URL or route controller action will generate the same view every time based on the same input parameters, so it doesn't make sense to run the controller chain and render the view from scratch for each request. citizen provides flexible caching capabilities to speed up your server side rendering via the `cache` directive.


#### cache.request

If a given request (URL) will result in the exact same rendered view with every request, you can cache that request with the `request` property. This is the fastest cache option because it pulls a fully rendered view from memory and skips all controller processing.

Let's say you chain the index, article, and layout controllers like we did above. If you put the following cache directive in your index controller, the requested URL's response will be cached and subsequent requests will skip the index, article, and layout controllers entirely.

```js
return {
  next: '/article',
  cache: {
    request: true
  }
}
```

For the request cache directive to work, it must be placed in the first controller in the chain; in other words, the original requested route controller (index in this case). It will be ignored in any subsequent controllers.

The origin plus pathname serves as the request-cache key, so each of the following URLs would generate its own cache item:

http://cleverna.me/article

http://cleverna.me/article/My-Article

http://cleverna.me/article/My-Article/page/2

Query strings are ignored by both cache lookup and insertion. `/article`, `/article?tracking=email`, and `/article?tracking=social` share one request entry. Query presence, order, duplicate values, and a bare trailing `?` do not change cache eligibility, keys, or the `urlParams` allowlist. Static file caching also continues to use the file pathname.

Choose caching only when every request for that path can reuse the same cached output and directives. A cache hit skips the cached controller, so routes that must process each query, such as auth callbacks, should remain uncached. Returning a conditional cache directive cannot prevent a hit on an entry already stored for the same path. Put values that must distinguish cached content into the citizen path, or leave that route uncached.

The example above is shorthand for default cache settings. The `cache.request` directive can also be an object with options:

```js
// Cache the requested route with some additional options
return {
  cache: {
    request: {
      // Optional. This setting lets the server respond with a 304 Not Modified
      // status if the cache content hasn't been updated since the client last
      // accessed the route. Defaults to the current time if not specified.
      lastModified: new Date().toISOString(),

      // Optional. List of valid URL parameters that protects against accidental
      // caching of malformed URLs.
      urlParams: ['article', 'page'],

      // Optional. Life of cached item in minutes. Default is 15 minutes.
      // For no expiration, set to 'application'.
      lifespan: 15,

      // Optional. Reset the cached item's expiration timer whenever the item is
      // accessed, keeping it in the cache until traffic subsides. Default is true.
      resetOnAccess: true
    }
  }
}
```


#### cache.action

If a given route chain will vary across requests, you can still cache individual controller actions to speed up rendering using the `action` property.

```js
// Cache this controller action using the default settings
return {
  cache: {
    action: true
  }
}

// Cache this controller with additional options
return {
  cache: {
    action: {
      // These options function the same as request caching (see above)
      urlParams: ['article', 'page'],
      lifespan: 15,
      resetOnAccess: true
    }
  }
}
```

When you cache controller actions, their context is also cached. Setting a cookie or session variable in a cached controller action means all future requests for that action will set the same cookie or session variable—probably not something you want to do with user data.

Requested actions and explicit `next`/include targets use their own pathname as the action-cache key. `/article?id=1`, `/article?id=2`, and `/article` share `/article`. Query strings do not vary keys or bypass caching.

Object `next` without `params.route` uses the selected controller and action instead of the retained parent pathname: `/article` for `handler()`, or `/article/action/edit` for `edit()`. Parent paths and inherited data do not vary these shared entries.

Route controllers expose their action-cache key as `params.route.cacheKey`, also available as `route.cacheKey` in their views. Clear that entry with `app.cache.clear({ route: params.route.cacheKey })`.

Inherited parent parameters do not vary an action's key. Put values that distinguish cached output into the target pathname, or leave that action uncached.


#### cache.request and cache.action options


##### `lastModified`

This setting lets the server respond with a faster `304 Not Modified` response if the content of the request cache hasn't changed since the client last accessed it. By default, it's set to the time at which the request was cached, but you can specify a custom date in ISO format that reflects the last modification to the request's content.

```js
return {
  next: '/_layout',
  cache: {
    request: {
      // Use toISOString() to format your date appropriately
      lastModified: myDate.toISOString()   // 2015-03-05T08:59:51.491Z
    }
  }
}
```


##### `urlParams`

The `urlParams` property helps protect against invalid cache items (or worse: an attack meant to flood your server's resources by overloading the cache).

```js
return {
  next: '/_layout',
  cache: {
    request: {
      urlParams: ['article', 'page']
    }
  }
}
```

If we used the example above in our article controller, the following URLs would be cached because the "article" and "page" URL parameters are permitted:

http://cleverna.me/article

http://cleverna.me/article/My-Article-Title

http://cleverna.me/article/My-Article-Title/page/2

The following URLs wouldn't be cached, which is a good thing because it wouldn't take long for an attacker's script to loop over a URL and flood the cache:

http://cleverna.me/article/My-Article-Title/dosattack/1

http://cleverna.me/article/My-Article-Title/dosattack/2

http://cleverna.me/article/My-Article-Title/page/2/dosattack/3

Query names are separate from `params.url`, so they do not participate in cache `urlParams` allowlists. Requested actions and explicit `next`/include targets retain their path-parameter checks, including inherited path parameters. Object `next` without `params.route` has no own path inputs, so its action-cache allowlist does not check inherited values.

Invalid cache URL parameters report an error through the application error handler and bypass cache insertion. With the default `capture` error policy, rendering continues. The `exit` policy retains its normal process-exit behavior.


##### `lifespan`

This setting determines how long the request or controller action should remain in the cache, in minutes.

```js
return {
  cache: {
    request: {
      // This cached request will expire in 10 minutes
      lifespan: 10
    }
  }
}
```


##### `resetOnAccess`

Used with the `lifespan` setting, `resetOnAccess` will reset the timer of the route or controller cache whenever it's accessed, keeping it in the cache until traffic subsides. Defaults to `true`.

```js
return {
  cache: {
    request: {
      // This cached request will expire in 10 minutes, but if a request accesses it
      // before then, the cache timer will be reset to 10 minutes from now
      lifespan: 10,
      resetOnAccess: true
    }
  }
}
```


#### Cache Limitations and Warnings

In most cases, you'll probably want to choose between caching an entire request (URL) or caching individual controller actions, but not both.

Cached actions retain the rendered output and local data of all their nested includes. A cache hit skips those children entirely. Clearing or expiring a child entry leaves any cached parent unchanged, so leave the parent uncached if the child needs to refresh independently.

Custom context properties don't vary cache keys. If the same include path can render different output based on `context`, put the distinguishing value in the target pathname or leave the action uncached.

When caching an include controller action, its own route pathname forms the cache key. Parent path and query parameters reach the include as inherited data but do not vary that key; the target's query string is also ignored. If you use those values to render different views for the same target path, the first rendered view will be cached. Put values that distinguish output in the target pathname, or leave the include action uncached.

```js
export const handler = async (context) => {
  return: {
    // Two different versions of the _header include will be cached becaues the URLs are unique
    include: context.authenticated ? '/_header/authenticated/true' : '/_header'
  }
}
```

citizen's cache is a RAM cache stored in the V8 heap, so be careful with your caching strategy. Use the `lifespan` and `resetOnAccess` options so URLs that receive a lot of traffic stay in the cache, while less popular URLs naturally fall out of the cache over time.


### Caching Static Assets

By caching static assets in memory, you speed up file serving considerably. To enable static asset caching for your app's public (web) directory, set `citizen.cache.static.enabled` to `true` in your config:

```js
export default {
  citizen: {
    cache: {
      static: {
        enabled: true
      }
    }
  }
}
```

citizen handles response headers automatically (ETags, 304 status codes, etc.) using each file's last modified date. Note that if a file changes after it's been cached, you'll need to clear the file cache using [cache.clear()](#clear-options) or restart the app.

To clear a file from the cache in a running app:

```js
app.cache.clear({ file: '/absolute/path/to/file.jpg' })
```

With static caching enabled, all static files citizen serves will be cached in the V8 heap, so keep an eye on your app's memory usage to make sure you're not using too many resources.


### Client-Side Caching

citizen automatically sets ETag headers for cached requests and static assets. You don't need to do anything to make them work. The Cache-Control header is entirely manual, however.

To set the Cache-Control header for static assets, use the `citizen.cache.control` setting in your config:

```js
export default {
  citizen: {
    cache: {
      control: {
        '/css/global.css': 'max-age=86400',
        '/css/index.css': 'max-age=86400',
        '/js/global.js': 'max-age=86400',
        '/js/index.js': 'max-age=86400',
        '/images/logo.png': 'max-age=31536000'
      }
    }
  }
}
```

The key name is the pathname that points to the static asset in your web directory. If your app's URL path is `/my/app`, then this value should be something like `/my/app/styles.css`. The value is the Cache-Control header value you want to assign to that asset.

You can use strings that match the exact pathname like above, or you can also use wildcards. Mixing the two is fine:

```js
export default {
  citizen: {
    cache: {
      control: {
        '/css/*': 'max-age=86400',
        '/js/*': 'max-age=86400',
        '/images/logo.png': 'max-age=31536000'
      }
    }
  }
}
```

Here's [a great tutorial on client-side caching](https://developers.google.com/web/fundamentals/performance/optimizing-content-efficiency/http-caching) to help explain ETag and Cache-Control headers.


### Compression

Both dynamic routes and static assets can be compressed before sending them to the browser. To enable compression for clients that support it:

```js
export default {
  citizen: {
    compression: {
      enabled: true
    }
  }
}
```

Proxies, firewalls, and other network circumstances can strip the request header that tells the server to provide compressed assets. You can force gzip or deflate for all clients like this:

```js
export default {
  citizen: {
    compression: {
      enabled: true,
      force: 'gzip'
    }
  }
}
```

If you have [request caching](#caching-requests-and-controller-actions) enabled, both the original (identity) and compressed (gzip and deflate) versions of the request will be cached, so your cache's memory utilization will increase.


## Forms

JSON request bodies are decoded as UTF-8, including `application/json` with a
UTF-8 charset parameter. `request.payload` contains the decoded JSON text;
`params.payload` contains its parsed value. Malformed JSON or UTF-8 returns 400,
and an unsupported JSON charset returns 415.

For multipart forms, citizen decodes field names, text values and filenames as
UTF-8. Uploaded file contents and the raw multipart `request.payload` remain
byte-preserving strings.

`forms.maxPayloadSize` is a positive safe integer measured in bytes. Bodies
exactly at the limit and chunked uploads are accepted; overflow returns 413 and
closes the connection after flushing the error. A bodyless DELETE needs no
Content-Length. Reuse controller/action configuration for a larger endpoint
limit without changing the global form limit:

```js
export const config = {
  continue: { forms: { maxPayloadSize: 2097152 } }
}
```

Rejected bodies do not run the controller or request-end hook. Proxy upload
limits and buffering are independent; see [Streaming behind Nginx](#streaming-behind-nginx).


citizen includes basic request payload parsing. When a user submits a form, the parsed form data is available in your controller via `params.form`. To receive the unread Node.js request stream, set `forms.enabled` to `false` on the controller action and read from its `request` argument. The action owns byte limits, backpressure and cleanup in this mode. citizen sets `request.payload` only when its form parser runs.

```js
// login controller

export const handler = (params) => {
  // Set some defaults for the login view
  params.form.username = ''
  params.form.password = ''
  params.form.remember = false
}

// Using a separate action in your controller for form submissions is probably a good idea
export const submit = async (params) => {
  let authenticate = await app.models.user.authenticate({
        username: params.form.username,
        password: params.form.password
      }),
      cookies = {}

  if ( authenticate.success ) {
    if ( params.form.remember ) {
      cookies.username: authenticate.username
    }

    return {
      cookies: cookies,
      redirect: '/'
    }
  } else {
    return {
      local: {
        message: 'Login failed.'
      }
    }
  }
}
```

If it's a multipart form containing a file, the form object passed to your controller will look something like this:

```js
{
  field1: 'bar',
  field2: 'buzz',
  fileField1: [
    {
      filename: 'file.png',
      contentType: 'image/png',
      binary: '...'
    }
  ]
}
```

Each file field is an array in submission order, even for a single upload.
Files with the same name have separate entries. A picker with no selection is omitted. A selected zero-byte file retains its filename and has an empty binary string.
Use `Buffer.from(params.form.fileField1[0].binary, 'latin1')` to recover the original file bytes.

You can set global form behavior through `citizen.forms` in `citizen.config.js` or override it at the controller action level.

Use `citizen.forms.maxPayloadSize` to limit form uploads. The following config sets the maximum payload to approximately 0.5 MB:

```js
export default {
  citizen: {
    forms: {
      maxPayloadSize: 500000 // 0.5MB
    }
  }
}
```

The `maxPayloadSize` option includes text inputs and files in a multipart form in its calculations. citizen throws an error if form data exceeds this amount.



## Application Event Hooks

Certain events will occur throughout the life of your citizen application, or within each request. You can act on these  events, execute functions, set directives, and pass the results to the next event or controller via the `context` argument. For example, you might set a cookie at the beginning of every new session, or check for cookies at the beginning of every request and redirect the user to a login page if they're not authenticated.

To take advantage of these events, include a directory called "hooks" in your app with any or all of following modules and exports:

```
app/
  controllers/
    hooks/
      application.js  // exports start() and error()
      request.js      // exports start() and end()
      response.js     // exports start() and end()
      session.js      // exports start() and end()
```

Application hooks receive `start(config)` and `error(params, request, response, context, err)`. The error hook runs for 500-level errors.

`request.start()`, `request.end()`, and `response.start()` are called before your controller is fired, so the output from those events is passed from each one to the next, and ultimately to your controller via the `context` argument. Exactly what actions they perform and what they output—content, citizen directives, custom directives—is up to you.

These hooks also run on request-cache hits; `session.start()` runs when a new session is created. Their headers, cookies, session values, and redirects apply to the current request. Cached controller headers take precedence over hook headers. Server-side redirects take precedence over conditional responses; refresh redirects retain their configured status and serve the cached page even with a matching `If-None-Match`.

All files and exports are optional. citizen parses them at startup and only calls them if they exist. For example, you could have only a request.js module that exports `start()`.

Here's an example of a request module that checks for a username cookie at the beginning of every request and redirects the user to the login page if it doesn't exist. We also avoid a redirect loop by making sure the requested controller isn't the login controller:

```js
// app/controllers/hooks/request.js

export const start = (params) => {
  if ( !params.cookie.username && params.route.controller !== 'login' ) {
    return {
      redirect = '/login'
    }
  }
}
```

`session.end` is slightly different in terms of the arguments it receives, which consists only of a copy of the expired session (no longer active):

```js
// app/controllers/hooks/session.js

export const end = (expiredSession) => {
  // do something whenever a session ends
}
```



## Cross-Origin Resource Sharing (CORS)

By default, all controllers respond to requests from the host only. citizen supports cross-domain HTTP requests via access control headers.

Set an application-wide baseline with `citizen.cors` in `citizen.config.js`, or add a `cors` object to an individual controller or action. Controller and action headers extend the baseline; `cors: false` disables inherited CORS for that scope.

```js
// citizen.config.js
export default {
  citizen: {
    cors: {
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Origin': 'https://example.com'
    }
  }
}
```

For a route-specific policy:

```js
export const config = {
  // Each controller action can have its own CORS headers
  handler: {
    cors: {
      'Access-Control-Allow-Origin': 'http://www.foreignhost.com',
      'Access-Control-Expose-Headers': 'X-My-Custom-Header, X-Another-Custom-Header',
      'Access-Control-Max-Age': 600,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'OPTIONS, PUT',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin'
    }
  }
}
```

Why not just use the [HTTP Headers](#http-headers) directive or set them manually with `response.setHeader()`? When citizen receives a request from an origin other than the host, it checks for the `cors` export in your controller to provide a preflight response without you having to write your own logic within the controller action. You can of course check `request.method` and write logic to handle this manually if you prefer.

For more details on CORS, check out [the W3C spec](http://www.w3.org/TR/cors/) and [the Mozilla Developer Network](https://developer.mozilla.org/en-US/docs/HTTP/Access_control_CORS).



### Proxy Header

For long-lived responses, also see [Streaming behind Nginx](#streaming-behind-nginx).

If you use citizen behind a proxy, such as NGINX or Apache, make sure you have a `Forwarded` header in your server configuration so citizen handles CORS requests correctly. Different protocols (HTTPS on your load balancer and HTTP in your citizen app) will cause CORS requests to fail without these headers.

Here's an example of how you might set this up in NGINX:

```
location / {
  proxy_set_header Forwarded  "for=$remote_addr;host=$host;proto=$scheme;";
  proxy_pass                  http://127.0.0.1:3000;
}
```


## Object Caching

citizen has a built-in application cache where you can store basically anything: strings, objects, buffers, static files, etc.


### cache.set(options)

You can store any object in citizen's cache. The benefits of using `cache` over storing content in your own global app variables are built-in cache expiration and extension, as well as wrappers for reading, parsing, and storing file content.

citizen's default cache time is 15 minutes, which you can change in the config (see [Configuration](#configuration)). Cached item lifespans are extended whenever they're accessed unless you pass `resetOnAccess: false` or change that setting in the config.

Explicit lifespans override the configured default. Values such as `false`, `0`, an empty string, and `null` can also be cached; use `cache.exists()` to distinguish a stored `false` from a missing item. An omitted value or explicit `undefined` is not stored; for files, either causes citizen to read the file contents.

Currently, file caching requires `citizen.cache.static.enabled: true`. Files use the static lifespan default and the application reset default unless those options are supplied explicitly. File-reading options come from `citizen.cache.application`.

```js
// Cache a string in the default app scope for 15 minutes (default). Keys
// must be unique within a given scope.
app.cache.set({
  key: 'welcome-message',
  value: 'Welcome to my site.'
})

// Cache a string under a custom scope, which is used for retrieving or clearing
// multiple cache items at once. Keys must be unique within a given scope.
// Reserved scope names are "app", "routes", and "files".
app.cache.set({
  key: 'welcome-message',
  scope: 'site-messages',
  value: 'Welcome to our site.'
})

// Cache a string for the life of the application.
app.cache.set({
  key: 'welcome-message',
  value: 'Welcome to my site.',
  lifespan: 'application'
})

// Cache a file buffer using the file path as the key. This is a wrapper for
// fs.readFile and fs.readFileSync paired with citizen's cache function.
// Optionally, tell citizen to perform a synchronous file read operation and
// use an encoding different from the default (UTF-8).
app.cache.set({
  file: '/path/to/articles.txt',
  synchronous: true,
  encoding: 'CP-1252'
})

// Cache a file with a custom key. Optionally, parse the JSON and store the
// parsed object in the cache instead of the raw buffer. Expire the cache
// after 10 minutes, regardless of whether the cache is accessed or not.
app.cache.set({
  file: '/path/to/articles.json',
  key: 'articles',
  parseJSON: true,
  lifespan: 10,
  resetOnAccess: false
})
```

`app`, `routes`, and `files` are reserved scope names, so you can't use them for your own custom scopes.


### cache.exists(options)

This is a way to check for the existence of a given key or scope in the cache without resetting the cache timer on that item. Returns `false` if a match isn't found.

```js
// Check for the existence of the specified key
let keyExists = app.cache.exists({ key: 'welcome-message' })          // keyExists is true
let keyExists = app.cache.exists({ file: '/path/to/articles.txt' })   // keyExists is true
let keyExists = app.cache.exists({ file: 'articles' })                // keyExists is true
let keyExists = app.cache.exists({ key: 'foo' })                      // keyExists is false

// Check the specified scope for the specified key
let keyExists = app.cache.exists({
  scope: 'site-messages',
  key: 'welcome-message'
})
// keyExists is true

// Check if the specified scope exists and contains items
let scopeExists = app.cache.exists({
  scope: 'site-messages'
})
// scopeExists is true

// Check if the route cache has any instances of the specified route
let controllerExists = app.cache.exists({
  route: '/article'
})
```


### cache.get(options)

Retrieve an individual key or an entire scope. Returns `false` if the requested item doesn't exist. If `resetOnAccess` was true when the item was cached, using retrieve() will reset the cache clock and extend the life of the cached item. If a scope is retrieved, all items in that scope will have their cache timers reset.

Optionally, you can override the `resetOnAccess` attribute when retrieving a cache item by specifying it inline.

```js
// Retrieve the specified key from the default (app) scope
let welcomeMessage = app.cache.get({
  key: 'welcome-message'
})

// Retrieve the specified key from the specified scope and reset its cache timer
// even if resetOnAccess was initially set to false when it was stored
let welcomeMessage = app.cache.get({
  scope: 'site-messages',
  key: 'welcome-message',
  resetOnAccess: true
})

// Retrieve all keys from the specified scope
let siteMessages = app.cache.get({
  scope: 'site-messages'
})

// Retrieve a cached file
let articles = app.cache.get({
  file: '/path/to/articles.txt'
})

// Retrieve a cached file with its custom key
let articles = app.cache.get({
  file: 'articles'
})
```


### cache.clear(options)

Clear a cache object using a key or a scope.

```js
// Store some cache items

app.cache.set({
  key: 'welcome-message',
  scope: 'site-messages',
  value: 'Welcome to our site.'
})

app.cache.set({
  key: 'goodbye-message',
  scope: 'site-messages',
  value: 'Thanks for visiting!'
})

app.cache.set({
  file: '/path/to/articles.txt',
  synchronous: true
})

// Clear the welcome message from its custom scope cache
app.cache.clear({ scope: 'site-messages', key: 'welcome-message' })

// Clear all messages from the cache using their custom scope
app.cache.clear({ scope: 'site-messages' })

// Clear the articles cache from the file scope
app.cache.clear({ file: '/path/to/articles.txt' })
```

`cache.clear()` can also be used to delete cached requests and controller actions.

```js
app.cache.clear({
  route: '/article/My-Article/page/2'
})

// Request entries use the origin plus pathname, without a query string
app.cache.clear({ route: 'https://www.cleverna.me/article/id/237' })

// Clear the entire route scope
app.cache.clear({ scope: 'routes' })

// Clear the entire file scope
app.cache.clear({ scope: 'files' })

// Clear the entire cache
app.cache.clear()
```

Clearing is exact-match. A pathname clears that action key; the origin plus pathname clears that request key. Queries share these entries, so omit the query when clearing. Reordered path parameters remain distinct keys. Clearing one content type preserves the other types.


## Logs

citizen's `log()` function is exposed for use in your app via `app.log()`.

### log(options)

Logs to the console, a file, or both, according to the framework mode, configured categories, and per-call options.

Calls without a `type` use `debug`, which is disabled by default in production. Client and server error logging are enabled by default. In development, every call also produces console output. Enable categories with `citizen.logs.access`, `citizen.logs.debug`, and `citizen.logs.error.client` / `server`.

`citizen.logs.destination` defaults to `'file'`: enabled access records go to `access.log`, and enabled error and debug records go to `error.log`. Set it to `'stdio'` to send enabled access/debug records to stdout and client/server errors to stderr instead:

```js
// citizen.config.js
export default {
  citizen: {
    logs: {
      destination: 'stdio',
      access: true,
      error: { client: true, server: true },
      debug: false
    }
  }
}
```

Stdio output preserves labels, timestamps, dividers, and object inspection without adding ANSI colors; escape sequences supplied by the application are preserved. Development output and `console: true` use the same streams and emit each record once, even when its category is also enabled. Explicit console records with `type: 'error'` also use stderr; other custom types use stdout. With the default file destination, console output keeps its existing formatting and stdout behavior.

Configuration-loading and module-import messages are emitted before the logger is initialized and keep their existing output independently of this setting.

```js
app.log({
  // Optional. Categories are "debug" (default), "access",
  // "error:client", and "error:server".
  type: 'debug',

  // Optional string. Applies a label to your log item.
  label: 'Log output',

  // The content of your log. If it's anything other than a string or
  // number, log() will run util.inspect on it and dump the contents.
  content: someObject,

  // Optional. Forces console output, including in production.
  console: true,

  // Optional. Forces a file write, even with destination: 'stdio'.
  // Use true for the default filename, or a nonempty string for a custom name.
  file: 'my-log-file.log',

  // Optional. Disables the timestamp that normally appears in front of the log
  timestamp: false
})
```

An explicit filename selects the file for that record; `file: true` forces a write to `access.log` for access records and `error.log` for all other types. Neither suppresses console output or an enabled stdio category. Custom types such as `status` and `error` have no category switch, so use `console` or `file` to enable them in production. `console: false` and `file: false` do not disable output selected by development mode or category settings.

During `app.start()`, citizen attempts to check or create `app.config.citizen.directories.logs` before calling the application's `start` hook, even when all categories are disabled. With the `file` destination, preparation failures, including a path that is a regular file, stop startup with exit code 1. With `stdio`, they produce a warning on stderr and startup continues without log rotation. Successful preparation makes the directory available for subsequent explicit file writes.

After successful directory preparation, rotation remains controlled by `citizen.logs.maxFileSize` for both destinations; set it to `0` to disable rotation. Logging calls do not create directories themselves. An explicit file write is still attempted after a startup warning; if it fails, the logger reports the error to stderr and drops that record's file output without terminating the application.


## Debugging

**Warning: `development` mode is inherently insecure. Don't use it in a production environment.**

If `NODE_ENV=development` or `citizen.mode` is set to `development` in `citizen.config.js`, citizen dumps all major operations to the console.

The `citizen.development.debug.scope.*` settings select scopes for request logs, post-response logs, and configured HTML debug output, including the separate `query` scope.

You can also dump the request context to the view by setting `citizen.development.debug.view` in your config file to `true`, or use the `ctzn_debug` URL parameter on a per-request basis:

```js
// citizen.config.js: always dump debug output in the view
export default {
  citizen: {
    development: {
      debug: {
        view: true
      }
    }
  }
}
```

By default, citizen dumps the pattern's complete context. You can specify the exact object to debug with the `ctzn_inspect` URL parameter:

```
// Dumps the server params object
http://www.cleverna.me/article/id/237/page/2/ctzn_debug/true/ctzn_inspect/params

// Dumps the user's session scope
http://www.cleverna.me/article/id/237/page/2/ctzn_debug/true/ctzn_inspect/params.session

// Inspect query data using a path selector
http://www.cleverna.me/article/ctzn_debug/true/ctzn_inspect/params.query?code=abc&state=xyz
```

Selectors start with `params`, `request`, `response`, or `context` and support dot properties, quoted literal bracket keys, and nonnegative integer indexes, such as `params.query['a.b']` or `context.items[0]`. Calls, computed expressions, assignments, optional chaining, parentheses, other roots, and `__proto__`, `constructor`, or `prototype` segments are rejected before any property reads. Function values can be inspected but selectors cannot invoke them.

`ctzn_inspect` retains the existing citizen path encoding: its value is not URL-decoded. Spaces, double quotes, and Unicode characters are encoded in the path, and raw backslashes normalize to slashes. Selectors containing those characters or JavaScript string escapes cannot select their decoded keys through this URL control. To inspect query keys containing spaces or Unicode, select the whole `params.query` map.

Missing properties display `undefined`; invalid selectors and throwing getters display fixed diagnostics without failing the request or invoking the application error hook under either error policy. Ordinary reads retain accessor-backed fields such as `params.route.parsed.href`, `params.route.parsed.searchParams`, and `request.socket.remoteAddress`; trusted getters can run. The existing inspection formatting and HTML escaping still apply.

The debug output traverses objects 4 levels deep by default. To display deeper output, use the `citizen.development.debug.depth` setting in your config file or append `ctzn_debugDepth` to the URL. Debug rendering will take longer the deeper you go.

```js
// citizen.config.js
export default {
  citizen: {
    development: {
      debug: {
        depth: 6
      }
    }
  }
}

// URL
// http://www.cleverna.me/article/id/237/page/2/ctzn_debug/true/ctzn_debugDepth/4
```

In `development` mode, `ctzn_debug` enables per-request output unless configured debug views already enable it. Debug controls come from path parameters; query names such as `ctzn_debug` and `ctzn_inspect` remain ordinary query data. Values retain their existing truthiness: a nonempty string such as `false` is truthy. Debug output is disabled in production mode.


## Utilities

The util directory within the citizen package has some helpful utilities.

### scaffold

#### skeleton

Creates a complete skeleton of a citizen app with a functional index pattern and error templates.

```bash
$ node node_modules/citizen/util/scaffold.js skeleton
```

Resulting file structure:

```
.env
.env.example
.gitignore
citizen.config.js
package.json
app/
  controllers/
    hooks/
      application.js
      request.js
      response.js
      session.js
    routes/
      index.js
  helpers/
  models/
    index.js
  views/
    error/
      404.html
      500.html
      ENOENT.html
      error.html
    index.html
  start.js
web/
```

Run `node node_modules/citizen/util/scaffold.js skeleton -h` for options.

The scaffold preserves existing `.env`, `.env.example`, and `citizen.config.js` files. It fails without making changes if `app/` already exists.


#### pattern

Creates a complete citizen MVC pattern. The pattern command takes a pattern name and options:

```bash
$ node node_modules/citizen/util/scaffold.js pattern [options] [pattern]
```

For example, `node node_modules/citizen/util/scaffold.js pattern article` will create the following pattern:

```
app/
  controllers/
    routes/
      article.js
  models/
    article.js
  views/
    article/
      article.html
```

Use `node node_modules/citizen/util/scaffold.js pattern -h` to see all available options for customizing your patterns.
