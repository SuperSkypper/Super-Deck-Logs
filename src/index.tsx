import { definePlugin, addEventListener, removeEventListener, toaster, checkForUpdate, UPDATE_URL, UPDATE_INTERVAL_MS, getHome, getLogsDir, getNotificationsEnabled, setNotificationsEnabled, FaFolder, iconLabel, DirectoryPickerModal, UpdatePanel } from "./controls.js";
const React = SP_REACT;
const { useState, useEffect } = React;
const { showModal, PanelSection, PanelSectionRow, ToggleField, DialogButton } = DFL;
type UpdateStatus = { installed: string; latest: string; available: boolean; url: string } | { error: string };

const Content = () => {
  const [home, setHome] = useState("");
  const [update, setUpdate] = useState<UpdateStatus | null>(null);
  async function check() {
    try { setUpdate({ ...await checkForUpdate(), url: UPDATE_URL }); }
    catch { setUpdate({ error: "Could not check for updates." }); }
  }
  useEffect(() => { void check(); }, []);
  const [logsDir, setLogsDirState] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [notificationsEnabled, setNotificationsEnabledState] = useState<boolean>(true);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const [path, notifEnabled, homePath] = await Promise.all([
          getLogsDir(),
          getNotificationsEnabled(), getHome(),
        ]);
        setLogsDirState(path);
        setHome(homePath);
        setNotificationsEnabledState(notifEnabled);
      } catch (e) {
        setStatus("Could not load settings. Reopen this panel to retry.");
      } finally {
        setLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleToggleNotifications = async (enabled: boolean) => {
    try {
      const result = await setNotificationsEnabled({ enabled });
      if (!result.success) {
        throw new Error(result.error || "Could not save the notification setting.");
      }
      setNotificationsEnabledState(enabled);
      setStatus("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save the notification setting.");
    }
  };

  const openDirectoryPicker = () => {
    const trigger = document.activeElement;
    let modalRef: ReturnType<typeof showModal>;
    modalRef = showModal(
      <DirectoryPickerModal startPath={logsDir || home} home={home} closeModal={() => modalRef?.Close()} onSelect={({ path }: { path: string }) => {
        setLogsDirState(path);
        setStatus("Log folder updated.");
      }} />,
      window,
      {
        strTitle: "Select Log Folder",
        bHideMainWindowForPopouts: true,
        popupWidth: 700,
        popupHeight: 650,
        fnOnClose: () => { if (trigger instanceof HTMLElement) trigger.focus(); },
      }
    );
  };

  return (
    <>
      <PanelSection title="Settings">
        <PanelSectionRow>
          <DialogButton disabled={loading || !home} onClick={openDirectoryPicker}
            style={{ width: "100%", margin: 0, minHeight: "40px", padding: "5px 10px", lineHeight: "1.2" }}>
            <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", minWidth: 0 }}>
              {iconLabel(FaFolder, "Log Folder")}
              {logsDir && <span title={logsDir} style={{ fontSize: "11px", lineHeight: "1.2", maxWidth: "100%",
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{logsDir.length > 36 ? "…" + logsDir.slice(-35) : logsDir}</span>}
            </span>
          </DialogButton>
        </PanelSectionRow>
        <PanelSectionRow>
          <ToggleField
            label="Notifications"
            description="Show alerts for log activity and plugin updates"
            checked={notificationsEnabled}
            onChange={handleToggleNotifications}
          />
        </PanelSectionRow>

        {status !== "" && (
          <PanelSectionRow>
            <div style={{ fontSize: "12px", textAlign: "center" }}>{status}</div>
          </PanelSectionRow>
        )}
      </PanelSection>
      <UpdatePanel update={update} check={check} />
    </>
  );
};

export default definePlugin(() => {
  const toastListener = addEventListener<[message: string]>("super_deck_logs_toast", (message) => {
    toaster.toast({ title: "Super Deck Logs", body: message });
  });

  let mounted = true;
  let notifiedVersion: string | undefined;
  const notifyAboutUpdate = async () => {
    try {
      const update = await checkForUpdate();
      if ("available" in update && update.available && update.latest !== notifiedVersion &&
          await getNotificationsEnabled() && mounted) {
        notifiedVersion = update.latest;
        toaster.toast({
          title: "Super Deck Logs",
          body: `Version ${update.latest} is available. Open Update in the plugin for the install link.`,
        });
      }
    } catch (error) {
      console.warn("Could not check for a Super Deck Logs update:", error);
    }
  };
  void notifyAboutUpdate();
  const updateTimer = setInterval(notifyAboutUpdate, UPDATE_INTERVAL_MS);

  return {
    name: "Super Deck Logs",
    title: <div>Super Deck Logs</div>,
    icon: <FaFolder />,
    content: <Content />,
    onDismount() {
      mounted = false;
      clearInterval(updateTimer);
      removeEventListener("super_deck_logs_toast", toastListener);
    },
  };
});
