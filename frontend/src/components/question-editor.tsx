'use client';
import { ArrowUp, ArrowDown, Copy, Trash2, Plus, GripVertical } from 'lucide-react';
import type { Question, Option } from '@/lib/types';
import { typeLabels, uid } from '@/lib/utils';
import { Input, Textarea, Select } from './ui/input';
import { Button } from './ui/button';
import { Field } from './common';
export function QuestionEditor({
  question: q,
  index,
  count,
  locked,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: {
  question: Question;
  index: number;
  count: number;
  locked: boolean;
  onChange: (q: Question) => void;
  onMove: (delta: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  function list(kind: 'options' | 'rows', items: Option[]) {
    return (
      <div className="space-y-2">
        {items.map((o, i) => (
          <div key={o.id} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-center text-xs text-muted-foreground">{i + 1}</span>
            <Input
              aria-label={`${kind === 'options' ? 'Opción' : 'Fila'} ${i + 1}`}
              value={o.label}
              onChange={(e) =>
                onChange({
                  ...q,
                  [kind]: items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)),
                })
              }
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Eliminar ${kind === 'options' ? 'opción' : 'fila'} ${i + 1}`}
              onClick={() => onChange({ ...q, [kind]: items.filter((_, j) => j !== i) })}
            >
              <Trash2 className="text-muted-foreground" />
            </Button>
          </div>
        ))}
        <Button
          variant="ghost"
          size="sm"
          className="text-primary"
          onClick={() =>
            onChange({
              ...q,
              [kind]: [
                ...items,
                {
                  id: uid(),
                  label:
                    kind === 'options' ? `Opción ${items.length + 1}` : `Fila ${items.length + 1}`,
                },
              ],
            })
          }
        >
          <Plus />
          Agregar {kind === 'options' ? 'opción' : 'fila'}
        </Button>
      </div>
    );
  }
  return (
    <fieldset
      disabled={locked}
      className="group min-w-0 overflow-hidden rounded-xl border bg-white shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/30 px-5 py-3">
        <div className="flex items-center gap-2">
          <GripVertical className="size-4 text-muted-foreground/50" />
          <span className="text-xs font-semibold text-muted-foreground">
            PREGUNTA {String(index + 1).padStart(2, '0')}
          </span>
        </div>
        <div className="flex gap-1">
          <Button
            size="icon"
            variant="ghost"
            disabled={locked || index === 0}
            title="Subir pregunta"
            aria-label="Subir pregunta"
            onClick={() => onMove(-1)}
          >
            <ArrowUp />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            disabled={locked || index === count - 1}
            title="Bajar pregunta"
            aria-label="Bajar pregunta"
            onClick={() => onMove(1)}
          >
            <ArrowDown />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            title="Duplicar pregunta"
            aria-label="Duplicar pregunta"
            onClick={onDuplicate}
          >
            <Copy />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            title="Eliminar pregunta"
            aria-label="Eliminar pregunta"
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      <div className="space-y-5 p-5">
        <div className="grid items-start gap-4 md:grid-cols-[1fr_210px]">
          <Field label="Pregunta">
            <Textarea
              className="min-h-20"
              value={q.title}
              maxLength={2000}
              onChange={(e) => onChange({ ...q, title: e.target.value })}
            />
          </Field>
          <Field label="Tipo de respuesta">
            <Select
              value={q.type}
              onChange={(e) => {
                const type = e.target.value as Question['type'];
                onChange({
                  ...q,
                  type,
                  options:
                    ['single', 'multiple', 'select', 'matrix'].includes(type) &&
                    q.options.length < 2
                      ? [
                          { id: '1', label: type === 'matrix' ? '1 Muy insatisfecho' : 'Opción 1' },
                          { id: '2', label: type === 'matrix' ? '2 Insatisfecho' : 'Opción 2' },
                          ...(type === 'matrix'
                            ? [
                                { id: '3', label: '3 Regular' },
                                { id: '4', label: '4 Satisfecho' },
                                { id: '5', label: '5 Muy satisfecho' },
                              ]
                            : []),
                        ]
                      : q.options,
                  rows:
                    type === 'matrix' && !q.rows.length
                      ? [{ id: uid(), label: 'Primer enunciado' }]
                      : q.rows,
                });
              }}
            >
              {Object.entries(typeLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {['single', 'multiple', 'select', 'matrix'].includes(q.type) && (
          <div>
            <p className="mb-3 text-xs font-semibold text-muted-foreground">
              {q.type === 'matrix' ? 'COLUMNAS / OPCIONES DE RESPUESTA' : 'OPCIONES DE RESPUESTA'}
            </p>
            {list('options', q.options)}
          </div>
        )}
        {q.type === 'matrix' && (
          <div className="border-t pt-5">
            <p className="mb-3 text-xs font-semibold text-muted-foreground">FILAS / ENUNCIADOS</p>
            {list('rows', q.rows)}
          </div>
        )}
        {q.type === 'scale' && (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Valor mínimo">
              <Input
                type="number"
                min={0}
                max={9}
                value={q.min}
                onChange={(e) => onChange({ ...q, min: Number(e.target.value) })}
              />
            </Field>
            <Field label="Valor máximo">
              <Input
                type="number"
                min={1}
                max={10}
                value={q.max}
                onChange={(e) => onChange({ ...q, max: Number(e.target.value) })}
              />
            </Field>
            <Field label="Etiqueta del mínimo">
              <Input
                maxLength={100}
                value={q.minLabel}
                onChange={(e) => onChange({ ...q, minLabel: e.target.value })}
              />
            </Field>
            <Field label="Etiqueta del máximo">
              <Input
                maxLength={100}
                value={q.maxLabel}
                onChange={(e) => onChange({ ...q, maxLabel: e.target.value })}
              />
            </Field>
          </div>
        )}
        <div className="flex items-center justify-between border-t pt-4">
          <span className="text-xs text-muted-foreground">{typeLabels[q.type]}</span>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              className="size-4"
              checked={q.required}
              onChange={(e) => onChange({ ...q, required: e.target.checked })}
            />
            Respuesta obligatoria
          </label>
        </div>
      </div>
    </fieldset>
  );
}
