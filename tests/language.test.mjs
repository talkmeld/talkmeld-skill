import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { messages } from '../scripts/language.mjs'

test('English default, shared preference, temporary override and isolated install', t => {
  const dir = mkdtempSync(join(tmpdir(), 'talkmeld-language-'))
  t.after(() => rmSync(dir,{recursive:true,force:true}))
  const cli = fileURLToPath(new URL('../scripts/talkmeld.mjs', import.meta.url))
  const run = (args, lang='', entry=cli) => {
    const env = {...process.env, HOME:dir, USERPROFILE:dir, LOCALAPPDATA:dir, CODEX_HOME:dir, CLAUDE_CONFIG_DIR:'',
      LANG:'ja_JP.UTF-8', TALKMELD_LANG:lang, NODE_NO_WARNINGS:'1'}
    return spawnSync(process.execPath,[entry,...args],{env,encoding:'utf8'})
  }
  const status = (lang, entry) => JSON.parse(run(['status'],lang,entry).stdout).language
  assert.equal(status(),'en')
  assert.equal(run(['bad']).stderr.trim(),messages.en.usage)
  for (const code of ['zh','ja','es','en']) {
    assert.deepEqual(Object.keys(messages[code]).sort(),Object.keys(messages.en).sort())
    assert.equal(run(['language',code]).status,0)
    assert.equal(status(),code)
    assert.equal(run(['bad']).stderr.trim(),messages[code].usage)
  }
  assert.equal(run(['language','zh-CN']).status,0)
  assert.equal(status('es'),'es')
  assert.equal(run(['language','bad']).status,1)
  assert.equal(status(),'zh')
  for (const target of ['codex','claude']) {
    assert.equal(run(['install',target]).status,0)
    const root = join(dir,target==='codex' ? '' : '.claude','skills','talkmeld','scripts')
    assert.ok(existsSync(join(root,'language.mjs')))
    assert.equal(status('',join(root,'talkmeld.mjs')),'zh')
    assert.equal(run(['install',target]).status,1)
  }
})
