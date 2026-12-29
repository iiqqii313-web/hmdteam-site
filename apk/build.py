#!/usr/bin/env python3
"""Builds hmd-drive.apk (HmdCar 3.0): a minimal WebView wrapper around assets/drive3d.html.

No Android SDK required on the host beyond: a JRE, Android build-tools' d8.jar and
apksigner.jar, android.jar (platform), and ecj (Eclipse Java compiler).
The binary AndroidManifest.xml is generated here directly (AXML) so aapt2 is not needed.
"""
import os, struct, subprocess, sys, zipfile, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.environ.get('APKBUILD_TOOLS', '/home/superlisa/.local/apkbuild')
JAVA = os.environ.get('JAVA', os.path.join(TOOLS, 'jdk-17.0.21.1+2-jre', 'bin', 'java'))
ANDROID_JAR = os.path.join(TOOLS, 'plat', 'android-13', 'android.jar')
D8_JAR = os.path.join(TOOLS, 'bt', 'android-14', 'lib', 'd8.jar')
APKSIGNER_JAR = os.path.join(TOOLS, 'bt', 'android-14', 'lib', 'apksigner.jar')
ECJ_JAR = os.path.join(TOOLS, 'ecj.jar')
SITE = os.path.dirname(HERE)
ASSETS = [
    ('drive3d.html', 'assets/drive3d.html'),
    ('drive3d.js', 'assets/drive3d.js'),
    ('hmd-icon.png', 'assets/hmd-icon.png'),
    ('three/three.min.js', 'assets/three/three.min.js'),
    ('three/RoomEnvironment.js', 'assets/three/RoomEnvironment.js'),
]
BUILD = os.path.join(HERE, 'build')
KEYSTORE = os.path.join(SITE, '.secrets', 'hmdteam-drive.p12')
KSPASS_FILE = os.path.join(SITE, '.secrets', 'hmdteam-drive.pass')
KS_ALIAS = 'hmdteamdrive'

PKG = 'com.hmdteam.drive'
APP_LABEL = 'HmdCar'
VER_CODE = 3
VER_NAME = '3.0'
MIN_SDK = 24
TARGET_SDK = 33
SCREEN_ORIENTATION = 6  # sensorLandscape

# ---------------------------------------------------------------- AXML builder
ANDROID_NS = 'http://schemas.android.com/apk/res/android'

class Pool:
    def __init__(self):
        self.strings = []
        self.index = {}
        self.resids = []
    def add(self, s, resid=0):
        if s in self.index:
            i = self.index[s]
            if resid:
                self.resids[i] = resid
            return i
        i = len(self.strings)
        self.strings.append(s)
        self.index[s] = i
        self.resids.append(resid)
        return i

def enc_len(n):
    if n >= 0x80:
        return bytes([(n & 0x7f) | 0x80, (n >> 7) & 0x7f])
    return bytes([n])

def pad4(b):
    return b + b'\x00' * ((4 - len(b) % 4) % 4)

def string_pool(pool):
    data = b''
    offsets = []
    for s in pool.strings:
        offsets.append(len(data))
        raw = s.encode('utf-8')
        u16 = len(s.encode('utf-16-le')) // 2
        data += enc_len(u16) + enc_len(len(raw)) + raw + b'\x00'
    data = pad4(data)
    strings_start = 28 + 4 * len(pool.strings)
    size = strings_start + len(data)
    out = struct.pack('<HHI', 0x0001, 28, size)
    out += struct.pack('<IIIII', len(pool.strings), 0, 0x100, strings_start, 0)
    out += b''.join(struct.pack('<I', o) for o in offsets)
    out += data
    return out

def res_map(pool):
    body = b''.join(struct.pack('<I', r) for r in pool.resids)
    return struct.pack('<HHI', 0x0180, 8, 8 + len(body)) + body

def node(typ, payload):
    return struct.pack('<HHIII', typ, 16, 16 + len(payload), 1, 0xFFFFFFFF) + payload

def build_axml(tree):
    pool = Pool()
    uri = pool.add(ANDROID_NS)
    prefix = pool.add('android')

    def sa(name, value, resid):
        si = pool.add(name, resid)
        vi = pool.add(value)
        return (uri, si, vi, 0x03, vi)
    def ia(name, value, resid):
        si = pool.add(name, resid)
        return (uri, si, 0xFFFFFFFF, 0x10, value & 0xFFFFFFFF)
    def ba(name, value, resid):
        si = pool.add(name, resid)
        return (uri, si, 0xFFFFFFFF, 0x12, 1 if value else 0)
    def plain(name, value):
        si = pool.add(name)
        vi = pool.add(value)
        return (0xFFFFFFFF, si, vi, 0x03, vi)

    ops = []
    def start(tag, attrs):
        ops.append(('start', tag, attrs))
    def end(tag):
        ops.append(('end', tag))

    start('manifest', [
        plain('package', PKG),
        ia('versionCode', VER_CODE, 0x0101021b),
        sa('versionName', VER_NAME, 0x0101021c),
    ])
    start('uses-sdk', [
        ia('minSdkVersion', MIN_SDK, 0x0101020c),
        ia('targetSdkVersion', TARGET_SDK, 0x01010270),
    ])
    end('uses-sdk')
    start('application', [
        sa('label', APP_LABEL, 0x01010001),
        ba('hardwareAccelerated', True, 0x010102d3),
        ba('allowBackup', False, 0x01010280),
        ba('debuggable', False, 0x0101000f),
    ])
    start('activity', [
        sa('name', PKG + '.MainActivity', 0x01010003),
        ba('exported', True, 0x01010010),
        ia('configChanges', 0x0490, 0x0101001f),  # orientation|screenSize|keyboardHidden
        ia('screenOrientation', SCREEN_ORIENTATION, 0x0101001e),
    ])
    start('intent-filter', [])
    start('action', [sa('name', 'android.intent.action.MAIN', 0x01010003)])
    end('action')
    start('category', [sa('name', 'android.intent.category.LAUNCHER', 0x01010003)])
    end('category')
    end('intent-filter')
    end('activity')
    end('application')
    end('manifest')

    chunks = [node(0x0100, struct.pack('<II', prefix, uri))]
    for op in ops:
        if op[0] == 'start':
            _, tag, attrs = op
            ti = pool.add(tag)
            payload = struct.pack('<IIHHHHHH', 0xFFFFFFFF, ti, 0x14, 0x14, len(attrs), 0, 0, 0)
            for (ns, ni, raw, dtype, data) in attrs:
                payload += struct.pack('<IIIHBBI', ns, ni, raw, 8, 0, dtype, data)
            chunks.append(node(0x0102, payload))
        else:
            _, tag = op
            chunks.append(node(0x0103, struct.pack('<II', 0xFFFFFFFF, pool.add(tag))))
    chunks.append(node(0x0101, struct.pack('<II', prefix, uri)))

    sp = string_pool(pool)
    rm = res_map(pool)
    body = sp + rm + b''.join(chunks)
    return struct.pack('<HHI', 0x0003, 8, 8 + len(body)) + body

