import { invoke } from '../ipc/client';

export async function pasteLauncherText(input: HTMLInputElement) {
  const { value, selectionStart, selectionEnd } = input;
  const text = await invoke('clip_current_text').catch(() => null);
  if (!text || !input.isConnected || document.activeElement !== input || input.value !== value ||
      input.selectionStart !== selectionStart || input.selectionEnd !== selectionEnd) return;
  document.execCommand('insertText', false, text.replace(/[\r\n]+/g, ' '));
}

export function handleLauncherPaste(event: {
  key: string;
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  preventDefault(): void;
  stopPropagation(): void;
}, input: HTMLInputElement) {
  if (!event.ctrlKey || event.altKey || event.metaKey || event.shiftKey ||
      (event.code !== 'KeyV' && event.key.toLowerCase() !== 'v')) return false;
  event.preventDefault();
  event.stopPropagation();
  void pasteLauncherText(input);
  return true;
}

export function launcherWebsiteUrl(input: string) {
  const address = input.trim();
  if (!address || /\s/.test(address)) return null;
  const explicit = /^https?:\/\//i.test(address);
  if (!explicit) {
    const host = address.split(/[/?#]/, 1)[0];
    if (/\.(?:exe|lnk|msi|bat|cmd|ps1|url)$/i.test(host)) return null;
    const bareHost = /^(?:localhost|(?:[\p{L}\d-]+\.)+(?:[\p{L}]{2,}|xn--[a-z\d-]+)|(?:\d{1,3}\.){3}\d{1,3}|\[[\da-f:]+\])(?::\d+)?$/iu;
    if (!bareHost.test(host)) return null;
  }
  try {
    const url = new URL(explicit ? address : 'https://' + address);
    return url.hostname ? (explicit ? address : url.href) : null;
  } catch {
    return null;
  }
}
