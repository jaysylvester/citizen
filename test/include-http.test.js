import assert from 'node:assert/strict'
import test from 'node:test'
import { fixture, request, until } from './support/http-fixture.js'


test('direct and included actions share complete rendered subtrees in either cache order', async t => {
  for ( let directFirst of [false, true] ) {
    let app = await fixture(t, {
      'app/controllers/routes/article.js': `
        export const handler = params => ({
          local: { title: 'Wrapper' }, include: { header: params.url.callback ? '/_header/callback/show' : '/_header' }
        })
      `,
      'app/controllers/routes/_header.js': `
        const include = { nav: { controller: '_nav', action: 'links', view: 'menu' } }
        export const handler = () => {
          process.send({ type: 'header' })
          return { local: { title: 'Home' }, navigation: { text: 'A & B' }, include, cache: { action: {} } }
        }
      `,
      'app/controllers/routes/_nav.js': `
        export const links = (params, request, response, context) => {
          process.send({ type: 'nav' })
          return {
            local: { text: context.navigation.text }, header: { 'X-Nav': 'ignored' }, cookie: { nav: 'ignored' },
            redirect: '/ignored', next: '/missing'
          }
        }
      `,
      'app/views/article.html': '<main>${include.header}</main>',
      'app/views/_header.html': '<header>${local.title}${include.nav}</header>',
      'app/views/menu.html': '<nav>${local.text}</nav>'
    })
    for ( let accept of ['text/html', 'text/plain', 'application/json', 'application/javascript'] ) {
      let jsonp = accept === 'application/javascript',
          header = '<header>Home<nav>' + (accept === 'text/html' ? 'A &amp; B' : 'A & B') + '</nav></header>',
          data = { title: 'Home', include: { nav: { text: 'A & B' } } }

      for ( let direct of [directFirst, !directFirst, false] ) {
        let route = (direct ? '/_header' : '/article') + (jsonp ? '/callback/show' : ''),
            result = await request(app.port, route, { headers: { accept } })
        assert.equal(result.status, 200, result.body)
        assert.equal(result.headers['x-nav'], undefined)
        assert.equal(result.headers['set-cookie'], undefined)
        if ( jsonp || accept === 'application/json' ) {
          let json = JSON.stringify(direct ? { _header: data } : { article: { title: 'Wrapper', include: { header: data } } })
          assert.equal(result.body, jsonp ? 'show(' + json + ');' : json)
        } else {
          assert.equal(result.body, direct ? header : '<main>' + header + '</main>')
        }
      }
    }
    await until(() => app.messages.filter(message => message.type === 'end').length === 12)
    assert.equal(app.messages.filter(message => message.type === 'header').length, 4)
    assert.equal(app.messages.filter(message => message.type === 'nav').length, 4)
  }
})


test('only custom context flows down each include branch, isolated from siblings and the main chain', async t => {
  let app = await fixture(t, {
    'app/controllers/hooks/request.js': `
      export const start = () => ({ presentation: { target: '/document', locale: 'en' } })
    `,
    'app/controllers/routes/preview.js': `
      export const handler = (params, request, response, context) => ({
        local: { title: 'Wrapper' }, presentation: { mode: 'preview' },
        include: { content: context.presentation.target, sibling: '/inspect' },
        cookie: { wrapper: 'yes' }, view: false, next: '/tail'
      })
    `,
    'app/controllers/routes/document.js': `
      export const handler = (params, request, response, context) => {
        context.presentation.locale = 'changed'
        return {
          local: { title: 'Document', keys: Object.keys(context) },
          document: { recipients: ['Pat'], privateField: 'internal' },
          presentation: { mode: 'document' },
          include: { edit: '/edit', summary: '/inspect' },
          view: false, cache: { action: {} }, header: { 'X-Child': 'ignored' },
          redirect: '/ignored', session: { child: true }, next: '/ignored'
        }
      }
    `,
    'app/controllers/routes/edit.js': `
      export const handler = (params, request, response, context) => {
        context.document.recipients.push('Sam')
        context.presentation.mode = 'edited'
        return { edited: true }
      }
    `,
    'app/controllers/routes/inspect.js': `
      export const handler = (params, request, response, context) => ({
        local: { keys: Object.keys(context).sort(), presentation: context.presentation, recipients: context.document?.recipients }
      })
    `,
    'app/controllers/routes/tail.js': `
      export const handler = (params, request, response, context) => ({
        local: { presentation: context.presentation, document: context.document, edited: context.edited }
      })
    `
  }, { contentTypes: ['application/json'] })

  let result = await request(app.port, '/preview'),
      presentation = { target: '/document', locale: 'en', mode: 'preview' }

  assert.equal(result.status, 200, result.body)
  assert.deepEqual(JSON.parse(result.body), {
    preview: { title: 'Wrapper', include: {
      content: { title: 'Document', keys: ['presentation'], include: {
        edit: {},
        summary: { keys: ['document', 'presentation'], presentation: { ...presentation, mode: 'document' }, recipients: ['Pat'] }
      } },
      sibling: { keys: ['presentation'], presentation }
    } },
    tail: { presentation }
  })
})


