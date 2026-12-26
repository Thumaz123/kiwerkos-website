"""Release branch only. Stage new assets, verify every file, leave homepage to the daily event publisher."""
import hashlib
import os
import posixpath
import stat
import sys
import tempfile
from pathlib import Path

import paramiko

sys.path.insert(0, str(Path.cwd()))
import build_deploy

from ionos_sftp import ensure_directory

FILES = tuple(build_deploy.WERKSTATT)
if len(FILES) != 14 or any(not f.startswith('assets/werkstatt/') or '..' in f for f in FILES):
    raise ValueError('Unexpected release manifest')


def need(name):
    value = os.environ.get(name, '')
    if not value:
        raise ValueError('Missing required environment setting: ' + name)
    return value


def digest(data):
    return hashlib.sha256(data).digest()


def main():
    with tempfile.TemporaryDirectory() as temp:
        build_deploy.ZIEL = os.path.join(temp, 'site')
        build_deploy.bauen()
        root = Path(build_deploy.ZIEL)
        files = {name: (root / name).read_bytes() for name in FILES}
        ssh = paramiko.SSHClient()
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8') as hosts:
            hosts.write(need('SFTP_KNOWN_HOSTS') + '\n')
            hosts.flush()
            ssh.load_host_keys(hosts.name)
            ssh.set_missing_host_key_policy(paramiko.RejectPolicy())
            ssh.connect(hostname=need('SFTP_HOST'), port=int(os.environ.get('SFTP_PORT') or '22'),
                        username=need('SFTP_USER'), password=need('SFTP_PASSWORD'),
                        look_for_keys=False, allow_agent=False, timeout=20)
            try:
                with ssh.open_sftp() as sftp:
                    webroot = sftp.normalize(need('SFTP_WEBROOT'))
                    if webroot != '/kiwerk-os/deploy':
                        raise ValueError('Unexpected webroot')
                    for folder in ('assets/werkstatt', 'assets/werkstatt/projekte'):
                        ensure_directory(sftp, webroot, folder)
                    for name, data in files.items():
                        remote = posixpath.join(webroot, name)
                        try:
                            info = sftp.lstat(remote)
                        except FileNotFoundError:
                            tmp = remote + '.tmp-' + need('GITHUB_RUN_ID') + '-' + need('GITHUB_RUN_ATTEMPT')
                            with sftp.open(tmp, 'wx') as f:
                                f.write(data)
                            with sftp.open(tmp, 'rb') as f:
                                if digest(f.read()) != digest(data):
                                    raise ValueError('Incomplete upload')
                            # Standard SFTP rename refuses to overwrite an existing destination.
                            sftp.rename(tmp, remote)
                            info = sftp.lstat(remote)
                        if not stat.S_ISREG(info.st_mode):
                            raise ValueError('Unexpected live file type')
                        with sftp.open(remote, 'rb') as f:
                            if digest(f.read()) != digest(data):
                                raise ValueError('Live file differs, refusing overwrite')
                        print('Verified', name, flush=True)
                    print('Verified all new assets. No previous files changed.', flush=True)
            finally:
                ssh.close()


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        print('Release failed: ' + type(exc).__name__, file=sys.stderr)
        sys.exit(1)