# ---------------------------------------------------------------- build steps
def run(cmd, **kw):
    print('>', ' '.join(cmd[:4]), '...')
    r = subprocess.run(cmd, **kw)
    if r.returncode != 0:
        sys.exit('command failed: ' + ' '.join(cmd[:3]))

def main():
    shutil.rmtree(BUILD, ignore_errors=True)
    os.makedirs(BUILD)
    classes = os.path.join(BUILD, 'classes')
    dexdir = os.path.join(BUILD, 'dex')
    os.makedirs(classes); os.makedirs(dexdir)

    # 1. manifest
    manifest = os.path.join(BUILD, 'AndroidManifest.xml')
    with open(manifest, 'wb') as f:
        f.write(build_axml(None))
    print('manifest bytes:', os.path.getsize(manifest))

    # 2. compile java with ecj
    src = os.path.join(HERE, 'src', 'com', 'hmdteam', 'drive', 'MainActivity.java')
    run([JAVA, '-jar', ECJ_JAR, '-source', '8', '-target', '8', '-nowarn',
         '-classpath', ANDROID_JAR, '-d', classes, src])

    # 3. dex with d8
    run([JAVA, '-cp', D8_JAR, 'com.android.tools.r8.D8', '--release',
         '--min-api', str(MIN_SDK), '--lib', ANDROID_JAR, '--output', dexdir] +
        [os.path.join(dp, f) for dp, _, fs in os.walk(classes) for f in fs if f.endswith('.class')])
    dex = os.path.join(dexdir, 'classes.dex')
    print('dex bytes:', os.path.getsize(dex))

    # 4. unsigned apk
    un = os.path.join(BUILD, 'unsigned.apk')
    with zipfile.ZipFile(un, 'w', zipfile.ZIP_DEFLATED) as z:
        z.write(manifest, 'AndroidManifest.xml')
        z.write(dex, 'classes.dex')
        for rel, arc in ASSETS:
            z.write(os.path.join(SITE, 'public', rel), arc)

    # 5. keystore (create once, reuse for future updates)
    os.makedirs(os.path.dirname(KEYSTORE), exist_ok=True)
    if not os.path.exists(KEYSTORE):
        pw = subprocess.check_output(['openssl', 'rand', '-hex', '16']).decode().strip()
        key = os.path.join(BUILD, 'k.pem'); crt = os.path.join(BUILD, 'c.pem')
        subprocess.check_call(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
                               '-keyout', key, '-out', crt, '-days', '3650',
                               '-subj', '/CN=HmdTeam Drive/O=HmdTeam/C=IQ'], stderr=subprocess.DEVNULL)
        subprocess.check_call(['openssl', 'pkcs12', '-export', '-out', KEYSTORE, '-inkey', key,
                               '-in', crt, '-name', KS_ALIAS, '-passout', 'pass:' + pw], stderr=subprocess.DEVNULL)
        os.remove(key); os.remove(crt)
        with open(KSPASS_FILE, 'w') as f: f.write(pw)
        os.chmod(KEYSTORE, 0o600); os.chmod(KSPASS_FILE, 0o600)
    pw = open(KSPASS_FILE).read().strip()

    # 6. sign (v1+v2+v3 auto)
    out = os.path.join(SITE, 'public', 'hmd-drive.apk')
    run([JAVA, '-jar', APKSIGNER_JAR, 'sign',
         '--ks', KEYSTORE, '--ks-type', 'PKCS12', '--ks-key-alias', KS_ALIAS,
         '--ks-pass', 'pass:' + pw, '--key-pass', 'pass:' + pw,
         '--min-sdk-version', str(MIN_SDK), '--out', out, un])
    shutil.copy(out, os.path.join(HERE, 'hmd-drive.apk'))
    for side in (out + '.idsig', os.path.join(HERE, 'hmd-drive.apk.idsig')):
        if os.path.exists(side): os.remove(side)
    print('signed apk:', out, os.path.getsize(out), 'bytes')

    # 7. verify
    run([JAVA, '-jar', APKSIGNER_JAR, 'verify', '--verbose', '--min-sdk-version', str(MIN_SDK), out])

if __name__ == '__main__':
    main()
