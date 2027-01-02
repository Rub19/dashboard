"use client";

import { Reorder } from "framer-motion";
import Modal from "@/components/ui/Modal";
import { useI18n } from "@/lib/hooks/useI18n";
import { Icon } from "@/lib/icons";
import { TODAY_WIDGETS, type TodayWidgetId } from "@/lib/today";

const LABELS: Record<TodayWidgetId, string> = {
  agenda: "calendar",
  tasks: "tasks",
  play: "games",
  music: "deckMusic",
  mail: "mail",
  notes: "notes",
  weather: "weather",
  focus: "focus",
  bills: "bills",
};

type Props = { open: boolean; onClose: () => void; chosen: TodayWidgetId[]; onChange: (next: TodayWidgetId[]) => void };

export default function WidgetChooser({ open, onClose, chosen, onChange }: Props) {
  const i18n = useI18n();
  const hidden = TODAY_WIDGETS.filter((id) => !chosen.includes(id));
  const move = (index: number, step: number) => {
    const next = [...chosen];
    const [id] = next.splice(index, 1);
    next.splice(index + step, 0, id);
    onChange(next);
  };
  return (
    <Modal isOpen={open} onClose={onClose} title={i18n("deckWidgets", "Widgets de l'accueil")} size="sm" hideFooter>
      <Reorder.Group axis="y" values={chosen} onReorder={onChange} className="chooser">
        {chosen.map((id, index) => (
          <Reorder.Item key={id} value={id} className="chooser__row">
            <span>{i18n(LABELS[id])}</span>
            <button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`${i18n("deckMoveUp", "Monter")} ${i18n(LABELS[id])}`}>
              <Icon name="arrow-up" className="h-4 w-4" />
            </button>
            <button type="button" disabled={index === chosen.length - 1} onClick={() => move(index, 1)} aria-label={`${i18n("deckMoveDown", "Descendre")} ${i18n(LABELS[id])}`}>
              <Icon name="arrow-down" className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => onChange(chosen.filter((entry) => entry !== id))} aria-label={`${i18n("deckHide", "Masquer")} ${i18n(LABELS[id])}`}>
              <Icon name="x" className="h-4 w-4" />
            </button>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      {hidden.length > 0 && (
        <div className="chooser__add">
          {hidden.map((id) => (
            <button key={id} type="button" onClick={() => onChange([...chosen, id])}>
              <Icon name="plus" className="h-4 w-4" />
              {i18n(LABELS[id])}
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
