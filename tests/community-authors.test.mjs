import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { communityIndex, syncCommunityAuthors } from '../tools/community-authors.mjs'
import { pluginContributors } from '../docs/data/plugin-display.mjs'

test('only registered, released plugins add credits and each GitHub owner gets one local portrait', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'dd-credits-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const ids = ['one', 'two', 'unreleased']
  const records = ids.map((id, i) => ({ id, author: 'example', repository: (i ? 'example' : 'Example') + '/' + id }))
  const index = communityIndex([
    { name: 'README.md' }, ...ids.map((id, i) => ({ name: id + '.json', sha: String(i).repeat(40) }))
  ])
  const plugins = [{ id: 'official', name: 'Official' }, { id: 'one', name: 'First' }, { id: 'two', name: 'Second' }]
  const portrait = await readFile(new URL('../docs/public/contributors/Mrhaimian.png', import.meta.url))
  let images = 0
  const request = async (url, options) => {
    if (url.startsWith('https://avatars.githubusercontent.com/')) {
      assert.equal(options.headers?.Authorization, undefined)
      images++
      return new Response(portrait, { headers: { 'content-type': 'image/png' } })
    }
    const i = Number(url.split('/').at(-1)[0])
    assert.ok(i < 2, 'never fetch unpublished entries')
    return Response.json({ content: Buffer.from(JSON.stringify(records[i])).toString('base64') })
  }
  await syncCommunityAuthors(plugins, index, dir, request)
  assert.equal(plugins[0].communityAuthor, undefined)
  assert.equal(plugins[1].communityAuthor, 'Example')
  assert.equal(plugins[2].communityAuthor, 'Example')
  const people = pluginContributors(plugins).filter(person => person.login.toLowerCase() === 'example')
  assert.equal(people.length, 1)
  assert.deepEqual(people[0].works, ['First', 'Second'])
  assert.deepEqual(await readFile(join(dir, people[0].avatar)), portrait)
  await syncCommunityAuthors(plugins, index, dir, request)
  assert.equal(images, 1)
  records[0] = { id: 'one', author: 'NewUser', repository: 'NewUser/test' }
  await syncCommunityAuthors(plugins, index, dir, async (url, options) =>
    url.startsWith('https://avatars.githubusercontent.com/') ? new Response(null, { status: 503 }) : request(url, options))
  assert.equal(plugins[1].communityAuthor, 'NewUser')
  assert.equal(plugins[1].communityAvatar, null)
  records[0].repository = 'SomeoneElse/one'
  await assert.rejects(syncCommunityAuthors(plugins, index, dir, request), /Invalid community author/)
  records[0].repository = '../one'
  records[0].author = '..'
  await assert.rejects(syncCommunityAuthors(plugins, index, dir, request), /Invalid community author/)
})

test('retain historical credits, omit the removed profile and group by account regardless of casing', () => {
  const people = pluginContributors([
    { id: 'a', name: 'One', communityAuthor: 'Example', communityAvatar: 'Example.png' },
    { id: 'b', name: 'Two', communityAuthor: 'EXAMPLE', communityAvatar: 'Example.png' },
    { id: 'c', name: 'Other', communityAuthor: 'sarff11' }
  ])
  assert.deepEqual(people.find(p => p.login === 'Example').works, ['One', 'Two'])
  assert.equal(people.filter(p => p.login.toLowerCase() === 'example').length, 1)
  assert.ok(!people.some(p => p.login.toLowerCase() === 'sarff11'))
  assert.ok(people.some(p => p.login === 'reon-nynes'))
})
