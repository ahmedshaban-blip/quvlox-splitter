import { Icon } from '../../components/icon.tsx';
import { TextureButton } from '../../ui/texture-button.tsx';

export function FormFooter({ running, onSubmit }: { running: boolean; onSubmit: () => void }) {
  return (
    <div className="form-foot">
      <span className="check"><span className="box on" />Respect .gitignore</span>
      <span className="check"><span className="box on" />Keep line endings</span>
      <TextureButton onClick={onSubmit} disabled={running} className="ml-auto">
        Fetch repository <Icon name="arrow" size={13} />
      </TextureButton>
    </div>
  );
}
