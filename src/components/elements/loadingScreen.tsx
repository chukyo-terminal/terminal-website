// SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>

'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { FiraCode } from '@/styles/font';
import { findSeasonalCommand } from '@/utils/seasonal-command';

import type { JSX } from 'react';

import styles from './loading-screen.module.css';


/**
 * ブート画面が閉じたときに `window` で発生するイベントの名前。
 */
export const BOOT_COMPLETE_EVENT = 'terminal:boot-complete';


/**
 * ブート画面を表示済みであることを記録する `sessionStorage` のキー。
 */
const BOOT_SEEN_KEY = 'terminal:boot-seen';


const BOOT_SCREEN_ID = 'loading-screen';


/**
 * 表示済みの場合に、ハイドレーションを待たずにブート画面を隠すスクリプト。
 */
const HIDE_SEEN_BOOT_SCRIPT = `try{if(sessionStorage.getItem('${BOOT_SEEN_KEY}'))`
  + `document.getElementById('${BOOT_SCREEN_ID}').hidden=true}catch{}`;


const ALERT_TRIGGER_RATE = 0.05;
const BASE_ERROR_CHANCE = 0.3;

type LogType = 'info' | 'success' | 'warning' | 'error';

type BootLogItem = {
  id: number;
  timestamp: string;
  message: string;
  type: LogType;
};

type BaseLogMessage = {
  msg: string;
  type: Extract<LogType, 'info' | 'success'>;
};

const logMessages: BaseLogMessage[] = [
  { msg: 'Initializing kernel...', type: 'info' },
  { msg: 'Loading modules...', type: 'info' },
  { msg: 'Detected CPU: Quantum Core i9-9990K @ 5.00GHz', type: 'info' },
  { msg: 'Memory: 128GB DDR5 RAM OK', type: 'info' },
  { msg: 'Mounting file systems...', type: 'success' },
  { msg: 'Checking disk integrity...', type: 'info' },
  { msg: '/dev/sda1: clean, 512/1024 files, 2048/4096 blocks', type: 'info' },
  { msg: 'Starting network services...', type: 'info' },
  { msg: 'Connected to eth0: 192.168.1.100', type: 'success' },
  { msg: 'Checking security protocols...', type: 'info' },
  { msg: 'Firewall enabled. Rules updated.', type: 'success' },
  { msg: 'Loading user interface...', type: 'info' },
  { msg: 'Starting X server...', type: 'info' },
  { msg: 'Establishing secure connection...', type: 'success' },
  { msg: 'Verifying identity...', type: 'success' },
  { msg: 'Loading portfolio data...', type: 'info' },
  { msg: 'Fetching assets from CDN...', type: 'info' },
  { msg: 'Compiling stylesheets...', type: 'info' },
  { msg: 'Executing scripts...', type: 'info' },
  { msg: 'System ready.', type: 'success' },
  { msg: 'Welcome to Chukyo University Terminal\'s website.', type: 'success' },
];


const secureRandom = (): number => {
  const randomValues = new Uint32Array(1);
  crypto.getRandomValues(randomValues);
  return randomValues[0] / 4_294_967_296;
};

const formatTimestamp = (): string => `[ ${(performance.now() / 1000).toFixed(6)} ]`;

const isAprilFirst = (): boolean => {
  const now = new Date();
  return now.getMonth() === 3 && now.getDate() === 1;
};

const getMessageClassName = (type: LogType): string => {
  switch (type) {
    case 'success': {
      return `${styles.logMessage} ${styles.logSuccess}`;
    }
    case 'info': {
      return `${styles.logMessage} ${styles.logInfo}`;
    }
    case 'warning': {
      return `${styles.logMessage} ${styles.logWarning}`;
    }
    case 'error': {
      return `${styles.logMessage} ${styles.logError}`;
    }
    default: {
      return styles.logMessage;
    }
  }
};


/**
 * ブート画面を省略するかどうかを判定する。
 *
 * @returns 同じセッションで表示済みの場合や、視差効果を減らす設定の場合は `true`
 */
