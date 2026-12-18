export function FootBar({ right }: { right: string }) {
  return (
    <footer className="footbar">
      <span>Quvlox Studio · Splitter</span>
      <span>{right}</span>
    </footer>
  );
}
