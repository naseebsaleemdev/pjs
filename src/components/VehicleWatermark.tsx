interface VehicleWatermarkProps {
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Subtle, light PJS Ventures watermark overlay for vehicle photography.
 */
export function VehicleWatermark({ size = 'md' }: VehicleWatermarkProps) {
  const textSize =
    size === 'lg'
      ? 'text-xl sm:text-2xl tracking-[0.22em]'
      : size === 'sm'
        ? 'text-[11px] sm:text-xs tracking-[0.16em]'
        : 'text-sm sm:text-base tracking-[0.18em]';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-[4] flex items-center justify-center overflow-hidden"
    >
      <span
        className={`font-display font-bold uppercase text-white/25 -rotate-12 whitespace-nowrap drop-shadow-[0_1px_2px_rgba(15,23,42,0.28)] ${textSize}`}
      >
        PJS Ventures
      </span>
    </div>
  );
}