function shouldSkipBoot(): boolean {
  if (globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return true;
  }
  try {
    return sessionStorage.getItem(BOOT_SEEN_KEY) !== null;
  } catch {
    return false; // ストレージを使用できない環境では、毎回表示する
  }
}


/**
 * ブート画面を表示しているかどうかを判定する。
 *
 * @returns 表示している場合は `true`
 */
export function isBooting(): boolean {
  return document.getElementById(BOOT_SCREEN_ID) !== null; // eslint-disable-line unicorn/prefer-query-selector
}


/**
 * ブート画面を表示済みとして記録する。
 */
function markBootAsSeen(): void {
  try {
    sessionStorage.setItem(BOOT_SEEN_KEY, '1');
  } catch {
    // ストレージを使用できない環境では記録しない
  }
}


/**
 * トップページを開いたときに、セッションごとに一度だけ表示するブート画面。
 *
 * @returns ブート画面の要素。表示しない場合は `null`
 */
export default function LoadingScreen(): JSX.Element | null {
  const [visible, setVisible] = useState<boolean>(true);

  // サイト内の移動で表示されたときに一瞬見えないよう、描画の前に判定する
  useLayoutEffect(() => {
    if (shouldSkipBoot()) {
      setVisible(false);
    }
  }, []);

  const finishBoot = useCallback((): void => {
    markBootAsSeen();
    setVisible(false);
    globalThis.dispatchEvent(new Event(BOOT_COMPLETE_EVENT));
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <>
      <BootSequence onFinish={finishBoot} />
      {/* クライアントで描画した script は実行されないため、React の警告を避けて text/plain にする */}
      <script
        type={globalThis.window === undefined ? 'text/javascript' : 'text/plain'}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: HIDE_SEEN_BOOT_SCRIPT }}
      />
    </>
  );
}


/**
 * 起動ログと進捗を順に表示する。
 *
 * @param properties - プロパティ（`onFinish` は、表示し終えたときとスキップしたときに呼び出す）
 * @returns ブート画面の要素
 */
