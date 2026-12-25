import {
  ButtonItem,
  PanelSection,
  PanelSectionRow,
  ModalRoot,
  showModal,
  Focusable,
  DialogButton,
  DialogBody,
  DialogControlsSection,
  DialogFooter,
  ToggleField,
} from "@decky/ui";
import { callable, definePlugin, toaster, addEventListener, removeEventListener } from "@decky/api";
import React, { useEffect, useRef, useState } from "react";
import { FaFolder, FaChevronLeft, FaHome } from "react-icons/fa";

const getLogsDir = callable<[], string>("get_logs_dir");
const setLogsDir = callable<[{ path: string }], { success: boolean; path?: string; error?: string }>("set_logs_dir");
const listDirectory = callable<[{ path: string }], { success: boolean; dirs?: string[]; parent?: string | null; current?: string; error?: string }>(
  "list_directory"
);
const getNotificationsEnabled = callable<[], boolean>("get_notifications_enabled");
const setNotificationsEnabled = callable<[{ enabled: boolean }], { success: boolean; error?: string }>("set_notifications_enabled");

const HOME_PATH = "/home/deck";

interface DirectoryPickerModalProps {
  startPath: string;
  closeModal: () => void;
  onSelect: (path: string) => void;
}

const DirectoryItem: React.FC<{
  item: string;
  onSelect: (item: string) => void;
}> = ({ item, onSelect }) => {
  const isParent = item === "..";

  return (
    <DialogButton
      style={{
        width: "100%",
        marginBottom: "4px",
        display: "flex",
        alignItems: "center",
        gap: "10px",
        fontSize: "14px",
        padding: "12px 14px",
      }}
      onClick={() => onSelect(item)}
    >
      {isParent ? <FaChevronLeft size={14} /> : <FaFolder size={14} />}
      {isParent ? ".. (Parent folder)" : item}
    </DialogButton>
  );
};

const DirectoryPickerModal: React.FC<DirectoryPickerModalProps> = ({ startPath, closeModal, onSelect }) => {
  const [currentPath, setCurrentPath] = useState<string>(startPath);
  const [directories, setDirectories] = useState<string[]>([]);
  const [parentPath, setParentPath] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrentPath(startPath);
    loadDirectories(startPath);
  }, [startPath]);

  // After loading finishes, focus the first button in the list
  useEffect(() => {
    if (!loading && listRef.current) {
      const firstButton = listRef.current.querySelector("button") as HTMLButtonElement | null;
      firstButton?.focus();
    }
  }, [loading]);

  const loadDirectories = async (path: string) => {
    setLoading(true);
    try {
      const res = await listDirectory({ path });
      if (res.success) {
        setDirectories(res.dirs || []);
        setParentPath(res.parent || null);
      } else {
        setDirectories([]);
        setParentPath(null);
      }
    } catch (e) {
      console.error("Error loading directories:", e);
      setDirectories([]);
      setParentPath(null);
    }
    setLoading(false);
  };

  const listItems = parentPath ? ["..", ...directories] : directories;

  const handleSelectItem = (item: string) => {
    if (item === "..") {
      handleGoUp();
    } else {
      const newPath = `${currentPath}${currentPath.endsWith("/") ? "" : "/"}${item}`;
      setCurrentPath(newPath);
      loadDirectories(newPath);
    }
  };

  const handleSelectCurrent = () => {
    onSelect(currentPath);
    closeModal();
  };

  const handleGoUp = () => {
    if (parentPath) {
      setCurrentPath(parentPath);
      loadDirectories(parentPath);
    }
  };

  const handleGoHome = () => {
    setCurrentPath(HOME_PATH);
    loadDirectories(HOME_PATH);
  };

  return (
    <ModalRoot onCancel={closeModal} closeModal={closeModal} bDisableBackgroundDismiss>
      <DialogBody>
        {/* Current path display */}
        <div
          style={{
            padding: "10px 12px",
            borderRadius: "4px",
            wordBreak: "break-all",
            fontSize: "13px",
            marginBottom: "12px",
            background: "var(--gpColor-Grey-7, rgba(255,255,255,0.05))",
            color: "var(--gpColor-Grey-2, #ccc)",
          }}
        >
          ?? {currentPath}
        </div>

        <DialogControlsSection>
          {loading ? (
            <div style={{ textAlign: "center", padding: "40px", color: "var(--gpColor-Grey-3, #aaa)" }}>
              Loading...
            </div>
          ) : (
            // flow-children="column" enables D-Pad up/down navigation between list items
            <Focusable ref={listRef} flow-children="column" style={{ display: "flex", flexDirection: "column" }}>
              {/* Always-visible Home button that jumps straight to the deck's home directory */}
              <DialogButton
                style={{
                  width: "100%",
                  marginBottom: "4px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  fontSize: "14px",
                  padding: "12px 14px",
                }}
                onClick={handleGoHome}
              >
                <FaHome size={14} />
                Home
              </DialogButton>
              {listItems.length > 0 ? (
                listItems.map((item, index) => (
                  <DirectoryItem
                    key={`${item}-${index}`}
                    item={item}
                    onSelect={handleSelectItem}
                  />
                ))
              ) : (
                <div style={{ padding: "20px", color: "var(--gpColor-Grey-3, #aaa)", fontSize: "14px", textAlign: "center" }}>
                  No subdirectories found
                </div>
              )}
            </Focusable>
          )}
        </DialogControlsSection>

        <div style={{ fontSize: "12px", color: "var(--gpColor-Grey-4, #666)", marginTop: "8px", textAlign: "center" }}>
          Use D-Pad to navigate ï¿½ (A) to open/select ï¿½ (B) to cancel
        </div>
      </DialogBody>

      {/* flow-children="row" enables left/right D-Pad navigation between Cancel and Select */}
      <DialogFooter>
        <Focusable flow-children="row" style={{ display: "flex", gap: "8px", justifyContent: "flex-end", padding: "0 4px" }}>
          <DialogButton onClick={closeModal} style={{ minWidth: 0, width: "100px", padding: "8px 12px", fontSize: "13px" }}>
            Cancel
          </DialogButton>
          <DialogButton onClick={handleSelectCurrent} style={{ minWidth: 0, width: "100px", padding: "8px 12px", fontSize: "13px" }}>
            Select
          </DialogButton>
        </Focusable>
      </DialogFooter>
    </ModalRoot>
  );
};

