"""Signed-off-by の検査。

指定した範囲の各コミットに、作者のメールアドレスと一致する Signed-off-by があることを確かめる。
マージコミットは対象外。bot は署名のアドレスが作者と異なるため、行があればよい。
"""
import subprocess
import sys


def git(*args):
    return subprocess.check_output(['git', *args], text=True, encoding='utf-8')


def exists(commit):
    return subprocess.run(['git', 'cat-file', '-e', f'{commit}^{{commit}}'], stderr=subprocess.DEVNULL).returncode == 0


def main():
    base = sys.argv[1] if len(sys.argv) > 1 else ''
    # 新しいブランチや手動実行 (base なし)、force push で base が消えた場合は main との差分を見る
    if not base or not exists(base):
        base = 'origin/main'
    log = git('log', '--no-merges', '-z',
              '--format=%h%x09%an%x09%ae%x09%(trailers:key=Signed-off-by,valueonly,separator=%x09)', f'{base}..HEAD')
    failed = False
    for record in filter(None, log.split('\0')):
        commit, name, email, *signoffs = record.rstrip('\n').split('\t')
        signoffs = [s for s in signoffs if s]
        if name.endswith('[bot]'):
            signed = bool(signoffs)
        else:
            signed = any(s.lower().endswith(f'<{email.lower()}>') for s in signoffs)
        if not signed:
            print(f'::error::{commit} に Signed-off-by: {name} <{email}> がありません')
            failed = True
    if failed:
        print(f'git rebase --signoff {base} で追加できます')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
