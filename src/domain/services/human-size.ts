const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

/** The python script's human_size(): 1024 steps, one decimal above bytes. */
export function humanSize(bytes: number): string {
  let value = bytes;
  for (const unit of UNITS) {
    if (value < 1024 || unit === 'TB') {
      return unit === 'B' ? `${bytes} B` : `${value.toFixed(1)} ${unit}`;
    }
    value /= 1024;
  }
  return `${value.toFixed(1)} TB`;
}