test('nested siblings run concurrently with independent inherited parameters and configuration', async t => {
  let app = await fixture(t, {
    'app/controllers/routes/page.js': `
      export const handler = params => ({
        local: { url: params.url, query: params.query }, include: { block: '/block/page/2?color=blue' }
      })
    `,
    'app/controllers/routes/block.js': `
      export const config = { controller: { marker: 'block' } }
      export const handler = params => ({
        local: { url: params.url, query: params.query },
        include: { first: '/item/page/3?color=green', second: { controller: 'item' } }
      })
    `,
    'app/controllers/routes/item.js': `
      let ready, both = new Promise(resolve => { ready = resolve })
      export const handler = async params => {
        let local = { page: params.url.page, color: params.query.color, id: params.url.id,
                      lang: params.query.lang, marker: params.config.citizen.marker }
        params.url.page = 'changed'
        params.query.color = 'changed'
        if ( local.page === '3' ) await both
        else ready()
        return { view: false, local, include: { label: '/label' } }
      }
    `,
    'app/controllers/routes/label.js': `
      export const handler = () => ({ local: { value: 'shared' }, cache: { action: {} } })
    `
  })
  for ( let i = 0; i < 2; i++ ) {
    let result = await request(app.port, '/page/id/1?lang=en&color=red', { headers: { accept: 'application/json' } }),
        page = JSON.parse(result.body).page,
        label = { value: 'shared' }

    assert.deepEqual(page, {
      url: { id: '1' }, query: { lang: 'en', color: 'red' },
      include: { block: {
        url: { id: '1', page: '2' }, query: { lang: 'en', color: 'blue' },
        include: {
          first: { page: '3', color: 'green', id: '1', lang: 'en', include: { label } },
          second: { page: '2', color: 'blue', id: '1', lang: 'en', include: { label } }
        }
      } }
    })
  }
})


test('nested includes stay separate from the controller chain and layout on misses and hits', async t => {
  let app = await fixture(t, {
    'app/controllers/routes/page.js': `
      export const handler = () => ({
        scope: 'page', include: { panel: '/panel' }, cache: { action: {} }, next: '/tail'
      })
    `,
    'app/controllers/routes/tail.js': `
      export const handler = (params, request, response, context) => ({
        view: false, local: { scope: context.scope, includes: Object.hasOwn(context, 'include') }
      })
    `,
    'app/controllers/routes/layout.js': 'export const handler = () => ({ include: { panel: \'/panel\' } })',
    'app/controllers/routes/panel.js': 'export const handler = () => ({ scope: \'panel\', include: { name: \'/name\' } })',
    'app/controllers/routes/name.js': 'export const handler = () => ({ scope: \'name\', local: { value: \'Menu\' } })',
    'app/views/page.html': '<main>${include.panel}</main>',
    'app/views/layout.html': '${include.panel}${{route.chain.page.output}}',
    'app/views/panel.html': '<div>${include.name}</div>',
    'app/views/name.html': '${local.value}'
  }, { layout: { controller: 'layout' } })

  for ( let i = 0; i < 2; i++ ) {
    let html = await request(app.port, '/page'),
        json = await request(app.port, '/page', { headers: { accept: 'application/json' } }),
        panel = { include: { name: { value: 'Menu' } } }

    assert.equal(html.body, '<div>Menu</div><main><div>Menu</div></main>')
    assert.deepEqual(JSON.parse(json.body), {
      page: { include: { panel } },
      tail: { scope: 'page', includes: false },
      layout: { include: { panel } }
    })
  }
})


