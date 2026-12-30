import { useEffect, useMemo, useState } from "react";
import { api } from "../../api";
import { emit } from "../../events";
import { useI18n } from "../../i18n";
import { SHORTCUT_ACTION_KEYS, SHORTCUT_CATEGORIES, SHORTCUT_CATEGORY_KEYS } from "../../keyboardShortcutLabels";
import { DEFAULT_SHORTCUTS, resolveShortcutBindings, serializeShortcutBindings, SHORTCUT_ACTIONS, shortcutConflicts, type ShortcutAction, type ShortcutBindings } from "../../keyboardShortcuts";
import { Button, Divider, SectionHeader, SettingRow, ShortcutInput, Switch } from "../ui";
import { useRemoteNavigationEnabled } from "../../remoteNavigationMode";
import "./KeyboardShortcutSettings.css";
import { scheduleSettingWrite } from "../../settingsWriteQueue";

export function KeyboardShortcutSettings({ showToast }: { showToast: (message: string) => void }) {
  const { t } = useI18n();
  const [bindings, setBindings] = useState<ShortcutBindings>(DEFAULT_SHORTCUTS);
  const [ready, setReady] = useState(false);
  const [remoteNavigation, setRemoteNavigation] = useRemoteNavigationEnabled();
  const conflicts = useMemo(() => shortcutConflicts(bindings), [bindings]);
  useEffect(() => { let active = true; api.settings().then(({ settings }) => { if (active) { setBindings(resolveShortcutBindings(settings.keyboard_shortcuts)); setReady(true); } }).catch(() => setReady(true)); return () => { active = false; }; }, []);
  const persist = (next: ShortcutBindings) => {
    setBindings(next);
    if (shortcutConflicts(next).size) return;
    scheduleSettingWrite("keyboard_shortcuts", { keyboard_shortcuts: serializeShortcutBindings(next) }, { onSaved: () => { emit("player-settings-changed"); showToast(t("playerSettingsSaved")); }, onError: () => showToast(t("shortcutSaveFailed")) });
  };
  return <div className="keyboard-shortcut-settings">
    <SectionHeader title={t("keyboardShortcuts")} description={t("keyboardShortcutsHint")} level={3} />
    <SettingRow label={t("remoteNavigation")} description={t("remoteNavigationHint")}>
      <Switch checked={remoteNavigation} onCheckedChange={setRemoteNavigation} ariaLabel={t("remoteNavigation")} />
    </SettingRow>
    {SHORTCUT_CATEGORIES.map((category) => <div className="keyboard-shortcut-settings__group" key={category}>
      <Divider label={t(SHORTCUT_CATEGORY_KEYS[category])} className="keyboard-shortcut-settings__category" />
      {SHORTCUT_ACTIONS.filter(([, actionCategory]) => actionCategory === category).map(([action, , , defaultValue]) => <SettingRow key={action} label={t(SHORTCUT_ACTION_KEYS[action])} description={conflicts.has(action) ? t("shortcutConflict") : undefined} className={conflicts.has(action) ? "keyboard-shortcut-settings__conflict" : undefined}>
        <ShortcutInput value={bindings[action]} defaultValue={defaultValue} label={t(SHORTCUT_ACTION_KEYS[action])} captureLabel={t("shortcutPressKeys")} clearLabel={t("shortcutClear")} resetLabel={t("shortcutReset")} invalid={conflicts.has(action)} disabled={!ready} digitFamily={action === "seekPercent"} onChange={(value) => persist({ ...bindings, [action]: value })} />
      </SettingRow>)}
    </div>)}
    <Button variant="secondary" disabled={!ready || Object.keys(bindings).every((action) => bindings[action as ShortcutAction] === DEFAULT_SHORTCUTS[action as ShortcutAction])} onClick={() => persist({ ...DEFAULT_SHORTCUTS })}>{t("shortcutResetAll")}</Button>
  </div>;
}
