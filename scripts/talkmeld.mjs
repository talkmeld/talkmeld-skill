import { messages, language } from './language.mjs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync, copyFileSync, constants } from 'node:fs'
import { discover, password, save, transport, endpoint } from './link.mjs'
import { Library, connectPhone } from './library.mjs'

process.umask(0o077)
const here = dirname(fileURLToPath(import.meta.url))
// Use per-assistant roots. Shared .agents directories can expose the skill to
// other clients even when the user asked to install it in only one app.
const home = homedir()
const roots = new Map([
  ['codex',process.env.CODEX_HOME || join(home,'.codex')],
  ['claude',process.env.CLAUDE_CONFIG_DIR || join(home,'.claude')],
  ['openclaw',process.env.OPENCLAW_STATE_DIR || join(home,'.openclaw')],
  ['gemini',join(home,'.gemini')],
  ['cursor',join(home,'.cursor')],
  ['opencode',join(process.env.XDG_CONFIG_HOME || join(home,'.config'),'opencode')],
  ['copilot',join(home,'.copilot')]
])

function install(target) {
  const base = roots.get(target)
  if (!base) throw Error('usage')
  const parent = join(base,'skills')
  const dest = join(parent,'talkmeld')
  if (resolve(here,'..') !== resolve(dest)) {
    mkdirSync(parent,{recursive:true})
    try { mkdirSync(dest) } catch (e) {
      if (e.code === 'EEXIST') throw Error('installed')
      throw e
    }
    // Make the skill discoverable only once its runtime files are in place.
    mkdirSync(join(dest,'scripts'))
    for (const f of ['scripts/link.mjs','scripts/language.mjs','scripts/library.mjs','scripts/talkmeld.mjs','SKILL.md']) {
      copyFileSync(join(here,'..',f),join(dest,f),constants.COPYFILE_EXCL)
    }
  }
  return {installed:target,skill:'talkmeld'}
}

let text = messages.en

async function main([cmd, ...args]) {
  const root = process.platform === 'win32' ? join(process.env.LOCALAPPDATA,'Talkmeld') :
    join(homedir(),'Library','Application Support','Talkmeld','Workflow')
  mkdirSync(root,{recursive:true,mode:0o700})
  const lib = new Library(root)
  try {
    const saved = lib.get('language') || 'en'
    const selected = Object.hasOwn(messages, saved) ? saved : 'en'
    text = messages[selected]
    const active = process.env.TALKMELD_LANG && cmd !== 'language' ? language(process.env.TALKMELD_LANG) : selected
    text = messages[active]
    if (cmd === 'language') {
      if (args.length > 1) throw Error('usage')
      if (args.length) lib.set('language', language(args[0]))
      return {language:args.length ? language(args[0]) : selected}
    }
    if (cmd === 'install') {
      if (args.length !== 1) throw Error('usage')
      return install(args[0])
    }
    if (cmd === 'status') return {...lib.status(), language:active}
    if (cmd === 'read' && args[0]) return lib.read(args[0])
    if (cmd === 'search') {
      const term = args.shift() ?? ''
      const options = {}
      while (args.length) {
        const flag = args.shift()
        if (!['--date','--kind','--limit'].includes(flag) || !args.length) throw Error('usage')
        const value = args.shift()
        if (flag === '--date') options.day = value
        if (flag === '--kind') options.kind = value
        if (flag === '--limit') options.limit = Number(value)
      }
      return {syncedAt:lib.get('syncedAt') ?? null,records:lib.search(term,options)}
    }
    if (!['pair','sync','audio'].includes(cmd)) throw Error('usage')
    const id = cmd === 'audio' ? args.shift() : undefined
    const device = lib.get('device')
    if (!device && cmd !== 'pair') throw Error('credential')
    if (args.length > 1) throw Error('usage')
    const addr = args[0] || (process.platform === 'darwin' ? await discover() : lib.get('address'))
    if (!addr) throw Error('address')
    endpoint(addr)
    const key = password(cmd === 'pair',text)
    const phone = await connectPhone(transport(addr,key),device)
    if (cmd === 'pair') {
      save(key)
      lib.set('device',phone.status.sourceDeviceID)
      lib.set('address',addr)
      return {paired:true,access:phone.status.access,records:phone.status.recordCount}
    }
    if (cmd === 'audio') return await lib.audio(phone,id)
    const result = await lib.sync(phone)
    lib.set('address',addr)
    return result
  } finally { lib.db.close() }
}

main(process.argv.slice(2)).then(result=>console.log(JSON.stringify(result))).catch(e=>{
  console.error(Object.hasOwn(text,e.message) ? text[e.message] : text.failed)
  process.exitCode = 1
})
