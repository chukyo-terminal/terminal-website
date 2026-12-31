// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { checkPermission, getCurrentUserId } from '@/lib/auth';
import { db } from '@/lib/drizzle';

import { saveUploadedImage } from './image-upload';
import { MAX_IMAGE_FILE_SIZE } from './images';

import type { imagesTable } from '@/db/schema';


vi.mock(import('@/lib/auth'));


type SavedImage = typeof imagesTable.$inferInsert;

const insertValues = vi.fn<(values: SavedImage) => { returning: () => Promise<SavedImage[]> }>();


/**
 * 画像をアップロードする。
 *
 * @param data - ファイルの内容
 * @param name - ファイルの名前
 * @returns アップロードの結果
 */
async function upload(data: Buffer | string, name = '写真.png') {
  const formData = new FormData();
  formData.set('file', new File([typeof data === 'string' ? data : new Uint8Array(data)], name, { type: 'image/png' }));
  return await saveUploadedImage(formData);
}


/**
 * 単色の画像を作る。
 *
 * @param width - 幅
 * @param height - 高さ
 * @returns 画像の処理
 */
const createImage = (width: number, height: number) => (
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 30, b: 30 } } })
);


beforeEach(() => {
  vi.mocked(checkPermission).mockReset().mockResolvedValue(null);
  vi.mocked(getCurrentUserId).mockReset().mockResolvedValue(14);
  insertValues.mockReset().mockImplementation((values) => ({ returning: async () => [values] }));
  vi.spyOn(db, 'insert').mockReturnValue({ values: insertValues } as unknown as ReturnType<typeof db.insert>);
});


describe('saveUploadedImage', () => {
  it('ファイルの名前や MIME タイプではなく、内容から形式を判定して保存する', async () => {
    const result = await upload(await createImage(40, 20).webp().toBuffer(), '../写真.png');

    expect(result.ok).toBe(true);
    expect(insertValues.mock.calls[0][0]).toMatchObject({
      fileName: '.._写真.png', mimeType: 'image/webp', width: 40, height: 20, uploadedBy: 14,
    });
  });

  it('位置情報などのメタデータを除去し、向きの情報に従って回転させる', async () => {
    const input = await createImage(40, 20)
      .jpeg()
      .withExif({ IFD0: { Artist: 'SECRET-NAME' }, IFD3: { GPSLatitudeRef: 'N' } })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const inputMetadata = await sharp(input).metadata();
    expect(inputMetadata.orientation).toBe(6);
    expect(input.includes('SECRET-NAME')).toBe(true);

    await upload(input);

    const { data, width, height } = insertValues.mock.calls[0][0];
    const metadata = await sharp(data).metadata();
    expect(metadata.exif).toBeUndefined();
    expect(data.includes('SECRET-NAME')).toBe(false);
    expect([width, height]).toEqual([20, 40]);
    expect([metadata.width, metadata.height]).toEqual([20, 40]);
  });

  it('大きすぎる画像は、縦横比を保って縮小する', async () => {
    await upload(await createImage(5120, 100).png().toBuffer());

    expect(insertValues.mock.calls[0][0]).toMatchObject({ width: 2560, height: 50 });
  });

  it('アニメーション画像は、フレームを保って保存する', async () => {
    const frames = await Promise.all(['red', 'blue'].map((background) => (
      sharp({ create: { width: 10, height: 10, channels: 3, background } }).png().toBuffer()
    )));

    await upload(await sharp(frames, { join: { animated: true } }).gif().toBuffer());

    const saved = insertValues.mock.calls[0][0];
    expect(saved).toMatchObject({ mimeType: 'image/gif', width: 10, height: 10 });
    const metadata = await sharp(saved.data, { animated: true }).metadata();
    expect(metadata.pages).toBe(2);
  });

  it.each([
    ['スクリプトを埋め込める SVG', '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>', '対応していない形式'],
    ['画像ではないファイル', 'これは文章です', '画像として読み込めませんでした'],
    ['空のファイル', '', '空のファイル'],
    ['大きすぎるファイル', Buffer.alloc(MAX_IMAGE_FILE_SIZE + 1), '大きすぎます'],
  ])('保存しない: %s', async (_name, data, message) => {
    expect(await upload(data)).toEqual({ ok: false, error: expect.stringContaining(message) as string });
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('途中で切れた画像は保存しない', async () => {
    const image = await createImage(200, 200).png({ compressionLevel: 0 }).toBuffer();

    expect(await upload(image.subarray(0, image.length / 2))).toMatchObject({ ok: false });
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('権限がなければ、ファイルを読まずに拒否する', async () => {
    vi.mocked(checkPermission).mockResolvedValue('ログインしてください。');

    expect(await upload(await createImage(1, 1).png().toBuffer())).toEqual({ ok: false, error: 'ログインしてください。' });
    expect(checkPermission).toHaveBeenCalledExactlyOnceWith('member');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('ファイルが含まれていなければ拒否する', async () => {
    const formData = new FormData();
    formData.set('file', 'text');

    expect(await saveUploadedImage(formData)).toEqual({ ok: false, error: 'ファイルが選択されていません。' });
  });

  it('データベースに保存できなければ、内部のエラーを見せずに失敗を伝える', async () => {
    insertValues.mockImplementation(() => ({ returning: () => Promise.reject(new Error('connection refused')) }));

    expect(await upload(await createImage(1, 1).png().toBuffer()))
      .toEqual({ ok: false, error: '「写真.png」のアップロードに失敗しました。' });
  });
});
