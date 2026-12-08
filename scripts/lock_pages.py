"""Build a Pages artifact using only an RSA public key and a password-wrapped private key."""
import argparse
import base64
import getpass
import hashlib
import json
import os
import shutil
from pathlib import Path

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

ROOT = Path(__file__).resolve().parents[1]
GATE = ROOT / 'gate'
SITE = ROOT / 'site'
ROUNDS = 600_000


def b64(data):
    return base64.b64encode(data).decode('ascii')


def make_access(pin):
    private = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    salt, iv = os.urandom(16), os.urandom(12)
    key = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ROUNDS).derive(pin.encode())
    private_der = private.private_bytes(serialization.Encoding.DER, serialization.PrivateFormat.PKCS8,
                                        serialization.NoEncryption())
    public_der = private.public_key().public_bytes(serialization.Encoding.DER,
                                                  serialization.PublicFormat.SubjectPublicKeyInfo)
    return {'public': b64(public_der), 'salt': b64(salt), 'iv': b64(iv), 'rounds': ROUNDS,
            'private': b64(AESGCM(key).encrypt(iv, private_der, None))}


def seal_school_status(public, status):
    key, iv = AESGCM.generate_key(bit_length=256), os.urandom(12)
    public_key = serialization.load_der_public_key(base64.b64decode(public))
    wrap = padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None)
    payload = AESGCM(key).encrypt(iv, json.dumps(status, ensure_ascii=False).encode(), None)
    return {'key': b64(public_key.encrypt(key, wrap)), 'iv': b64(iv), 'payload': b64(payload)}


def build(access, output, school_status=None, qs_snapshot=None, qs_closes=None):
    output.mkdir(parents=True, exist_ok=False)
    public = serialization.load_der_public_key(base64.b64decode(access['public']))
    key, iv = AESGCM.generate_key(bit_length=256), os.urandom(12)
    wrap = padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None)
    html = (SITE / 'index.html').read_text()
    dashboard = {'body': html.split('<body>', 1)[1].split('</body>', 1)[0],
                 'app': (SITE / 'app.js').read_text(), 'notices': json.loads((SITE / 'notices.json').read_text())}
    if school_status is not None:
        dashboard['schoolStatus'] = school_status
    if qs_snapshot is not None:
        dashboard['qsSnapshot'] = qs_snapshot
    if qs_closes is not None:
        dashboard['qsCloses'] = qs_closes
    dashboard_json = json.dumps(dashboard, ensure_ascii=False).encode()
    payload = AESGCM(key).encrypt(iv, dashboard_json, None)
    vault = {'access': {k: v for k, v in access.items() if k != 'public'}, 'key': b64(public.encrypt(key, wrap)),
             'iv': b64(iv), 'payload': b64(payload)}
    (output / 'dashboard.json').write_text(json.dumps(vault, separators=(',', ':')))
    # A new stylesheet path prevents Pages/browser caches from mixing releases.
    css = (SITE / 'style.css').read_bytes()
    css_name = 'style.' + hashlib.sha256(css).hexdigest()[:16] + '.css'
    (output / css_name).write_bytes(css)
    entry = (GATE / 'index.html').read_text().replace('href="./style.css"', f'href="./{css_name}"', 1)
    unlock = (GATE / 'unlock.js').read_text()
    # Refresh both the entry script and its encrypted dashboard as one release.
    release = hashlib.sha256(dashboard_json + b'\0' + unlock.encode()).hexdigest()[:16]
    unlock_name = f'unlock.{release}.js'
    (output / unlock_name).write_text(unlock.replace('./dashboard.json', f'./dashboard.json?v={release}', 1))
    entry = entry.replace('src="./unlock.js"', f'src="./{unlock_name}"', 1)
    (output / 'index.html').write_text(entry)
    for path in (GATE / 'unlock.js', SITE / 'data.js', SITE / 'style.css'):
        shutil.copyfile(path, output / path.name)



if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, default=Path('public'))
    parser.add_argument('--access', type=Path, default=GATE / 'access.json')
    parser.add_argument('--init', action='store_true', help='Create a new password envelope interactively')
    args = parser.parse_args()
    if args.init:
        password = getpass.getpass('New dashboard password: ')
        if not password or password != getpass.getpass('Repeat password: '):
            parser.error('Passwords must be nonempty and match')
        args.access.write_text(json.dumps(make_access(password))+'\n')
    else:
        status_path = GATE / 'school-status.json'
        status = json.loads(status_path.read_text()) if status_path.is_file() else None
        qs_path = GATE / 'qs-snapshot.json'
        qs_snapshot = json.loads(qs_path.read_text()) if qs_path.is_file() else None
        closes_path = SITE / 'qs-closes.json'
        closes = json.loads(closes_path.read_text()) if closes_path.is_file() else None
        build(json.loads(args.access.read_text()), args.output, status, qs_snapshot, closes)
