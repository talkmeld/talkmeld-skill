const usage = 'install codex|claude|openclaw|gemini|cursor|opencode|copilot, language [en|zh|ja|es], pair [IP:PORT], sync [IP:PORT], status, search TEXT [--kind KIND] [--date YYYY-MM-DD] [--limit N], read ID, audio ASSET [IP:PORT]'
export const messages = {
  en: {
    prompt:'Enter the connection password shown on your iPhone.',
    cancel:'Cancel', pair:'Pair',
    usage:'Commands — ' + usage,
    language:'Choose en, zh, ja or es.',
    installed:'Talkmeld Skill is already installed. No files were replaced.',
    credential:'Pair using the local password dialog. Check the system credential store and try again.',
    address:'Enter the Wi-Fi address and port shown in Talkmeld as IP:PORT.',
    platform:'Pairing requires macOS or Windows.',
    offline:'Check Wi-Fi, access on iPhone and the current IP:PORT. Pair again if the password changed.',
    different_device:'This library is paired with another iPhone. No records were changed.',
    snapshot_changed:'Access changed. Sync again before reading audio.',
    missing:'Item not found.',
    audio_access_denied:'Audio is disabled on iPhone.',
    invalid:'Incomplete or invalid transfer. Check the connection and retry.',
    failed:'Operation failed. Check access, local storage and pairing.'
  },
  zh: {
    prompt:'请输入 iPhone 上显示的连接密码。',cancel:'取消',pair:'配对',
    usage:'可用命令 — ' + usage,
    language:'请选择 en、zh、ja 或 es。',
    installed:'Talkmeld Skill 已安装，已有文件已保留。',
    credential:'请在电脑配对窗口输入密码。检查系统凭据存储后再试。',
    address:'请按 IP:端口 格式输入 Talkmeld 显示的连接地址。',
    platform:'请在 Mac 或 Windows 电脑上配对。',
    offline:'请检查 Wi-Fi、手机接入状态和当前连接地址。更换密码后需重新配对。',
    different_device:'资料库已与另一台 iPhone 配对，记录未更改。',
    snapshot_changed:'接入内容有变化，请重新同步后再获取录音。',
    missing:'未找到这条记录。',
    audio_access_denied:'请在 iPhone 上允许读取录音。',
    invalid:'传输不完整或数据有误，请检查连接后重试。',
    failed:'操作失败，请检查接入权限、本地存储和配对状态。'
  },
  ja: {
    prompt:'iPhone に表示された接続パスワードを入力してください。',cancel:'キャンセル',pair:'ペアリング',
    usage:'コマンド — ' + usage,
    language:'en、zh、ja、es から選択してください。',
    installed:'Talkmeld Skill はインストール済みです。ファイルは変更されていません。',
    credential:'パソコンのダイアログでパスワードを入力してください。資格情報の保存先も確認してください。',
    address:'Talkmeld に表示されたアドレスを IP:ポート の形式で入力してください。',
    platform:'ペアリングには macOS または Windows が必要です。',
    offline:'Wi-Fi、iPhone のアクセス許可と接続先を確認してください。パスワード変更後は再度ペアリングしてください。',
    different_device:'別の iPhone とペアリング済みです。記録は変更されていません。',
    snapshot_changed:'共有内容が変わりました。音声を取得する前に再同期してください。',
    missing:'項目が見つかりません。',
    audio_access_denied:'iPhone で音声の共有を許可してください。',
    invalid:'転送が不完全です。接続を確認して再試行してください。',
    failed:'アクセス権、空き容量、ペアリングを確認してください。'
  },
  es: {
    prompt:'Introduce la contraseña de conexión que aparece en tu iPhone.',cancel:'Cancelar',pair:'Vincular',
    usage:'Comandos — ' + usage,
    language:'Elige en, zh, ja o es.',
    installed:'Talkmeld Skill ya está instalado. Se conservaron los archivos.',
    credential:'Vincula el iPhone en la ventana local. Comprueba el almacén de credenciales y vuelve a intentarlo.',
    address:'Escribe la dirección de Talkmeld en formato IP:PUERTO.',
    platform:'La vinculación requiere macOS o Windows.',
    offline:'Comprueba la red Wi-Fi, los permisos del iPhone y la dirección. Si cambiaste la contraseña, vuelve a vincular el dispositivo.',
    different_device:'La biblioteca está vinculada a otro iPhone. Los registros siguen intactos.',
    snapshot_changed:'El contenido ha cambiado. Sincroniza antes de obtener el audio.',
    missing:'No se encontró el elemento.',
    audio_access_denied:'Permite compartir audio en el iPhone.',
    invalid:'La transferencia está incompleta o tiene errores. Comprueba la conexión y vuelve a intentarlo.',
    failed:'Comprueba los permisos, el almacenamiento y la vinculación.'
  }
}

export function language(value) {
  const code = value.toLowerCase().replace('_','-')
  if (!/^[a-z]{2}(-[a-z0-9]{2,8})*$/.test(code) || !Object.hasOwn(messages,code.slice(0,2))) throw Error('language')
  return code.slice(0,2)
}
