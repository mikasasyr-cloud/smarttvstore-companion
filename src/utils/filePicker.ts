export function isIosSafariOrIpad(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isClassicIos = /iPhone|iPad|iPod/i.test(ua);
  const isIpadOs = /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
  return isClassicIos || isIpadOs;
}

export function getDbFileInputAccept(): string | undefined {
  return isIosSafariOrIpad() ? undefined : '.db,.sqlite,application/octet-stream';
}
