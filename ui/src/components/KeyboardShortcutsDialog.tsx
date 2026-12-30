import { useI18n } from "../i18n";
import { SHORTCUT_ACTION_KEYS, SHORTCUT_CATEGORIES, SHORTCUT_CATEGORY_KEYS } from "../keyboardShortcutLabels";
import { formatShortcutChord, resolveShortcutBindings, SHORTCUT_ACTIONS } from "../keyboardShortcuts";
import { Dialog } from "./ui";
import "./KeyboardShortcutsDialog.css";

/** The viewer's own player shortcuts at a glance; disabled ones are left out. */
export default function KeyboardShortcutsDialog({ keyboardShortcuts, onClose }: { keyboardShortcuts?: string; onClose: () => void }) {
  const { t } = useI18n();
  const bindings = resolveShortcutBindings(keyboardShortcuts);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title={t("keyboardShortcuts")} closeLabel={t("close")} className="shortcuts-dialog">
      {SHORTCUT_CATEGORIES.map((category) => {
        const actions = SHORTCUT_ACTIONS.filter(([action, actionCategory]) => actionCategory === category && bindings[action]);
        if (actions.length === 0) return null;
        return (
          <section key={category} className="shortcuts-dialog__group">
            <h3>{t(SHORTCUT_CATEGORY_KEYS[category])}</h3>
            <dl>
              {actions.map(([action]) => (
                <div key={action}>
                  <dt>{t(SHORTCUT_ACTION_KEYS[action])}</dt>
                  <dd><kbd>{formatShortcutChord(bindings[action])}</kbd></dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </Dialog>
  );
}
