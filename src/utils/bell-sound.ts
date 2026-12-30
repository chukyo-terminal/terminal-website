// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

/**
 * 鐘の基音の周波数（Hz）。
 */
const FUNDAMENTAL = 130;


/**
 * 鐘の音を構成する部分音。周波数の近い2つの基音で、梵鐘に特有のうなりを出す。
 */
const PARTIALS = [
  { ratio: 1, gain: 0.5, decay: 7 },
  { ratio: 1.008, gain: 0.35, decay: 7 },
  { ratio: 2.03, gain: 0.3, decay: 4 },
  { ratio: 2.74, gain: 0.2, decay: 2.5 },
  { ratio: 3.76, gain: 0.12, decay: 1.5 },
  { ratio: 5.4, gain: 0.08, decay: 0.7 },
];


const VOLUME = 0.4;


/**
 * 鐘の音を鳴らす。
 *
 * @param context - 音声の出力先
 * @returns 余韻を止める関数
 */
export function playBell(context: AudioContext): () => void {
  const start = context.currentTime;
  const output = context.createGain();
  output.gain.value = VOLUME;
  output.connect(context.destination);

  for (const { ratio, gain, decay } of PARTIALS) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.frequency.value = FUNDAMENTAL * ratio;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(gain, start + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    oscillator.connect(envelope).connect(output);
    oscillator.start(start);
    oscillator.stop(start + decay);
  }

  return () => output.gain.setTargetAtTime(0, context.currentTime, 0.1);
}
