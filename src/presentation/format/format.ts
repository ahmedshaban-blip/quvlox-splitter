import { humanSize } from '../../domain/services/human-size.ts';
import { approxTokens } from '../../domain/values/token-estimate.ts';

export function bytesLabel(bytes: number): string {
  return humanSize(bytes);
}

export function tokensLabel(chars: number): string {
  return `≈ ${approxTokens(chars).toLocaleString('en-US')}`;
}

export function countLabel(value: number, unit: string): string {
  return `${value.toLocaleString('en-US')} ${unit}`;
}

export function percent(part: number, whole: number): string {
  if (whole <= 0) return '0%';
  return `${Math.round((part / whole) * 100)}%`;
}

export function clockLabel(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function timeLabel(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

export function shortCommit(commit: string): string {
  return commit.slice(0, 12);
}