function BootSequence({ onFinish }: { onFinish: () => void }): JSX.Element {
  const [logs, setLogs] = useState<BootLogItem[]>([]);
  const [showProgress, setShowProgress] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);

  const nextIdReference = useRef<number>(0);
  const progressValueReference = useRef<number>(0);
  const intervalReference = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutIdsReference = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    let cancelled = false;
    let logIndex = 0;
    let hasForcedAprilFirstError = false;
    const todayIsAprilFirst = isAprilFirst();
    // 期間限定の隠しコマンドの手がかりを混ぜる
    const seasonal = findSeasonalCommand(new Date());
    const bootMessages: BaseLogMessage[] = seasonal
      ? [
        ...logMessages.slice(0, -2),
        { msg: `cron: ${seasonal.schedule} guest ${seasonal.command}`, type: 'success' },
        ...logMessages.slice(-2),
      ]
      : logMessages;

    const isAlertTiming = (index: number): boolean => index > 2 && index < bootMessages.length - 2;

    const scheduleTimeout = (callback: () => void, delay: number): void => {
      const timeoutId = setTimeout(callback, delay);
      timeoutIdsReference.current.push(timeoutId);
    };

    const clearBootState = (): void => {
      setLogs([]);
      setShowProgress(false);
      setProgress(0);
      progressValueReference.current = 0;
      logIndex = 0;
    };

    const pushLogLine = (message: string, type: LogType): void => {
      nextIdReference.current += 1;
      setLogs((previous) => [
        ...previous,
        {
          id: nextIdReference.current,
          timestamp: formatTimestamp(),
          message,
          type,
        },
      ]);
    };

    const restartAfterError = (): void => {
      scheduleTimeout(() => {
        if (cancelled) {
          return;
        }
        clearBootState();
        addLogLine();
      }, 2000);
    };

    const startProgressBar = (): void => {
      setShowProgress(true);

      if (intervalReference.current) {
        clearInterval(intervalReference.current);
      }

      intervalReference.current = setInterval(() => {
        if (cancelled) {
          return;
        }

        if (progressValueReference.current >= 100) {
          if (intervalReference.current) {
            clearInterval(intervalReference.current);
            intervalReference.current = null;
          }
          scheduleTimeout(() => {
            if (!cancelled) {
              onFinish();
            }
          }, 500);
          return;
        }

        progressValueReference.current += secureRandom() * 5;
        if (progressValueReference.current > 100) {
          progressValueReference.current = 100;
        }
        setProgress(progressValueReference.current);
      }, 50);
    };

    const maybeInjectForcedAprilFirstError = (): boolean => {
      if (!todayIsAprilFirst || hasForcedAprilFirstError || !isAlertTiming(logIndex)) {
        return false;
      }

      hasForcedAprilFirstError = true;
      pushLogLine('BOOT ERROR: Kernel panic - not syncing: VFS: Unable to mount root fs', 'error');
      restartAfterError();
      return true;
    };

    const maybeInjectRandomAlert = (): void => {
      if (!isAlertTiming(logIndex) || secureRandom() >= ALERT_TRIGGER_RATE) {
        return;
      }

      const errorChance = todayIsAprilFirst ? Math.min(BASE_ERROR_CHANCE * 2, 1) : BASE_ERROR_CHANCE;
      const isError = secureRandom() < errorChance;
      const alertType: LogType = isError ? 'error' : 'warning';
      const alertMessage = isError
        ? 'CRITICAL ERROR: Kernel panic - not syncing: VFS: Unable to mount root fs'
        : 'WARNING: CPU temperature high';

      pushLogLine(alertMessage, alertType);

      if (isError) {
        restartAfterError();
      }
    };

    const appendNextBootMessage = (): void => {
      if (logIndex >= bootMessages.length) {
        return;
      }

      const log = bootMessages[logIndex];
      pushLogLine(log.msg, log.type);
      logIndex += 1;

      if (logIndex < bootMessages.length) {
        const delay = secureRandom() * 100 + 20;
        scheduleTimeout(() => {
          addLogLine();
        }, delay);
        return;
      }

      scheduleTimeout(() => {
        startProgressBar();
      }, 200);
    };

    const addLogLine = (): void => {
      if (cancelled || maybeInjectForcedAprilFirstError()) {
        return;
      }

      maybeInjectRandomAlert();
      appendNextBootMessage();
    };

    addLogLine();

    return () => {
      cancelled = true;

      if (intervalReference.current) {
        clearInterval(intervalReference.current);
      }

      for (const timeoutId of timeoutIdsReference.current) {
        clearTimeout(timeoutId);
      }
      timeoutIdsReference.current = [];
    };
  }, [onFinish]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onFinish();
      }
    };

    globalThis.addEventListener('keydown', handleKeyDown);
    return () => globalThis.removeEventListener('keydown', handleKeyDown);
  }, [onFinish]);

  return (
    <div id={BOOT_SCREEN_ID} className={`${styles.loadingScreen} ${FiraCode.className}`} suppressHydrationWarning>
      <div className={styles.bootLog} aria-hidden>
        {logs.map((log) => (
          <div key={log.id} className={styles.logLine}>
            <span className={styles.logTimestamp}>{log.timestamp}</span>
            <span className={getMessageClassName(log.type)}>{log.message}</span>
          </div>
        ))}
      </div>

      {showProgress && (
        <div className={styles.progressContainer} aria-hidden>
          <div className={styles.progressBarWrapper}>
            <span className={styles.progressLabel}>Starting...</span>
            <div className={styles.progressBarBg}>
              <div className={styles.progressBarFill} style={{ width: `${progress}%` }} />
            </div>
            <span className={styles.progressPercent}>{`${Math.floor(progress)}%`}</span>
          </div>
        </div>
      )}

      <button type="button" className={styles.skipButton} onClick={onFinish} autoFocus>
        スキップ
      </button>
    </div>
  );
}
