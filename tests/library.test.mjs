import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {Library,connectPhone} from '../scripts/library.mjs'
import {endpoint} from '../scripts/link.mjs'

function fixture(snapshot,text,corrupt=false) {
  const data = Buffer.from(JSON.stringify({id:'a',kind:'transcript',text,
    start:'2026-01-14T23:00:00Z',timeZone:'Asia/Shanghai'}))
  const recordTransfer = {size:data.length,sha256:createHash('sha256').update(data).digest('hex')}
  const envelope = {schemaVersion:1,sourceDeviceID:'one',snapshot}
  return async ({op,snapshot:requested})=>{
    if(op==='status') return {...envelope,recordCount:text ? 1 : 0,access:'text-only-read-only'}
    assert.equal(requested,snapshot)
    if(op==='recordManifest') return {...envelope,records:text ? [{id:'a',recordTransfer}] : [],nextOffset:null}
    assert.equal(op,'readRecords')
    return {...envelope,records:[{id:'a',data:corrupt?'AA==':data.toString('base64')}]}
  }
}

test('local sync, device binding, search, rollback and deletion', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'talkmeld-test-'))
  const lib=new Library(dir)
  t.after(()=>{lib.db.close();rmSync(dir,{recursive:true})})
  const call=fixture('first','项目预算')
  await assert.rejects(connectPhone(call,'other'),/different_device/)
  const phone=await connectPhone(call)
  lib.set('device',phone.status.sourceDeviceID)
  assert.equal((await lib.sync(phone)).downloaded,1)
  assert.equal((await lib.sync(phone)).downloaded,0)
  assert.equal(lib.search('预算',{day:'2026-01-15',kind:'transcript'}).length,1)
  assert.equal(lib.search('预算',{day:'2026-01-14'}).length,0)
  await assert.rejects(lib.audio(phone,'unused'),/audio_access_denied/)
  await assert.rejects(lib.sync(await connectPhone(fixture('broken','修改',true))),/invalid/)
  assert.equal(lib.read('a').text,'项目预算')
  assert.equal((await lib.sync(await connectPhone(fixture('new','修改')))).downloaded,1)
  assert.equal((await lib.sync(await connectPhone(fixture('empty','')))).count,0)
  assert.equal(lib.search('修改').length,0)
})
test('connection addresses',()=>{
  assert.equal(endpoint('phone.local.:1234').port,1234)
  assert.equal(endpoint('192.168.1.1:1234').port,1234)
  for (const v of ['invalid','phone.local:0','phone.local:99999','phone.local:80:90']) assert.throws(()=>endpoint(v))
})
