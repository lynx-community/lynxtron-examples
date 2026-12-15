import { useCallback, useEffect, useState } from '@lynx-js/react';
import '@lynxtron-examples/config/tokens.css';
import './App.css';

interface DigestResult {
  sha256: string;
  crc32: string;
  bytes: number;
  codepoints: number;
  rounds: number;
  elapsedUs: number;
}

interface RuntimeInfo {
  module: string;
  abi: string;
  napiVersion: number;
  platform: string;
  arch: string;
  pid: number;
}

interface NativeHashModule {
  digest: (input: string, rounds?: number) => DigestResult;
  runtimeInfo: () => RuntimeInfo;
}

interface Preset {
  id: string;
  label: string;
  value: string;
  isLargeBuffer?: boolean;
}

const LARGE_BUFFER_SEED = 'lynxtron-weak-node-api-native-module-0123456789abcdef\n';
const LARGE_BUFFER_PAYLOAD = LARGE_BUFFER_SEED.repeat(1214).slice(0, 65536);

const PRESETS: Preset[] = [
  {
    id: 'hello',
    label: 'Hello Lynxtron',
    value: 'Hello, Lynxtron!',
  },
  {
    id: 'json',
    label: 'Config JSON',
    value: '{"app":"lynxtron","module":"NativeHash","abi":"weak-node-api","ipc":false}',
  },
  {
    id: 'utf8',
    label: 'UTF-8 Multilingual',
    value: 'Lynx 原生模块 — Weak Node-API 🚀',
  },
  {
    id: 'buffer64k',
    label: '64 KB Buffer',
    value: LARGE_BUFFER_PAYLOAD,
    isLargeBuffer: true,
  },
];

const ROUND_OPTIONS = [1, 100, 1000] as const;

const inputValueProp = (value: string) => ({ value }) as any;
const readInputValue = (e: any): string => e?.detail?.value ?? e?.value ?? '';

function getNativeHash(): NativeHashModule | null {
  'background only';
  const mod = (NativeModules as Record<string, unknown> | undefined)?.NativeHash;
  if (!mod || typeof mod !== 'object') return null;
  const candidate = mod as Partial<NativeHashModule>;
  if (typeof candidate.digest !== 'function' || typeof candidate.runtimeInfo !== 'function') {
    return null;
  }
  return candidate as NativeHashModule;
}

function formatDuration(elapsedUs: number): string {
  if (elapsedUs >= 1000) return `${(elapsedUs / 1000).toFixed(2)} ms`;
  return `${elapsedUs.toFixed(1)} µs`;
}

function formatThroughput(bytes: number, rounds: number, elapsedUs: number): string {
  if (elapsedUs <= 0 || bytes <= 0) return '—';
  const totalBytes = bytes * rounds;
  const mbPerSec = (totalBytes / (1024 * 1024)) / (elapsedUs / 1_000_000);
  if (mbPerSec >= 100) return `${mbPerSec.toFixed(0)} MB/s`;
  return `${mbPerSec.toFixed(1)} MB/s`;
}

