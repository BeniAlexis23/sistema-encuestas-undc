import Image from 'next/image';
export function Brand({
  compact = false,
  light = false,
  institutional = false,
}: {
  compact?: boolean;
  light?: boolean;
  institutional?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <Image
        src="/escudo-undc.png"
        alt="Escudo de la Universidad Nacional de Cañete"
        width={44}
        height={48}
        className="h-12 w-11 object-contain"
        priority
      />
      <div className={light ? 'text-white' : 'text-foreground'}>
        {institutional ? (
          <p className="flex items-center gap-2 text-sm font-bold">
            <span className="text-base text-primary">UNDC</span>
            <span className="border-l border-primary/30! pl-2 text-balance">
              Universidad Nacional de Cañete
            </span>
          </p>
        ) : (
          <p className="text-sm font-bold tracking-wide">
            UNDC <span className="font-normal opacity-40">|</span> Encuestas
          </p>
        )}{' '}
        {!institutional && !compact && (
          <p className="mt-1 text-[10px] leading-4 opacity-60">Universidad Nacional de Cañete</p>
        )}
      </div>
    </div>
  );
}
