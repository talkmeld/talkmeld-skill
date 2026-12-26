import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync, readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Library} from '../scripts/library.mjs'

const source = fileURLToPath(new URL('../scripts/talkmeld.mjs',import.meta.url))
const roots = {
  codex: '.codex', claude: '.claude', openclaw: '.openclaw', gemini: '.gemini',
  cursor: '.cursor', opencode: join('.config','opencode'), copilot: '.copilot'
}

function sandbox(t) {
  const home = mkdtempSync(join(tmpdir(),'Talkmeld local test '))
  t.after(() => rmSync(home,{recursive:true,force:true}))
  const env = {...process.env, HOME:home, USERPROFILE:home, LOCALAPPDATA:home, NODE_NO_WARNINGS:'1',
    CODEX_HOME:'', CLAUDE_CONFIG_DIR:'', XDG_CONFIG_HOME:'', OPENCLAW_STATE_DIR:'', TALKMELD_LANG:''}
  function run(args, cli=source) {
    return spawnSync(process.execPath,[cli,...args],{cwd:home,env,encoding:'utf8'})
  }
  return {home,env,run}
}

test('each target installs only its own executable skill and reads the same offline index', t => {
  const {home,run} = sandbox(t)
  assert.equal(run(['language','ja']).status,0)
  const root = process.platform === 'win32' ? join(home,'Talkmeld') :
    join(home,'Library','Application Support','Talkmeld','Workflow')
  const lib = new Library(root)
  const row = {id:'sample',kind:'transcript',text:'Saffron launch',start:'2026-01-01T10:00:00Z'}
  lib.db.prepare('INSERT INTO records VALUES(?,?,?,?,?,?,?)').run(
    row.id,'fixture',row.kind,row.start,'2026-01-01',row.text,JSON.stringify(row))
  lib.set('device','synthetic')
  lib.db.close()
  for (const [target,base] of Object.entries(roots)) {
    const folder = join(home,base,'skills','talkmeld')
    assert.ok(!existsSync(folder))
    const installed = run(['install',target])
    assert.equal(installed.status,0,installed.stderr)
    assert.equal(JSON.parse(installed.stdout).installed,target)
    assert.deepEqual(readdirSync(folder).sort(),['SKILL.md','scripts'])
    assert.deepEqual(readdirSync(join(folder,'scripts')).sort(),['language.mjs','library.mjs','link.mjs','talkmeld.mjs'])
    const cli = join(folder,'scripts','talkmeld.mjs')
    const status = JSON.parse(run(['status'],cli).stdout)
    assert.ok(status.paired)
    assert.equal(status.language,'ja')
    assert.deepEqual(JSON.parse(run(['search','saffron'],cli).stdout).records.map(r=>r.id),['sample'])
    assert.deepEqual(JSON.parse(run(['read','sample'],cli).stdout),row)
    const file = join(folder,'SKILL.md')
    writeFileSync(file,'local changes')
    assert.equal(run(['install',target]).status,1)
    assert.equal(readFileSync(file,'utf8'),'local changes')
  }
  assert.equal(existsSync(join(home,'.agents','skills','talkmeld')),false)
})

test('custom roots and invalid install requests', t => {
  const {home,env,run} = sandbox(t)
  for (const args of [[],['all'],['../outside'],['toString'],['cursor','copilot']]) {
    assert.equal(run(['install',...args]).status,1)
  }
  for (const [target,key] of [['openclaw','OPENCLAW_STATE_DIR'],['opencode','XDG_CONFIG_HOME'],
      ['claude','CLAUDE_CONFIG_DIR'],['codex','CODEX_HOME']]) {
    env[key] = join(home,'custom',key)
    assert.equal(run(['install',target]).status,0)
    assert.ok(existsSync(join(env[key],target==='opencode'?'opencode':'','skills','talkmeld','SKILL.md')))
  }
  for (const root of Object.values(roots)) assert.ok(!existsSync(join(home,root,'skills','talkmeld')))
})
