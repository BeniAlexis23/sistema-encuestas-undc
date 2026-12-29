import type { Metadata } from 'next';
import { ToastProvider } from '@/components/common';
import './globals.css';
export const metadata: Metadata = {
  title: { default: 'Encuestas UNDC', template: '%s | Encuestas UNDC' },
  description: 'Sistema institucional de encuestas de la Universidad Nacional de Cañete',
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
