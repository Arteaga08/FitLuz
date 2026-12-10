const AuthTitle = ({ title, text }: { title: string; text: string }) => (
  <div className="mb-6">
    <h1 className="mb-2 font-display text-3xl leading-[1.15] font-semibold tracking-[-0.025em]">{title}</h1>
    <p className="text-muted">{text}</p>
  </div>
);

export { AuthTitle };
