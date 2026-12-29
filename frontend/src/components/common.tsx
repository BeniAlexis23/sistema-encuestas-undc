'use client';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useId,
  Children,
  cloneElement,
  isValidElement,
  type ReactNode,
} from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import { Button } from './ui/button';
export function Loading({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-muted-foreground">
      <Loader2 className="size-5 animate-spin" />
      {label}
    </div>
  );
}
export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <span>{message}</span>
      </div>
      {retry && (
        <Button className="mt-3" variant="outline" onClick={retry}>
          Volver a intentar
        </Button>
      )}
    </div>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  const generatedId = useId();
  const items = Children.toArray(children);
  const controlIndex = items.findIndex((child) => isValidElement(child));
  const control = items[controlIndex];
  const controlProps = isValidElement<{ id?: string; 'aria-describedby'?: string }>(control)
    ? control.props
    : {};
  const fieldId = controlProps.id || generatedId;
  return (
    <div className="grid gap-2 text-sm font-medium">
      <label htmlFor={fieldId}>{label}</label>
      {items.map((child, index) =>
        index === controlIndex &&
        isValidElement<{ id?: string; 'aria-describedby'?: string }>(child)
          ? cloneElement(child, {
              id: fieldId,
              ...(hint ? { 'aria-describedby': `${fieldId}-hint` } : {}),
            })
          : child,
      )}
      {hint && (
        <span id={`${fieldId}-hint`} className="text-xs font-normal text-muted-foreground">
          {hint}
        </span>
      )}
    </div>
  );
}
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    else if (!open) ref.current?.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onCancel={onClose}
      onClose={onClose}
      className="m-auto w-[calc(100%_-_2rem)] max-w-lg rounded-2xl border border-border bg-background p-0 shadow-2xl backdrop:bg-slate-950/35"
    >
      <div className="flex items-center justify-between border-b p-5">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Button variant="ghost" size="icon" aria-label="Cerrar ventana" onClick={onClose}>
          <X />
        </Button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
    </dialog>
  );
}
const ToastContext = createContext<(message: string, error?: boolean) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null);
  const showToast = useCallback(
    (message: string, error = false) => setToast({ message, error }),
    [],
  );
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {toast && (
        <div
          role={toast.error ? 'alert' : 'status'}
          className={`fixed bottom-6 right-6 z-50 flex max-w-[calc(100%-3rem)] items-center gap-3 rounded-xl border bg-background px-5 py-4 text-sm shadow-xl ${toast.error ? 'border-red-200 text-red-800' : 'border-green-200 text-green-900'}`}
        >
          {toast.error ? (
            <AlertCircle className="size-5 shrink-0" />
          ) : (
            <CheckCircle2 className="size-5 shrink-0" />
          )}
          {toast.message}
          <button aria-label="Cerrar aviso" onClick={() => setToast(null)}>
            <X className="ml-2 size-4" />
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
