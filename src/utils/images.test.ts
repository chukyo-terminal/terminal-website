// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import { describe, expect, it, vi } from 'vitest';

import {
  formatFileSize, isImageMimeType, isValidImageId, MAX_IMAGE_FILE_SIZE, normalizeFileName, toImageMarkdown,
  uploadImageFiles, validateImageFile,
} from './images';

import type { ActionResult } from '@/types';
import type { ImageInfo } from './images';


const IMAGE_ID = '0b6c1d2e-3f40-4a5b-8c6d-7e8f90a1b2c3';


describe('isValidImageId', () => {
  it('小文字の UUID だけを受け付ける', () => {
    expect(isValidImageId(IMAGE_ID)).toBe(true);
  });

  it.each(['', IMAGE_ID.toUpperCase(), `${IMAGE_ID}/..`, 1, null, [IMAGE_ID]])('拒否する: %j', (id) => {
    expect(isValidImageId(id)).toBe(false);
  });
});


describe('isImageMimeType', () => {
  it('SVG や、オブジェクトが元から持つプロパティの名前を受け付けない', () => {
    expect(isImageMimeType('image/png')).toBe(true);
    expect(isImageMimeType('image/svg+xml')).toBe(false);
    expect(isImageMimeType('constructor')).toBe(false);
  });
});


describe('formatFileSize', () => {
  it.each([
    [0, '0 B'],
    [1023, '1023 B'],
    [1024, '1.0 KB'],
    [10 * 1024, '10 KB'],
    [1.25 * 1024 ** 2, '1.3 MB'],
    [2048 * 1024 ** 3, '2048 GB'],
  ])('%d バイト → %s', (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected);
  });
});


describe('normalizeFileName', () => {
  it.each([
    ['../../etc/passwd', '.._.._etc_passwd'],
    [String.raw`C:\写真.png`, 'C:_写真.png'],
    ['写\0真\u200B\n.png ', '写真.png'],
    ['\0 ', 'image'],
  ])('%j → %j', (name, expected) => {
    expect(normalizeFileName(name)).toBe(expected);
  });

  it('長すぎる場合は、拡張子を残して200文字に切り詰める', () => {
    const name = normalizeFileName(`${'あ'.repeat(300)}.jpeg`);

    expect(name).toBe(`${'あ'.repeat(195)}.jpeg`);
  });

  it('切り詰めるときに、絵文字を途中で分けない', () => {
    expect(normalizeFileName('😀'.repeat(300))).toBe('😀'.repeat(200));
  });
});


describe('validateImageFile', () => {
  it('対応している形式と大きさのファイルを受け付ける', () => {
    expect(validateImageFile({ name: 'a.png', type: 'image/png', size: MAX_IMAGE_FILE_SIZE })).toBeNull();
  });

  it.each([
    [{ type: 'image/heic', size: 1 }, 'HEIC'],
    [{ type: 'image/svg+xml', size: 1 }, '対応していない形式'],
    [{ type: '', size: 1 }, '対応していない形式'],
    [{ type: 'image/png', size: 0 }, '空のファイル'],
    [{ type: 'image/png', size: MAX_IMAGE_FILE_SIZE + 1 }, '10 MBまで'],
  ])('受け付けない理由を返す: %o', (file, message) => {
    expect(validateImageFile({ name: '図', ...file })).toContain(message);
  });
});


describe('toImageMarkdown', () => {
  it('拡張子を除いた名前を代替テキストにし、記法と重なる文字をエスケープする', () => {
    expect(toImageMarkdown({ id: IMAGE_ID, fileName: String.raw`a[1]\b  c.v2.png` }))
      .toBe(String.raw`![a\[1\]\\b c.v2](/images/${IMAGE_ID})`);
  });

  it('拡張子だけの名前は、そのまま使う', () => {
    expect(toImageMarkdown({ id: IMAGE_ID, fileName: '.png' })).toBe(`![.png](/images/${IMAGE_ID})`);
  });
});


describe('uploadImageFiles', () => {
  const files = Array.from({ length: 7 }, (_, index) => new File(['a'], `${index}.png`));

  it('同時に送信するファイルを3つまでにして、すべて送信する', async () => {
    let active = 0;
    let maxActive = 0;
    const uploaded: string[] = [];

    await uploadImageFiles(files, async (formData) => {
      active++;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active--;
      return { ok: false, error: (formData.get('file') as File).name };
    }, (file, result) => {
      // それぞれのファイルに、そのファイルの結果が渡される
      expect(result).toEqual({ ok: false, error: file.name });
      uploaded.push(file.name);
    });

    expect(maxActive).toBe(3);
    expect(uploaded.toSorted((a, b) => a.localeCompare(b))).toEqual(files.map(({ name }) => name));
  });

  it('通信に失敗したファイルがあっても、残りを送信する', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const upload = vi.fn<() => Promise<ActionResult<ImageInfo>>>()
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValue({ ok: false, error: '保存できません' });
    const errors: string[] = [];

    await uploadImageFiles(files.slice(0, 2), upload, (_file, result) => {
      errors.push(result.ok ? '' : result.error);
    });

    expect(errors.toSorted((a, b) => a.localeCompare(b))).toEqual([
      '「0.png」をアップロードできませんでした。通信状況を確認してください。', '保存できません',
    ].toSorted((a, b) => a.localeCompare(b)));
  });
});
