import * as model from './data.js';

const bytes = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const form = document.querySelector('#unlock');
const input = document.querySelector('#pin');
const feedback = document.querySelector('#feedback');
let vault;
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  if (button.disabled) return;
  button.disabled = true;
  feedback.textContent = '확인 중…';
  try {
    if (!vault) {
      const response = await fetch('./dashboard.json', {cache: 'no-cache'});
      if (!response.ok) throw new Error('load');
      vault = await response.json();
    }
    const a = vault.access;
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(input.value), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      {name: 'PBKDF2', hash: 'SHA-256', salt: bytes(a.salt), iterations: a.rounds},
      material, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
    let privateDer;
    try {
      privateDer = await crypto.subtle.decrypt({name:'AES-GCM', iv:bytes(a.iv)}, key, bytes(a.private));
    } catch {
      feedback.textContent = '비밀번호를 확인해 주세요.';
      input.value = '';
      input.focus();
      return;
    }
    const rsa = await crypto.subtle.importKey('pkcs8', privateDer, {name:'RSA-OAEP', hash:'SHA-256'}, false, ['unwrapKey']);
    const contentKey = await crypto.subtle.unwrapKey('raw', bytes(vault.key), rsa, 'RSA-OAEP', 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:bytes(vault.iv)}, contentKey, bytes(vault.payload));
    const dashboard = JSON.parse(new TextDecoder().decode(plain));
    const url = URL.createObjectURL(new Blob([dashboard.app], {type:'text/javascript'}));
    try {
      const app = await import(url);
      input.value = '';
      document.body.innerHTML = dashboard.body;
      app.mountDashboard(model, dashboard.notices);
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    feedback.textContent = '대시보드를 열 수 없습니다. 새로고침 후 다시 시도해 주세요.';
  } finally {
    button.disabled = false;
  }
});