test('include cycles and depth overflow report the branch, counting cached includes as one level', async t => {
  let app = await fixture(t, {
    'app/controllers/routes/loop.js': 'export const handler = () => ({ include: { child: \'/back\' } })',
    'app/controllers/routes/back.js': 'export const handler = () => ({ include: { parent: { controller: \'loop\' } } })',
    'app/controllers/routes/tree.js': `
      export const handler = params => {
        let level = Number(params.url.level)
        if ( params.route.queryParams.clear ) app.cache.clear({ route: '/tree/level/2' })
        if ( !level ) return { local: { leaf: true } }
        return {
          include: { child: '/tree/level/' + (level - 1) },
          ...(level === 2 ? { cache: { action: {} } } : {})
        }
      }
    `
  }, { includes: { maxDepth: 2 }, contentTypes: ['application/json'] })

  let loop = await request(app.port, '/loop'),
      deep = await request(app.port, '/tree/level/3'),
      valid = await request(app.port, '/tree/level/2')
  assert.equal(loop.status, 500)
  assert.match(JSON.parse(loop.body).error.error.message, /circular include.*\/loop -> \/back -> \/loop/i)
  assert.equal(deep.status, 500)
  assert.match(JSON.parse(deep.body).error.error.message, /maximum include depth.*2.*\/tree\/level\/3 -> .*\/tree\/level\/0/i)
  assert.equal(valid.status, 200)
  assert.equal(JSON.parse(valid.body).tree.include.child.include.child.leaf, true)

  // The direct request cached level 2 with both of its children already resolved.
  let warm = await request(app.port, '/tree/level/3'),
      atLimit = await request(app.port, '/tree/level/4'),
      beyondLimit = await request(app.port, '/tree/level/5'),
      cleared = await request(app.port, '/tree/level/3?clear=1')

  assert.equal(warm.status, 200)
  assert.deepEqual(JSON.parse(warm.body).tree.include.child, JSON.parse(valid.body).tree)
  assert.equal(atLimit.status, 200)
  assert.equal(beyondLimit.status, 500)
  assert.match(JSON.parse(beyondLimit.body).error.error.message, /maximum include depth.*\/tree\/level\/2$/i)
  assert.equal(cleared.status, 500)
  assert.equal(JSON.parse(cleared.body).error.error.message, JSON.parse(deep.body).error.error.message)
})


test('failed nested actions and forbidden streams do not cache incomplete parents', async t => {
  let app = await fixture(t, {
    'app/controllers/routes/page.js': 'export const handler = () => ({ include: { block: \'/block\' }, cache: { request: {} } })',
    'app/controllers/routes/block.js': 'export const handler = () => ({ include: { item: \'/item\' }, cache: { action: {} } })',
    'app/controllers/routes/item.js': `
      export const handler = (params, request) => {
        if ( request.headers.fail ) throw new Error('nested failure')
        if ( request.headers.stream ) return {
          [Symbol.asyncIterator]() { return this },
          next() { throw new Error('unexpected pull') },
          return() { process.send({ type: 'disposed' }); return { done: true } }
        }
        return { local: { ok: true } }
      }
    `
  }, { contentTypes: ['application/json'] })

  for ( let [header, message] of [['fail', 'nested failure'], ['stream', 'Includes cannot return streams.']] ) {
    let result = await request(app.port, '/page', { headers: { [header]: 'yes' } })
    assert.equal(result.status, 500)
    assert.equal(JSON.parse(result.body).error.error.message, message)
  }
  let success = await request(app.port, '/page')
  assert.equal(JSON.parse(success.body).page.include.block.include.item.ok, true)
  assert.equal((await request(app.port, '/page', { headers: { fail: 'yes' } })).body, success.body)
  await until(() => app.messages.some(message => message.type === 'disposed'))
  assert.equal(app.messages.filter(message => message.type === 'error').length, 2)
})