const Content = () => {
  const [logsDir, setLogsDirState] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [notificationsEnabled, setNotificationsEnabledState] = useState<boolean>(true);

  useEffect(() => {
    // Listen for toast events emitted from the Python backend
    const handler = (message: string) => {
      toaster.toast({ title: "Super Deck Logs", body: message });
    };
    addEventListener("super_deck_logs_toast", handler);
    return () => removeEventListener("super_deck_logs_toast", handler);
  }, []);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const [path, notifEnabled] = await Promise.all([
          getLogsDir(),
          getNotificationsEnabled(),
        ]);
        setLogsDirState(path);
        setNotificationsEnabledState(notifEnabled);
      } catch (e) {
        console.error("Error loading settings:", e);
      } finally {
        setLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleSelectPath = async (path: string) => {
    try {
      const result = await setLogsDir({ path });
      if (!result.success || !result.path) {
        throw new Error(result.error || "Could not save the log folder.");
      }
      setLogsDirState(result.path);
      setStatus("Log folder updated.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save the log folder.");
    }
  };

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
    let modalRef: any;
    modalRef = showModal(
      <DirectoryPickerModal startPath={logsDir || "/home"} closeModal={() => modalRef?.Close()} onSelect={handleSelectPath} />,
      window,
      {
        strTitle: "Select Log Directory",
        bHideMainWindowForPopouts: true,
        popupWidth: 700,
        popupHeight: 650,
        fnOnClose: () => modalRef?.Close(),
      }
    );
  };

  return (
    <>
      <PanelSection title="Settings">
        <PanelSectionRow>
          <div style={{ fontSize: "12px", color: "var(--gpColor-Grey-3, #aaa)", marginBottom: "4px" }}>Current log folder:</div>
          <div
            style={{
              fontSize: "11px",
              wordBreak: "break-all",
              color: "var(--gpColor-Grey-2, #ccc)",
              marginBottom: "12px",
            }}
          >
            {loading ? "Loading..." : `?? ${logsDir}`}
          </div>
        </PanelSectionRow>

        <PanelSectionRow>
          <ButtonItem layout="below" onClick={openDirectoryPicker}>
            <FaFolder style={{ marginRight: "8px" }} />
            Select Folder
          </ButtonItem>
        </PanelSectionRow>

        <PanelSectionRow>
          <ToggleField
            label="Notifications"
            description="Show toast when a log is created or ended"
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

    </>
  );
};

export default definePlugin(() => {
  return {
    name: "Super Deck Logs",
    title: <div>Super Deck Logs</div>,
    icon: <FaFolder />,
    content: <Content />,
  };
});
