import * as model from './data.js';

const bytes = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const form = document.querySelector('#unlock');
const input = form.querySelector('#pin');
const button = form.querySelector('button');
const feedback = form.querySelector('#feedback');
const directory = new URL('.', location.href).pathname;
const logoutEvent = 'jhs:logout:' + directory;
let vault;

async function deviceStore(mode, action) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('JHS login ' + directory, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('access');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('access', mode);
      const request = action(tx.objectStore('access'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

async function getVault() {
  if (!vault) {
    const response = await fetch('./dashboard.json', {cache: 'no-cache'});
    if (!response.ok) throw new Error('load');
    vault = await response.json();
  }
  return vault;
}

async function mount(rsa) {
  const contentKey = await crypto.subtle.unwrapKey('raw', bytes(vault.key), rsa, 'RSA-OAEP', 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:bytes(vault.iv)}, contentKey, bytes(vault.payload));
  const dashboard = JSON.parse(new TextDecoder().decode(plain));
  const url = URL.createObjectURL(new Blob([dashboard.app], {type:'text/javascript'}));
  try {
    const app = await import(url);
    input.value = '';
    document.body.innerHTML = dashboard.body;
    async function privateRecord(record) {
      if (!record) return null;
      try {
        const key = await crypto.subtle.unwrapKey('raw', bytes(record.key), rsa, 'RSA-OAEP', 'AES-GCM', false, ['decrypt']);
        const value = await crypto.subtle.decrypt({name:'AES-GCM', iv:bytes(record.iv)}, key, bytes(record.payload));
        return JSON.parse(new TextDecoder().decode(value));
      } catch { return null; } // Unavailable if the envelope uses an earlier key.
    }
    const [academicStatus,qsSnapshot] = await Promise.all([privateRecord(dashboard.schoolStatus),privateRecord(dashboard.qsSnapshot)]);
    app.mountDashboard(model, dashboard.notices, academicStatus, qsSnapshot, dashboard.qsCloses);
    const logout = document.createElement('button');
    logout.className = 'logout';
    logout.textContent = '이 기기 로그아웃';
    logout.onclick = async () => {
      try {
        if (remembered) await deviceStore('readwrite', store => store.delete('current'));
        try { localStorage.setItem(logoutEvent, crypto.randomUUID()); } catch {}
        location.reload();
      } catch {
        document.querySelector('#message').textContent = '로그아웃하지 못했습니다. 다시 시도해 주세요.';
      }
    };
    document.querySelector('footer').append(logout);
  } finally {
    URL.revokeObjectURL(url);
  }
}

let remembered = false;
window.addEventListener('storage', e => { if (e.key === logoutEvent) location.reload(); });
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled) return;
  button.disabled = true;
  feedback.textContent = '확인 중…';
  try {
    const a = (await getVault()).access;
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(input.value), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      {name:'PBKDF2', hash:'SHA-256', salt:bytes(a.salt), iterations:a.rounds},
      material, {name:'AES-GCM', length:256}, false, ['decrypt']);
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
    try {
      await deviceStore('readwrite', store => store.put({version:a.private, key:rsa}, 'current'));
      remembered = true;
    } catch { /* Storage-restricted browsers can still enter for this visit. */ }
    await mount(rsa);
    if (!remembered) document.querySelector('#message').textContent = '브라우저가 로그인 저장을 허용하지 않아 이번 방문에만 입장합니다.';
  } catch {
    feedback.textContent = '대시보드를 열 수 없습니다. 다시 시도해 주세요.';
  } finally {
    button.disabled = false;
  }
});

try {
  const record = await deviceStore('readonly', store => store.get('current'));
  if (record && record.version === (await getVault()).access.private) {
    remembered = true;
    await mount(record.key);
  }
} catch { /* Fall back to the password form if storage is unavailable. */ }
form.hidden = false;
button.disabled = false;
