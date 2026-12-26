import { DatabaseSync } from 'node:sqlite'
import { createHash, randomUUID } from 'node:crypto'
import { openSync, closeSync, writeFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const sha = data => createHash('sha256').update(data).digest('hex')
function check(ok) { if (!ok) throw Error('invalid') }

async function *pages(request, op) {
  let offset = 0
  do {
    const page = await request({op, offset})
    const rows = page[op === 'assets' ? 'assets' : 'records']
    check(Array.isArray(rows))
    if (page.nextOffset !== null) check(rows.length && page.nextOffset === offset + rows.length)
    yield rows
    offset = page.nextOffset
  } while (offset !== null)
}

async function chunks(request, op, id, info, consume) {
  const max = op === 'audio' ? 1048576 : 262144
  const hash = createHash('sha256')
  for (let offset = 0; offset < info.size;) {
    const length = Math.min(max, info.size - offset)
    const row = await request({op, id, offset, length})
    const part = Buffer.from(row.data, 'base64')
    check(row.id === id && row.size === info.size && row.offset === offset &&
      row.sha256 === info.sha256 && part.length === length && sha(part) === row.chunkSHA256)
    hash.update(part)
    consume(part)
    offset += length
  }
  check(hash.digest('hex') === info.sha256)
}

export async function connectPhone(call, expected) {
  const status = await call({op:'status'})
  check(status.schemaVersion === 1 && status.sourceDeviceID && status.snapshot)
  if (expected && expected !== status.sourceDeviceID) throw Error('different_device')
  const request = async payload => {
    const result = await call({...payload, snapshot:status.snapshot})
    check(result.sourceDeviceID === status.sourceDeviceID && result.snapshot === status.snapshot)
    return result
  }
  return {request, status}
}

export class Library {
  constructor(root) {
    this.root = root
    this.db = new DatabaseSync(join(root, 'library.sqlite'))
    this.db.exec(`
      PRAGMA busy_timeout=2500;
      CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, hash TEXT, kind TEXT, start TEXT, day TEXT, text TEXT, body TEXT);
      CREATE INDEX IF NOT EXISTS timeline ON records(start DESC);
      CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
    `)
  }
  get(key) { return this.db.prepare('SELECT value FROM meta WHERE key=?').get(key)?.value }
  set(key, value) { this.db.prepare('INSERT OR REPLACE INTO meta VALUES(?,?)').run(key, value) }
  status() {
    return {paired:!!this.get('device'), syncedAt:this.get('syncedAt') ?? null,
      count:this.db.prepare('SELECT count(*) AS n FROM records').get().n}
  }
  search(term, {kind='',day='',limit=10} = {}) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || (day && !/^\d{4}-\d{2}-\d{2}$/.test(day))) throw Error('usage')
    return this.db.prepare(`SELECT body FROM records WHERE (?='' OR kind=?) AND (?='' OR day=?)
      AND instr(lower(text),lower(?))>0 ORDER BY start DESC,id LIMIT ?`).all(kind,kind,day,day,term,limit)
      .map(({body}) => {
        const row = JSON.parse(body)
        const first = Math.max(0, row.text.toLowerCase().indexOf(term.toLowerCase()) - 100)
        return {...row,text:row.text.slice(first, first+500), truncated:first>0 || row.text.length>500}
      })
  }
  read(id) {
    const row = this.db.prepare('SELECT body FROM records WHERE id=?').get(id)
    if (!row) throw Error('missing')
    return JSON.parse(row.body)
  }
  async sync({request, status}) {
    const db = this.db
    if (status.sourceDeviceID !== this.get('device')) throw Error('different_device')
    let downloaded = 0, count = 0
    db.exec('BEGIN IMMEDIATE')
    try {
      if (status.snapshot !== this.get('snapshot')) {
        db.exec('CREATE TEMP TABLE seen(id TEXT PRIMARY KEY)')
        const mark = db.prepare('INSERT INTO seen VALUES(?)')
        const previous = db.prepare('SELECT hash FROM records WHERE id=?')
        const write = db.prepare('INSERT OR REPLACE INTO records VALUES(?,?,?,?,?,?,?)')
        const dates = new Map()
        for await (const page of pages(request, 'recordManifest')) {
          const changed = []
          for (const {id,recordTransfer} of page) {
            check(typeof id === 'string' && typeof recordTransfer.sha256 === 'string')
            mark.run(id)
            if (previous.get(id)?.hash !== recordTransfer.sha256) changed.push({id,info:recordTransfer})
            count++
          }
          for (let i = 0; i < changed.length; i += 100) {
            const group = changed.slice(i,i+100)
            const {records} = await request({op:'readRecords',ids:group.map(r=>r.id)})
            check(records.length === group.length)
            for (const [j, {id,info}] of group.entries()) {
              const entry = records[j]
              check(entry.id === id && Number.isSafeInteger(info.size) && info.size > 0 && info.size <= 67108864)
              const pieces = []
              if (entry.data) pieces.push(Buffer.from(entry.data, 'base64'))
              else await chunks(request, 'recordChunk', id, info, b => pieces.push(b))
              const bytes = Buffer.concat(pieces)
              check(bytes.length === info.size && sha(bytes) === info.sha256)
              const body = bytes.toString()
              const row = JSON.parse(body)
              check(row.id === id && typeof row.text === 'string' && typeof row.start === 'string')
              const zone = row.timeZone || 'UTC'
              if (!dates.has(zone)) dates.set(zone, new Intl.DateTimeFormat('sv-SE',{timeZone:zone}))
              write.run(id, info.sha256, row.kind, row.start, dates.get(zone).format(new Date(row.start)), row.text, body)
              downloaded++
            }
          }
        }
        check(count === status.recordCount)
        db.exec('DELETE FROM records WHERE id NOT IN (SELECT id FROM seen); DROP TABLE seen')
        this.set('snapshot',status.snapshot)
      }
      this.set('syncedAt',new Date().toISOString())
      db.exec('COMMIT')
      return {...this.status(),downloaded}
    } catch (e) { db.exec('ROLLBACK'); throw e }
  }
  async audio({request,status}, id) {
    if (status.access !== 'text-and-audio-read-only') throw Error('audio_access_denied')
    if (status.snapshot !== this.get('snapshot')) throw Error('snapshot_changed')
    for await (const rows of pages(request,'assets')) {
      const info = rows.find(x=>x.id === id)
      if (!info) continue
      check(Number.isSafeInteger(info.size) && info.size > 0 && /^[a-f0-9]{64}$/.test(info.sha256))
      const temp = join(this.root, randomUUID()+'.part')
      const file = join(this.root, info.sha256+'.m4a')
      const fd = openSync(temp,'wx',0o600)
      try {
        try { await chunks(request,'audio',id,info,b=>writeFileSync(fd,b)) }
        finally { closeSync(fd) }
        renameSync(temp,file)
        return {file, timeline:info.timeline}
      } finally { rmSync(temp,{force:true}) }
    }
    throw Error('missing')
  }
}
