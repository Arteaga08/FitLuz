import type { Icon } from '@/components/icons/IconBase';
import { Button, type ButtonVariant } from '@/components/ui/Button';

type CardActionProps = {
  icon: Icon;
  label: string;
  /** Says which plan, when the label alone does not. */
  name: string;
  variant?: ButtonVariant;
  loading?: boolean;
  onClick: () => void;
};

// In a narrow card only the icon stays, so the actions keep their place beside the text.
const CardAction = ({ icon: IconComponent, label, name, variant = 'secondary', loading = false, onClick }: CardActionProps) => (
  <Button
    variant={variant}
    aria-label={name}
    loading={loading}
    onClick={onClick}
    className="shrink-0 @max-[620px]:w-11 @max-[620px]:px-0"
  >
    {!loading && <IconComponent weight="bold" size={18} aria-hidden="true" />}
    <span className="@max-[620px]:hidden">{label}</span>
  </Button>
);

export { CardAction };
