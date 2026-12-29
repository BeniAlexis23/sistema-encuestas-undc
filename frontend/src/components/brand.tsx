import Image from 'next/image';
export function Brand({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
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
        <p className="text-sm font-bold tracking-wide">
          UNDC <span className="font-normal opacity-40">|</span> Encuestas
        </p>
        {!compact && (
          <p className="mt-1 text-[10px] leading-4 opacity-60">Universidad Nacional de Cañete</p>
        )}
      </div>
    </div>
  );
}
