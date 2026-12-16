'use client';

import type { CalendarLabelDto } from '@app/shared';
import { ArchiveIcon } from '@/components/icons/glyphs/ArchiveIcon';
import { ArrowCounterClockwiseIcon } from '@/components/icons/glyphs/ArrowCounterClockwiseIcon';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { TextField } from '@/components/ui/TextField';
import { calendarApi } from '@/lib/api/calendar';
import { toErrorMessage } from '@/lib/api/client';
import { messages } from '@/lib/messages/es-MX';
import { DEFAULT_LABEL_COLOR, LABEL_NAME_MAX, labelNameProblem } from '@/lib/settings/labelForm';
import { LabelColors } from './LabelColors';

const text = messages.settings.labels;

type LabelEditorProps = {
  /** The label being edited; undefined for a new one. */
  label?: CalendarLabelDto | undefined;
  labels: CalendarLabelDto[];
  onDone: (notice: string) => void;
  onCancel: () => void;
};

const LabelEditor = ({ label, labels, onDone, onCancel }: LabelEditorProps) => {
  const [name, setName] = useState(label?.name ?? '');
  const [color, setColor] = useState(label?.color ?? DEFAULT_LABEL_COLOR);
  const [problem, setProblem] = useState<string>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const run = async (request: () => Promise<unknown>, notice: string) => {
    setError('');
    setSaving(true);
    try {
      await request();
      onDone(notice);
    } catch (failure) {
      setError(toErrorMessage(failure) || text.failed);
      setSaving(false);
    }
  };

  const pendingChanges = () => {
    const clean = name.trim();
    return { ...(label && clean !== label.name && { name: clean }), ...(label && color.toLowerCase() !== label.color.toLowerCase() && { color }) };
  };

  const save = () => {
    const found = labelNameProblem(name, labels, label?.id);
    setProblem(found);
    if (found) return;
    if (!label) return void run(() => calendarApi.createLabel({ name: name.trim(), color }), text.saved);
    const changes = pendingChanges();
    if (Object.keys(changes).length === 0) return onCancel();
    void run(() => calendarApi.updateLabel(label.id, changes), text.saved);
  };

  // Archiving or restoring carries a pending rename or recolor, so none is lost.
  const toggleActive = () => {
    if (!label) return;
    const found = labelNameProblem(name, labels, label.id);
    setProblem(found);
    if (found) return;
    void run(() => calendarApi.updateLabel(label.id, { ...pendingChanges(), active: !label.active }), text.updated);
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      className="flex flex-col gap-3 rounded-control border border-border p-3"
    >
      <TextField
        label={text.name}
        value={name}
        maxLength={LABEL_NAME_MAX}
        error={problem}
        autoFocus
        onChange={(event) => {
          setName(event.target.value);
          setProblem(undefined);
        }}
      />
      <LabelColors value={color} onChange={setColor} />
      {label?.active && <p className="text-[0.8125rem] text-muted">{text.archiveHint}</p>}
      {error && <InlineError>{error}</InlineError>}
      <div className="flex flex-wrap gap-2">
        {label && (
          <Button variant="ghost" disabled={saving} onClick={toggleActive}>
            {label.active ? <ArchiveIcon weight="bold" size={18} aria-hidden="true" /> : <ArrowCounterClockwiseIcon weight="bold" size={18} aria-hidden="true" />}
            {label.active ? text.archive : text.restore}
          </Button>
        )}
        <span className="flex-1" />
        <Button variant="secondary" disabled={saving} onClick={onCancel}>
          {messages.common.cancel}
        </Button>
        <Button type="submit" loading={saving} loadingText={text.saving}>
          {text.save}
        </Button>
      </div>
    </form>
  );
};

export { LabelEditor };
