import { Icon } from '../../components/icon.tsx';

/**
 * What the card says next to its own action: why it failed, or what it saved.
 * The failure sits here, not in a hint at the top, because this is where the
 * person who just pressed the button is looking.
 */
export function DownloadNotice({ text, failed }: { text: string | null; failed: boolean }) {
  if (!text) return null;
  if (!failed) return <p className="hint" role="status">{text}</p>;
  return (
    <p className="error-line" role="alert">
      <Icon name="warning" size={12} />
      <span>{text}</span>
    </p>
  );
}
