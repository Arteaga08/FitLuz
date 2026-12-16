import type { Ref, SVGProps } from 'react';

type BaseIconProps = Omit<SVGProps<SVGSVGElement>, 'ref'> & {
  ref?: Ref<SVGSVGElement>;
  /** Accessible name, rendered as the SVG title. */
  alt?: string;
  size?: string | number;
  color?: string;
  mirrored?: boolean;
};

type Weight = 'bold' | 'fill';

type IconProps<W extends Weight = 'bold'> = BaseIconProps & { weight: W };

// What every icon can be asked for, so one can be passed around without knowing which it is.
type Icon = (props: IconProps<'bold'>) => React.ReactNode;

// Same markup as Phosphor's own SSR base, so swapping the import changes nothing on screen.
const IconBase = ({
  weight,
  weights,
  alt,
  size = '1em',
  color = 'currentColor',
  mirrored,
  children,
  ...props
}: BaseIconProps & { weight: Weight; weights: Partial<Record<Weight, React.ReactNode>> }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    fill={color}
    viewBox="0 0 256 256"
    transform={mirrored ? 'scale(-1, 1)' : undefined}
    {...props}
  >
    {alt ? <title>{alt}</title> : null}
    {children}
    {weights[weight]}
  </svg>
);

export { IconBase };
export type { Icon, IconProps };
