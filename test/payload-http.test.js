import assert from 'node:assert/strict'
import test from 'node:test'
import { fixture, request } from './support/http-fixture.js'

const files = {
  'app/controllers/routes/body.js': `
    export const config = { controller: { contentTypes: ['application/json'], forms: { maxPayloadSize: 16 } }, large: { forms: { maxPayloadSize: 256 } }, upload: { forms: { maxPayloadSize: 4096 } }, invalid: { forms: { maxPayloadSize: 1.5 } }, stream: { streaming: { enabled: true }, contentTypes: ['text/event-stream'] } }
    export const handler = (params, request) => { process.send({ type: 'action' }); return { local: { payload: params.payload, form: params.form, raw: request.payload } } }
    export const upload = handler
    export const large = handler
    export const invalid = handler
    export const stream = () => { throw new Error('rejected body reached action') }
  `,
  'app/controllers/hooks/request.js': 'export const end = () => { process.send({ type: \'request-end\' }) }'
}

test('JSON UTF-8 survives split bytes, parameters, chunked transport, and exact byte limits', async t => {
  let app = await fixture(t, files), bytes = Buffer.from('{"x":"雪😀"}')
  assert.equal(bytes.length, 15)
  for ( let chunks of [undefined, [...bytes].map(byte => Buffer.from([byte]))] ) {
    let result = await request(app.port, '/body', { method: 'POST', headers: { 'content-type': 'Application/JSON; charset="UTF-8"', ...(chunks ? {} : { 'content-length': bytes.length }) }, body: chunks ? undefined : bytes, chunks })
    assert.equal(result.status, 200, result.body)
    assert.deepEqual(JSON.parse(result.body).body.payload, { x: '雪😀' })
    assert.equal(JSON.parse(result.body).body.raw, bytes.toString())
  }
  let exact = await request(app.port, '/body', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"x":"雪😀"} ' })
  assert.equal(exact.status, 200)
  let empty = await request(app.port, '/body', { method: 'DELETE' })
  assert.equal(empty.status, 200)
  assert.deepEqual(JSON.parse(empty.body).body.payload, {})
})

test('invalid JSON/UTF-8/charset and overflow are terminal client errors under exit', async t => {
  let app = await fixture(t, files, { errors: 'exit' })
  for ( let [body, type, status] of [
    ['{broken', 'application/json', 400],
    [Buffer.from([123, 34, 120, 34, 58, 34, 255, 34, 125]), 'application/json', 400],
    ['{}', 'application/json; charset=latin1', 415],
    ['12345678901234567', 'application/json', 413]
  ] ) {
    for ( let chunks of [undefined, [body]] ) {
      let result = await request(app.port, '/body', { method: 'POST', headers: { 'content-type': type, ...(chunks ? {} : { 'content-length': Buffer.byteLength(body) }) }, body: chunks ? undefined : body, chunks })
      assert.equal(result.status, status, result.body)
      assert.match(result.body, /"stack":/)
      if ( status === 413 ) {assert.equal(result.headers.connection, 'close')}
    }
  }
  assert.equal(app.messages.filter(message => ['action', 'request-end', 'error'].includes(message.type)).length, 0)
  assert.equal((await request(app.port, '/body')).status, 200)
})

test('per-action payload limits stay isolated; stream-only errors still return JSON', async t => {
  let app = await fixture(t, files), body = '{"value":"a longer body than sixteen bytes"}', options = { method: 'POST', body, headers: { 'content-type': 'application/json' } }
  assert.equal((await request(app.port, '/body/action/large', options)).status, 200)
  assert.equal((await request(app.port, '/body', options)).status, 413)
  let stream = await request(app.port, '/body/action/stream', options)
  assert.equal(stream.status, 413)
  assert.equal(stream.headers['content-type'], 'application/json')
  assert.equal(stream.headers['x-accel-buffering'], undefined)
  assert.equal((await request(app.port, '/body/action/invalid', options)).status, 500)
})

