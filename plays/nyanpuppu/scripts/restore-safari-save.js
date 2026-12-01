// iPhoneのショートカット「WebページでJavaScriptを実行」用。
// 別のiPhoneから移す場合、この端末 の4文字を「Base64エンコード」の結果に置き換える。
const backupFile = `この端末`;

function restoreNyanpuppu() {
  if (location.origin !== 'https://misskey.io' ||
      location.pathname.replace(/\/$/, '') !== '/play/au7fq2u07vby0dj6') {
    return 'フォーク版のPlay開始前の画面で実行してください。';
  }

  const original = 'aiscript:flash:9p3itbedgcal048f:parameter';
  const destination = 'aiscript:flash:au7fq2u07vby0dj6:';
  let raw;
  if (backupFile === 'この端末') {
    raw = localStorage.getItem(original);
  } else {
    const bytes = Uint8Array.from(atob(backupFile), c => c.charCodeAt(0));
    const backup = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (backup?.sourcePlay !== '9p3itbedgcal048f' || typeof backup.parameter !== 'string') {
      return '原作から書き出したファイルを選んでください。';
    }
    raw = backup.parameter;
  }
  if (raw === null || raw === 'null') {
    return 'このSafariには原作のセーブが見つかりません。';
  }
  const pet = JSON.parse(raw);
  if (typeof pet?.name !== 'string' || !Number.isFinite(pet.old) ||
      !Number.isFinite(pet.prevLogin)) {
    return '原作の育成データの形式を確認できませんでした。';
  }

  const saved = localStorage.getItem(destination + 'parameter');
  const tutorial = localStorage.getItem(destination + 'tutorial');
  if (saved === raw && tutorial === 'true') return 'コピー済みです。フォークを再読み込みしてください。';
  if ((saved !== null && saved !== 'null' && saved !== raw) ||
      (tutorial !== null && tutorial !== 'null')) {
    return 'フォーク側に記録があるため、コピーを中止しました。';
  }

  // 片方だけ保存できた場合は、同じ原作データで再実行すると続きからコピーする。
  if (saved !== raw) localStorage.setItem(destination + 'parameter', raw);
  localStorage.setItem(destination + 'tutorial', 'true');
  return 'コピーしました。フォークを再読み込みして「Play」を押してください。';
}

try {
  completion(restoreNyanpuppu());
} catch {
  completion('セーブの読み取りかコピーに失敗しました。Playを始めず、保存領域を確認してください。');
}
