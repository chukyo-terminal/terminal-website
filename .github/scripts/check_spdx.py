"""SPDX-FileCopyrightText の検査。

コミット履歴のメールアドレス (.mailmap で名寄せ) から各ファイルの作者を特定し、
作者全員の行があり、その年の範囲が本人の編集年を含むことを確かめる。
"""
import functools
import re
import subprocess
import sys

TARGETS = [f'src/*.{ext}' for ext in ('ts', 'tsx', 'js', 'jsx', 'mjs', 'css', 'sh')] + ['.devcontainer/cut-auth.sh']
HEADER = re.compile(r'^(?://|#|/\*) SPDX-FileCopyrightText: (\d{4})(?:-(\d{4}))? .*<([^<>]+)>(?: \*/)?\r?$', re.M)
# 著作権者として扱わない bot と AI
EXCLUDED = re.compile(r'\[bot\]|\+Copilot@users\.noreply\.github\.com')


def git(*args):
    return subprocess.check_output(['git', *args], text=True, encoding='utf-8')


@functools.cache
def identify(contact):
    """「名前 <メール>」を .mailmap に従って (名前, メール) にする。"""
    name, _, email = git('check-mailmap', contact).strip().rpartition('<')
    return name.strip(), email.rstrip('>').lower()


def authors(path):
    """メールアドレスごとの (名前, 編集した年の一覧)。"""
    log = git('log', '--follow', '--no-merges', '--date=format:%Y',
              '--format=%ad%x09%an <%ae>%x09%(trailers:key=Co-authored-by,valueonly,separator=%x09)', '--', path)
    found = {}
    for line in log.splitlines():
        year, *contacts = line.split('\t')
        for contact in filter(None, contacts):
            if '<' not in contact or EXCLUDED.search(contact):
                continue
            name, email = identify(contact)
            found.setdefault(email, (name, []))[1].append(int(year))
    return found


def check(path):
    with open(path, encoding='utf-8') as file:
        headers = HEADER.findall(file.read())
    if not headers:
        yield 'SPDX-FileCopyrightText がありません'
    years = {}
    for start, end, email in headers:
        years[identify(f'<{email}>')[1]] = (int(start), int(end or start))
    for email, (name, edited) in authors(path).items():
        first, last = min(edited), max(edited)
        start, end = years.get(email, (None, None))
        if start is None or start > first or end < last:
            expected = str(first) if first == last else f'{first}-{last}'
            yield f'次の行が必要です: SPDX-FileCopyrightText: {expected} {name} <{email}>'


def main():
    if git('rev-parse', '--is-shallow-repository').strip() == 'true':
        sys.exit('全履歴が必要です (actions/checkout の fetch-depth: 0)')
    failed = False
    for path in filter(None, git('ls-files', '-z', '--', *TARGETS).split('\0')):
        for message in check(path):
            print(f'::error file={path}::{message}')
            failed = True
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