test('URL-encoded forms and multipart file bytes retain their existing representation', async t => {
  let app = await fixture(t, files)
  let form = await request(app.port, '/body', { method: 'POST', body: 'x=%E9%9B%AA', headers: { 'content-type': 'application/x-www-form-urlencoded' } })
  assert.deepEqual(JSON.parse(form.body).body.form, { x: '雪' })
  let multipart = Buffer.concat([Buffer.from('--test\r\nContent-Disposition: form-data; name="upload"; filename="bytes.bin"\r\nContent-Type: application/octet-stream\r\n\r\n'), Buffer.from([0, 128, 255]), Buffer.from('\r\n--test--\r\n')])
  let result = await request(app.port, '/body/action/large', { method: 'POST', body: multipart, headers: { 'content-type': 'multipart/form-data; boundary=test' } })
  assert.equal(result.status, 200, result.body)
  assert.deepEqual(Buffer.from(JSON.parse(result.body).body.form.upload[0].binary, 'latin1'), Buffer.from([0, 128, 255]))
})

test('overflow responds before the uploader finishes and leaves the server healthy', async t => {
  let { default: http } = await import('node:http'), app = await fixture(t, files),
      call = http.request({ hostname: '127.0.0.1', port: app.port, path: '/body', method: 'POST', headers: { 'content-type': 'application/json' } }),
      result = new Promise((resolve, reject) => {
        call.once('response', response => { response.resume(); response.once('end', () => resolve(response.statusCode)) })
        call.on('error', reject)
        call.setTimeout(2000, () => call.destroy(new Error('Overflow did not respond')))
      })
  call.write('x'.repeat(17))
  assert.equal(await result, 413)
  call.destroy()
  assert.equal((await request(app.port, '/body')).status, 200)
})

test('browser multipart preserves UTF-8 fields, filenames and file bytes', async t => {
  let app = await fixture(t, files), body = new FormData(), title = 'Café 雪 “notes”',
      bytes = Buffer.from([0, 13, 10, 128, 255]), filename = 'résumé 雪.txt'
  body.set('previousTitle', title)
  body.set('説明', title)
  body.append('files', new Blob([bytes]), filename)
  body.append('files', new Blob(['second']), filename)
  let result = await fetch('http://127.0.0.1:' + app.port + '/body/action/upload', { method: 'POST', body })
  assert.equal(result.status, 200)
  let { form, raw } = (await result.json()).body
  assert.ok(Buffer.from(raw, 'latin1').includes(Buffer.from(title)))
  assert.ok(Buffer.from(raw, 'latin1').includes(bytes))
  assert.equal(form.previousTitle, title)
  assert.equal(form['説明'], title)
  assert.deepEqual(Buffer.from(form.files[0].binary, 'latin1'), bytes)
  assert.equal(form.files[0].filename, filename)
  assert.deepEqual(form.files.map(file => file.filename), [filename, filename])
  assert.equal(form.files[1].binary, 'second')
})

test('multipart treats punctuation in filenames as literal header values', async t => {
  let app = await fixture(t, files), body = new FormData(),
      filenames = ['R&D plan.pdf', 'Q&A.docx', 'C++ notes.txt', 'résumé; final %20.txt']

  for ( let filename of filenames ) {
    body.append('files', new Blob(['x']), filename)
  }

  let result = await fetch('http://127.0.0.1:' + app.port + '/body/action/upload', { method: 'POST', body })
  assert.equal(result.status, 200)
  assert.deepEqual((await result.json()).body.form.files.map(file => file.filename), filenames)
})

test('multipart distinguishes a named empty file from an unselected input and preserves repeated fields', async t => {
  let app = await fixture(t, files), body = new FormData()
  body.append('emptyText', '')
  body.append('unselected', new Blob([]), '')
  body.append('emptyFile', new Blob([]), 'empty.txt')
  body.append('tag', 'first')
  body.append('tag', 'last')
  let result = await fetch('http://127.0.0.1:' + app.port + '/body/action/upload', { method: 'POST', body })
  assert.equal(result.status, 200)
  assert.deepEqual((await result.json()).body.form, { emptyFile: [{ filename: 'empty.txt', contentType: 'application/octet-stream', binary: '' }], tag: 'last' })
})

test('multipart keeps complete parts when the final boundary is missing', async t => {
  let app = await fixture(t, files), headers = { 'content-type': 'multipart/form-data; boundary=parts' },
      field = name => '--parts\r\nContent-Disposition: form-data; name="' + name + '"\r\n\r\nvalue\r\n'
  for ( let [body, expected] of [['no boundary', {}], [field('first') + field('unfinished'), { first: 'value' }]] ) {
    let result = await request(app.port, '/body/action/upload', { method: 'POST', headers, body })
    assert.equal(result.status, 200)
    assert.deepEqual(JSON.parse(result.body).body.form, expected)
  }
})