export function App() {
  const [presetId, setPresetId] = useState<string>('hello');
  const [payload, setPayload] = useState<string>(PRESETS[0].value);
  const [rounds, setRounds] = useState<number>(1);
  const [info, setInfo] = useState<RuntimeInfo | null>(null);
  const [digest, setDigest] = useState<DigestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [runCount, setRunCount] = useState<number>(0);

  const runDigest = useCallback((nextPayload: string, nextRounds: number) => {
    'background only';
    try {
      const nativeHash = getNativeHash();
      if (!nativeHash) {
        setError(
          'NativeModules.NativeHash is not registered. Load build/native_hash.node before opening LynxWindow.',
        );
        setDigest(null);
        return;
      }
      const nextDigest = nativeHash.digest(nextPayload, nextRounds);
      setDigest(nextDigest);
      setError(null);
      setRunCount((n) => n + 1);
    } catch (err: any) {
      setError(err?.message ?? 'NativeHash.digest failed');
    }
  }, []);

  const loadRuntimeInfo = useCallback(() => {
    'background only';
    try {
      const nativeHash = getNativeHash();
      if (!nativeHash) {
        setError(
          'NativeModules.NativeHash is not registered. Load build/native_hash.node before opening LynxWindow.',
        );
        return;
      }
      setInfo(nativeHash.runtimeInfo());
    } catch (err: any) {
      setError(err?.message ?? 'NativeHash.runtimeInfo failed');
    }
  }, []);

  const syncInputText = useCallback((nextText: string) => {
    'background only';
    try {
      (lynx as any)
        ?.createSelectorQuery?.()
        ?.select?.('#payload-input')
        ?.invoke?.({ method: 'setValue', params: { value: nextText } })
        ?.exec?.();
    } catch {
      // Ignore if input is not mounted (e.g. 64 KB buffer mode).
    }
  }, []);

  useEffect(() => {
    loadRuntimeInfo();
    runDigest(PRESETS[0].value, 1);
    syncInputText(PRESETS[0].value);
  }, [loadRuntimeInfo, runDigest, syncInputText]);

  const handleSelectPreset = useCallback(
    (preset: Preset) => {
      setPresetId(preset.id);
      setPayload(preset.value);
      runDigest(preset.value, rounds);
      if (!preset.isLargeBuffer) {
        syncInputText(preset.value);
      }
    },
    [rounds, runDigest, syncInputText],
  );

  const handleInput = useCallback(
    (e: any) => {
      const next = readInputValue(e);
      const matched = PRESETS.find((p) => !p.isLargeBuffer && p.value === next);
      setPresetId(matched ? matched.id : 'custom');
      if (next === payload) return;
      setPayload(next);
      runDigest(next, rounds);
    },
    [payload, rounds, runDigest],
  );

  const handleSelectRounds = useCallback(
    (nextRounds: number) => {
      setRounds(nextRounds);
      runDigest(payload, nextRounds);
    },
    [payload, runDigest],
  );

  const handleRerun = useCallback(() => {
    runDigest(payload, rounds);
  }, [payload, rounds, runDigest]);

  const activePreset = PRESETS.find((p) => p.id === presetId);
  const isLargeBuffer = Boolean(activePreset?.isLargeBuffer);

  return (
    <view className="shell">
      <view className="header">
        <view className="header-left">
          <text className="title">Node-API Native Module</text>
          <text className="subtitle">
            Direct C++17 call via NativeModules.NativeHash — zero cross-process IPC
          </text>
        </view>
        <view className="runtime-pill">
          <view className={error ? 'status-dot status-dot-err' : 'status-dot'} />
          <text className="runtime-pill-text">
            {info
              ? `${info.abi} v${info.napiVersion} · ${info.platform}/${info.arch} · PID ${info.pid}`
              : error
                ? 'Module unavailable'
                : 'Loading runtime…'}
          </text>
        </view>
      </view>

      {error ? (
        <view className="error-card">
          <text className="error-title">Native module not loaded</text>
          <text className="error-body">{error}</text>
        </view>
      ) : null}

      <view className="card">
        <view className="card-header">
          <text className="section-label">Input Payload</text>
          <text className="section-meta">
            {isLargeBuffer ? '65,536 B synthetic UTF-8 buffer' : 'Live synchronous BTS → C++'}
          </text>
        </view>

        <view className="preset-row">
          {PRESETS.map((preset) => (
            <view
              key={preset.id}
              className={presetId === preset.id ? 'chip chip-active' : 'chip'}
              bindtap={() => handleSelectPreset(preset)}
            >
              <text className={presetId === preset.id ? 'chip-text chip-text-active' : 'chip-text'}>
                {preset.label}
              </text>
            </view>
          ))}
        </view>

        {isLargeBuffer ? (
          <view className="buffer-banner">
            <text className="buffer-summary">
              64 KB UTF-8 buffer active (65,536 bytes) — switch preset or tap Edit to type custom text
            </text>
            <view
              className="secondary-btn"
              bindtap={() => handleSelectPreset(PRESETS[0])}
            >
              <text className="secondary-btn-text">Edit Text</text>
            </view>
          </view>
        ) : (
          <input
            id="payload-input"
            className="text-input"
            placeholder="Type any UTF-8 text to hash synchronously in C++…"
            {...inputValueProp(payload)}
            bindinput={handleInput}
          />
        )}

        <view className="controls-row">
          <view className="rounds-group">
            <text className="control-label">C++ Rounds</text>
            {ROUND_OPTIONS.map((option) => (
              <view
                key={option}
                className={rounds === option ? 'chip chip-active' : 'chip'}
                bindtap={() => handleSelectRounds(option)}
              >
                <text className={rounds === option ? 'chip-text chip-text-active' : 'chip-text'}>
                  {`${option.toLocaleString()}×`}
                </text>
              </view>
            ))}
          </view>

          <view className="run-btn" bindtap={handleRerun}>
            <text className="run-btn-text">{`Run Digest (#${runCount})`}</text>
          </view>
        </view>
      </view>

      <view className="card output-card">
        <view className="card-header">
          <text className="section-label">Native Output</text>
          <text className="mono-meta">NativeModules.NativeHash.digest(input, rounds)</text>
        </view>

        <view className="hash-block">
          <text className="field-label">SHA-256</text>
          <text className="hash-value">{digest ? digest.sha256 : '—'}</text>
        </view>

        <view className="metrics-row">
          <view className="metric-box">
            <text className="field-label">CRC-32</text>
            <text className="metric-value">
              {digest ? `0x${digest.crc32}` : '—'}
            </text>
          </view>

          <view className="metric-box">
            <text className="field-label">UTF-8 Size</text>
            <text className="metric-value">
              {digest ? `${digest.bytes.toLocaleString()} B · ${digest.codepoints.toLocaleString()} cp` : '—'}
            </text>
          </view>

          <view className="metric-box">
            <text className="field-label">C++ Execution</text>
            <text className="metric-value">
              {digest
                ? `${formatDuration(digest.elapsedUs)} (${digest.rounds.toLocaleString()}×)`
                : '—'}
            </text>
          </view>

          <view className="metric-box metric-box-last">
            <text className="field-label">Throughput</text>
            <text className="metric-value">
              {digest ? formatThroughput(digest.bytes, digest.rounds, digest.elapsedUs) : '—'}
            </text>
          </view>
        </view>
      </view>

      <view className="footer">
        <text className="footer-text">
          Registered via LYNX_REGISTER_NATIVE_MODULE(&quot;NativeHash&quot;, ...) and invoked in-place from Lynx BTS.
        </text>
      </view>
    </view>
  );
}
