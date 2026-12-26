import { messages } from './language.mjs'
import { spawn, spawnSync } from 'node:child_process'
import { hkdfSync } from 'node:crypto'
import { isIPv4 } from 'node:net'
import { connect } from 'node:tls'

export function endpoint(address) {
  const [host, port, ...extra] = address.split(':')
  if (extra.length || !/^\d{1,5}$/.test(port) || +port < 1 || +port > 65535 ||
      !(isIPv4(host) || /^[a-z\d-]+\.local\.?$/i.test(host))) throw Error('address')
  return { host, port: +port }
}

export function discover() {
  if (process.platform !== 'darwin') throw Error('address')
  return new Promise((resolve, reject) => {
    const proc = spawn('/usr/bin/dns-sd', ['-L', 'Talkmeld', '_talkmeld-link._tcp', 'local.'], { stdio: ['ignore','pipe','ignore'] })
    const timeout = setTimeout(() => proc.kill(), 4500)
    let out = ''
    proc.stdout.on('data', part => {
      out += part
      const match = out.match(/can be reached at ([a-z\d-]+\.local\.:\d+) /i)
      if (match) {
        resolve(match[1])
        proc.kill()
      }
    })
    proc.on('error', () => reject(Error('address')))
    proc.on('close', () => { clearTimeout(timeout); reject(Error('address')) })
  })
}

// Only the authenticated PSK cipher is enabled. No certificate or plaintext fallback.
export function transport(address, password) {
  const peer = endpoint(address)
  const identity = 'talkmeld-workflow-link-v2'
  const psk = Buffer.from(hkdfSync('sha256', password, identity, 'tls-psk', 32))
  return payload => new Promise((resolve, reject) => {
    const cipher = 'ECDHE-PSK-CHACHA20-POLY1305'
    const socket = connect({
      ...peer, minVersion: 'TLSv1.2', maxVersion: 'TLSv1.2',
      ciphers: cipher, pskCallback: () => ({identity, psk}),
      checkServerIdentity: () => undefined
    })
    const timer = setTimeout(() => fail('offline'), 18000)
    function fail(code) { socket.destroy(); reject(Error(code)) }
    socket.on('error', () => fail('offline'))
    socket.on('close', () => { clearTimeout(timer); reject(Error('offline')) })
    socket.once('secureConnect', () => {
      if (socket.getCipher().name !== cipher) return fail('handshake')
      const body = Buffer.from(JSON.stringify(payload))
      const frame = Buffer.alloc(4)
      frame.writeUInt32BE(body.length)
      socket.write(Buffer.concat([frame, body]))
    })
    const header = Buffer.alloc(4)
    let count = 0, body
    socket.on('data', bytes => {
      if (!body) {
        const copied = bytes.copy(header, count)
        count += copied
        if (count < 4) return
        const length = header.readUInt32BE()
        if (length < 1 || length > 2097152) return fail('invalid')
        body = Buffer.alloc(length)
        count = 0
        bytes = bytes.subarray(copied)
      }
      if (count + bytes.length > body.length) return fail('invalid')
      count += bytes.copy(body, count)
      if (count !== body.length) return
      try {
        const result = JSON.parse(body.toString())
        if (result.ok !== true) return fail(result.error || 'invalid')
        resolve(result)
        socket.end()
      } catch { fail('invalid') }
    })
  })
}

const service = 'com.talkmeld.workflow.desktop'
function local(cmd, args, input, env) {
  const result = spawnSync(cmd, args, {input, env, encoding:'utf8', windowsHide:true, stdio:['pipe','pipe','ignore']})
  if (result.status !== 0) throw Error('credential')
  return result.stdout.trim()
}
function powershell(code, input, env) {
  return local('powershell.exe', ['-NoProfile','-NonInteractive','-Command', '$ErrorActionPreference="Stop";' + code], input, env)
}
export function password(prompt = false, text = messages.en) {
  let raw
  if (process.platform === 'darwin') {
    raw = prompt ? local('/usr/bin/osascript', ['-e',
      'on run argv\nreturn text returned of (display dialog (item 1 of argv) default answer "" with hidden answer buttons {item 2 of argv, item 3 of argv} default button 2 cancel button 1 with title "Talkmeld")\nend run',
      text.prompt,text.cancel,text.pair])
      : local('/usr/bin/security', ['find-generic-password','-s',service,'-a','desktop','-w'])
  } else if (process.platform === 'win32') {
    raw = powershell((prompt ?
      'Add-Type -AssemblyName System.Windows.Forms;$f=New-Object Windows.Forms.Form;$f.Text="Talkmeld";$f.Width=465;$f.Height=205;$f.TopMost=$true;' +
      '$l=New-Object Windows.Forms.Label;$l.Text=$env:TM_PROMPT;$l.SetBounds(15,12,420,40);' +
      '$t=New-Object Windows.Forms.TextBox;$t.UseSystemPasswordChar=$true;$t.SetBounds(15,55,410,30);' +
      '$b=New-Object Windows.Forms.Button;$b.Text=$env:TM_PAIR;$b.SetBounds(300,100,125,32);$b.DialogResult="OK";' +
      '$c=New-Object Windows.Forms.Button;$c.Text=$env:TM_CANCEL;$c.SetBounds(160,100,125,32);$c.DialogResult="Cancel";' +
      '$f.Controls.AddRange(@($t,$l,$c,$b));$f.AcceptButton=$b;$f.CancelButton=$c;if($f.ShowDialog() -ne "OK"){exit 1};$t.Text'
      : '$s=Get-Content -LiteralPath "$env:LOCALAPPDATA\\Talkmeld\\pair" | ConvertTo-SecureString;[Net.NetworkCredential]::new("",$s).Password'), undefined, {...process.env,TM_PAIR:text.pair,TM_PROMPT:text.prompt,TM_CANCEL:text.cancel})
  } else throw Error('platform')
  const key = raw.replace(/\s/g, '').toUpperCase()
  if (!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{16}$/.test(key)) throw Error('credential')
  return key
}

export function save(key) {
  if (!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{16}$/.test(key)) throw Error('credential')
  if (process.platform === 'darwin') {
    local('/usr/bin/security', ['-i'], 'add-generic-password -U -s '+service+' -a desktop -w '+key+'\n')
  } else if (process.platform === 'win32') {
    powershell('$s=[Console]::In.ReadToEnd()|ConvertTo-SecureString -AsPlainText -Force; $s|ConvertFrom-SecureString|Set-Content -LiteralPath "$env:LOCALAPPDATA\\Talkmeld\\pair"',key)
  } else throw Error('platform')
  if (password() !== key) throw Error('credential')
}
