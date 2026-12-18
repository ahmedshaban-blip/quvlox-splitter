import { Button } from '../../components/button.tsx';
import { Icon } from '../../components/icon.tsx';

export function FormFooter({ running, onSubmit }: { running: boolean; onSubmit: () => void }) {
  return (
    <div className="form-foot">
      <span className="check"><span className="box on" />Respect .gitignore</span>
      <span className="check"><span className="box on" />Keep line endings</span>
      <Button onClick={onSubmit} disabled={running}>
        Fetch repository <Icon name="arrow" size={13} />
      </Button>
    </div>
  );
}
