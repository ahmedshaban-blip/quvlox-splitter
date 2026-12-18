import { Icon } from '../../components/icon.tsx';
import { Module } from '../../components/module.tsx';

const GUARANTEES = [
  'A file is only split when it is larger than the chunk size.',
  'Nothing is dropped. The manifest lists every file it read.',
  'Every part is re-read and checked before you can download it.',
];

export function GuaranteesCard() {
  return (
    <Module title="Guarantees">
      <div>
        {GUARANTEES.map((text) => (
          <div className="guarantee" key={text}>
            <Icon name="check" size={13} />
            {text}
          </div>
        ))}
      </div>
    </Module>
  );
}
