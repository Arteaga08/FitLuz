import Image from 'next/image';
import { messages } from '@/lib/messages/es-MX';

// Placeholder drawn in the text color. As an <img> it cannot inherit it, hence the filter.
const Logo = ({ className = '' }: { className?: string }) => (
  <Image
    src="/logo-placeholder.svg"
    alt={messages.app.logoAlt}
    width={116}
    height={28}
    unoptimized
    loading="eager"
    className={`invert-[0.93] ${className}`}
  />
);

export { Logo };
