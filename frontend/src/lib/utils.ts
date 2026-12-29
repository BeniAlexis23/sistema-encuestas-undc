import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
export function dateLabel(value: string) {
  if (!value) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(
    new Date(
      value.length === 10
        ? value + 'T12:00:00'
        : value.replace(' ', 'T') + (value.endsWith('Z') ? '' : 'Z'),
    ),
  );
}
export const statusLabels = {
  DRAFT: 'Borrador',
  OPEN: 'Publicada',
  CLOSED: 'Cerrada',
  ARCHIVED: 'Archivada',
};
export const typeLabels = {
  short: 'Texto corto',
  long: 'Texto largo',
  single: 'Selección única',
  multiple: 'Selección múltiple',
  select: 'Lista desplegable',
  scale: 'Escala numérica',
  matrix: 'Matriz de satisfacción',
};
export function uid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export async function copyText(value: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const area = document.createElement('textarea');
  area.value = value;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  const copied = document.execCommand('copy');
  area.remove();
  if (!copied) throw new Error('No se pudo copiar. Selecciona y copia el enlace manualmente.');
}
