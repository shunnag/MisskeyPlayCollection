// 原作を遊んだSafariで原作のPlayを開き、Safariの共有シートから実行する。
const originalPlay = '9p3itbedgcal048f';
if (location.origin !== 'https://misskey.io' ||
    location.pathname.replace(/\/$/, '') !== '/play/' + originalPlay) {
  throw new Error('以前遊んだSafariで原作のPlayを開いてください。');
}

const raw = localStorage.getItem('aiscript:flash:' + originalPlay + ':parameter');
const pet = JSON.parse(raw);
if (typeof pet?.name !== 'string' || !Number.isFinite(pet.old) ||
    !Number.isFinite(pet.prevLogin)) {
  throw new Error('このSafariに原作の育成データが見つかりません。');
}
completion(JSON.stringify({ sourcePlay: originalPlay, parameter: raw }));
