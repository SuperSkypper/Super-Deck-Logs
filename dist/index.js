// src/controls.js
var manifest = { "name": "Super Deck Logs" };
var API_VERSION = 2;
var internalAPIConnection = window.__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit;
if (!internalAPIConnection) {
  throw new Error("[@decky/api]: Failed to connect to the loader as as the loader API was not initialized. This is likely a bug in Decky Loader.");
}
var api;
try {
  api = internalAPIConnection.connect(API_VERSION, manifest.name);
} catch {
  api = internalAPIConnection.connect(1, manifest.name);
  console.warn(`[@decky/api] Requested API version ${API_VERSION} but the running loader only supports version 1. Some features may not work.`);
}
if (api._version != API_VERSION) {
  console.warn(`[@decky/api] Requested API version ${API_VERSION} but the running loader only supports version ${api._version}. Some features may not work.`);
}
var callable = api.callable;
var addEventListener = api.addEventListener;
var removeEventListener = api.removeEventListener;
var toaster = api.toaster;
var definePlugin = (fn) => {
  return (...args) => {
    return fn(...args);
  };
};
var h = SP_REACT.createElement;
var { ButtonItem, PanelSection, PanelSectionRow } = DFL;
var getHome = callable("get_home");
var createLogFolder = callable("create_log_folder");
var UPDATE_URL = "https://github.com/SuperSkypper/Super-Deck-Logs/releases/latest/download/Super-Deck-Logs.zip";
var UPDATE_INTERVAL_MS = 6 * 60 * 60 * 1e3;
var checkForUpdate = callable("check_for_update");
var getLogsDir = callable("get_logs_dir");
var setLogsDir = callable("set_logs_dir");
var listDirectory = callable("list_directory");
var getNotificationsEnabled = callable("get_notifications_enabled");
var setNotificationsEnabled = callable("set_notifications_enabled");
async function copyInstallUrl(url, ownerDocument) {
  const focused = ownerDocument.activeElement;
  const field = ownerDocument.createElement("textarea");
  field.value = url;
  field.readOnly = true;
  field.tabIndex = -1;
  Object.assign(field.style, {
    position: "fixed",
    top: "0",
    left: "0",
    width: "1px",
    height: "1px",
    opacity: "0"
  });
  ownerDocument.body.appendChild(field);
  try {
    field.focus({ preventScroll: true });
    field.select();
    if (ownerDocument.execCommand?.("copy")) return;
  } catch {
  } finally {
    field.remove();
    focused?.focus?.({ preventScroll: true });
  }
  await ownerDocument.defaultView.navigator.clipboard.writeText(url);
}
function UpdatePanel({ update, check }) {
  const [checking, setChecking] = SP_REACT.useState(false);
  const [copyStatus, setCopyStatus] = SP_REACT.useState("");
  const installUrl = SP_REACT.useRef(null);
  async function refresh() {
    setChecking(true);
    setCopyStatus("");
    try {
      await check();
    } finally {
      setChecking(false);
    }
  }
  async function copyLink() {
    try {
      await copyInstallUrl(update.url, installUrl.current?.ownerDocument ?? document);
      setCopyStatus("Install link copied.");
    } catch {
      setCopyStatus("Could not copy the link. Use the URL shown below.");
    }
  }
  const status = update?.error ?? (update?.available ? `Version ${update.latest} is available. Installed: ${update.installed}.` : update ? `Version ${update.installed} is up to date.` : "Checking for updates\u2026");
  return h(
    PanelSection,
    { title: "Update" },
    h(PanelSectionRow, null, h(
      ButtonItem,
      { bottomSeparator: "none", layout: "below", disabled: checking, onClick: refresh },
      iconLabel(UpdateIcon, checking ? "Checking for updates\u2026" : "Check for Updates")
    )),
    h(PanelSectionRow, null, h("div", { role: "status" }, status)),
    update?.available && h(
      PanelSectionRow,
      null,
      h(ButtonItem, { bottomSeparator: "none", layout: "below", onClick: copyLink }, iconLabel(LinkIcon, "Copy Install URL"))
    ),
    update?.available && h(PanelSectionRow, null, h(
      "div",
      null,
      "Use Install Plugin from URL in Decky Developer settings.",
      h("div", { ref: installUrl, style: { overflowWrap: "anywhere", userSelect: "text" } }, update.url),
      copyStatus && h("div", { role: "status" }, copyStatus)
    ))
  );
}
function folderIcon(viewBox, path) {
  return ({ size = "1em", style }) => h("svg", {
    viewBox,
    width: size,
    height: size,
    fill: "currentColor",
    style,
    "aria-hidden": true
  }, h("path", { d: path }));
}
var FaHome = folderIcon("0 0 576 512", "M280.37 148.26L96 300.11V464a16 16 0 0 0 16 16l112.06-.29a16 16 0 0 0 15.92-16V368a16 16 0 0 1 16-16h64a16 16 0 0 1 16 16v95.64a16 16 0 0 0 16 16.05L464 480a16 16 0 0 0 16-16V300L295.67 148.26a12.19 12.19 0 0 0-15.3 0zM571.6 251.47L488 182.56V44.05a12 12 0 0 0-12-12h-56a12 12 0 0 0-12 12v72.61L318.47 43a48 48 0 0 0-61 0L4.34 251.47a12 12 0 0 0-1.6 16.9l25.5 31A12 12 0 0 0 45.15 301l235.22-193.74a12.19 12.19 0 0 1 15.3 0L530.9 301a12 12 0 0 0 16.9-1.6l25.5-31a12 12 0 0 0-1.7-16.93z");
var FaFolder = folderIcon("0 0 512 512", "M464 128H272l-64-64H48C21.49 64 0 85.49 0 112v288c0 26.51 21.49 48 48 48h416c26.51 0 48-21.49 48-48V176c0-26.51-21.49-48-48-48z");
var FaChevronLeft = folderIcon("0 0 320 512", "M34.52 239.03L228.87 44.69c9.37-9.37 24.57-9.37 33.94 0l22.67 22.67c9.36 9.36 9.37 24.52.04 33.9L131.49 256l154.02 154.75c9.34 9.38 9.32 24.54-.04 33.9l-22.67 22.67c-9.37 9.37-24.57 9.37-33.94 0L34.52 272.97c-9.37-9.37-9.37-24.57 0-33.94z");
var UpdateIcon = folderIcon("0 0 24 24", "M12 4a8 8 0 0 1 5.7 2.3L20 4v6h-6l2.3-2.3A6 6 0 0 0 6 12H4a8 8 0 0 1 8-8Zm8 8a8 8 0 0 1-13.7 5.7L4 20v-6h6l-2.3 2.3A6 6 0 0 0 18 12Z");
var LinkIcon = folderIcon("0 0 24 24", "M9 8H7a4 4 0 0 0 0 8h4v-2H7a2 2 0 0 1 0-4h2Zm6 0v2h2a2 2 0 0 1 0 4h-4v2h4a4 4 0 0 0 0-8Zm-7 3h8v2H8Z");
function iconLabel(Icon, label, role) {
  return h(
    "span",
    { role, style: { display: "inline-flex", alignItems: "center", gap: "6px" } },
    h(Icon, { size: 15, style: { flexShrink: 0 } }),
    h("span", null, label)
  );
}
var DirectoryItem = ({ item, onSelect, disabled }) => {
  const isParent = item === "..";
  return h(
    DFL.DialogButton,
    { style: {
      width: "100%",
      marginBottom: "4px",
      display: "flex",
      alignItems: "center",
      gap: "10px",
      fontSize: "14px",
      padding: "12px 14px"
    }, disabled, onClick: () => onSelect(item) },
    isParent ? h(FaChevronLeft, { size: 14 }) : h(FaFolder, { size: 14 }),
    isParent ? ".. (Parent folder)" : item
  );
};
var DirectoryPickerModal = ({ startPath, home, closeModal, onSelect }) => {
  const [currentPath, setCurrentPath] = SP_REACT.useState(startPath);
  const [directories, setDirectories] = SP_REACT.useState([]);
  const [parentPath, setParentPath] = SP_REACT.useState(null);
  const [loading, setLoading] = SP_REACT.useState(true);
  const listRef = SP_REACT.useRef(null);
  const [saving, setSaving] = SP_REACT.useState(false);
  const [saveError, setSaveError] = SP_REACT.useState("");
  const [listError, setListError] = SP_REACT.useState("");
  const [newFolderName, setNewFolderName] = SP_REACT.useState(null);
  const nameField = SP_REACT.useRef(null);
  const creatingFolder = SP_REACT.useRef(false);
  const selecting = SP_REACT.useRef(false);
  const request = SP_REACT.useRef(0);
  const focusChild = SP_REACT.useRef(null);
  const [missing, setMissing] = SP_REACT.useState(false);
  const creating = newFolderName !== null;
  SP_REACT.useEffect(() => {
    setCurrentPath(startPath);
    loadDirectories(startPath);
  }, [startPath]);
  SP_REACT.useEffect(() => {
    if (!loading && !creating && listRef.current) {
      const buttons = listRef.current.querySelectorAll("button");
      const index = directories.indexOf(focusChild.current);
      (index < 0 ? buttons[0] : buttons[index + (parentPath ? 2 : 1)])?.focus();
      focusChild.current = null;
    }
  }, [loading, creating]);
  SP_REACT.useEffect(() => {
    if (creating) nameField.current?.querySelector("input")?.focus();
  }, [creating]);
  const loadDirectories = async (path) => {
    const serial = ++request.current;
    setMissing(false);
    setSaveError("");
    setListError("");
    setLoading(true);
    try {
      const res = await listDirectory({ path });
      if (serial !== request.current) return;
      setMissing(res.missing === true);
      setParentPath(res.parent ?? null);
      setDirectories(res.success ? res.dirs : []);
      if (res.success) setCurrentPath(res.current);
      else setListError(res.error);
    } catch {
      if (serial !== request.current) return;
      setDirectories([]);
      setParentPath(null);
      setListError("Could not open this folder. Choose another folder.");
    } finally {
      if (serial === request.current) setLoading(false);
    }
  };
  const listItems = parentPath ? ["..", ...directories] : directories;
  const handleSelectItem = (item) => {
    if (saving || creating) return;
    if (item === "..") {
      handleGoUp();
    } else {
      const newPath = `${currentPath}${currentPath.endsWith("/") ? "" : "/"}${item}`;
      setCurrentPath(newPath);
      loadDirectories(newPath);
    }
  };
  const handleSelectCurrent = async () => {
    if (selecting.current || creatingFolder.current || loading || creating || listError && !missing) return;
    selecting.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const result = await setLogsDir({ path: currentPath, create: missing });
      if (!result.success || !result.path) {
        setSaveError(result.error || "Could not save this folder.");
        return;
      }
      onSelect(result);
      closeModal();
    } catch {
      setSaveError("Could not save this folder.");
    } finally {
      selecting.current = false;
      setSaving(false);
    }
  };
  const handleGoUp = () => {
    if (parentPath) {
      focusChild.current = currentPath.split("/").pop();
      setCurrentPath(parentPath);
      loadDirectories(parentPath);
    }
  };
  const handleGoHome = () => {
    setCurrentPath(home);
    loadDirectories(home);
  };
  async function handleCreateFolder() {
    if (loading || saving || listError || selecting.current || creatingFolder.current) return;
    setSaveError("");
    if (!creating) {
      setNewFolderName("");
      return;
    }
    const name = newFolderName.trim();
    if (!name) return;
    creatingFolder.current = true;
    setSaving(true);
    try {
      const result = await createLogFolder({ parent: currentPath, name });
      if (result.error) {
        setSaveError(result.error);
        return;
      }
      setNewFolderName(null);
      setCurrentPath(result.path);
      await loadDirectories(result.path);
    } catch {
      setSaveError("Could not create the folder.");
    } finally {
      creatingFolder.current = false;
      setSaving(false);
    }
  }
  function handleCancel() {
    if (saving || selecting.current || creatingFolder.current) return;
    if (creating) {
      setNewFolderName(null);
      setSaveError("");
    } else {
      closeModal();
    }
  }
  const actionStyle = { minWidth: 0, padding: "8px 12px", fontSize: "13px", whiteSpace: "nowrap" };
  return h(
    DFL.ModalRoot,
    { onCancel: handleCancel, closeModal, bDisableBackgroundDismiss: true },
    h(
      DFL.DialogBody,
      null,
      h("div", {
        title: currentPath,
        style: {
          padding: "10px 12px",
          borderRadius: "4px",
          overflowWrap: "anywhere",
          fontSize: "13px",
          marginBottom: "12px",
          background: "var(--gpColor-Grey-7, rgba(255,255,255,0.05))",
          color: "var(--gpColor-Grey-2, #ccc)"
        }
      }, currentPath),
      h(
        DFL.DialogControlsSection,
        null,
        h(
          DFL.Focusable,
          { "flow-children": "column" },
          creating && h(
            "div",
            {
              ref: nameField,
              onKeyDownCapture: (event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing || event.target.tagName !== "INPUT") return;
                event.preventDefault();
                event.stopPropagation();
                if (!event.repeat) void handleCreateFolder();
              }
            },
            h(DFL.TextField, {
              label: "Folder Name",
              value: newFolderName,
              disabled: saving,
              onChange: (event) => setNewFolderName(event.target.value)
            })
          ),
          h(
            "div",
            { style: { maxHeight: "min(290px, 40vh)", overflowY: "auto", paddingRight: "6px" } },
            loading ? h("div", { role: "status", style: { textAlign: "center", padding: "40px" } }, "Loading\u2026") : h(
              DFL.Focusable,
              {
                ref: listRef,
                "flow-children": "column",
                style: { display: "flex", flexDirection: "column" }
              },
              !creating && h(DFL.DialogButton, {
                style: {
                  width: "100%",
                  marginBottom: "4px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  fontSize: "14px",
                  padding: "12px 14px"
                },
                disabled: saving,
                onClick: handleGoHome
              }, h(FaHome, { size: 14 }), "Home"),
              ...!creating ? listItems.map((item) => h(DirectoryItem, {
                key: item,
                item,
                disabled: saving,
                onSelect: handleSelectItem
              })) : [],
              listError ? h("div", { role: "status", style: { padding: "20px", textAlign: "center" } }, listError) : !creating && directories.length === 0 && h("div", {
                style: { padding: "20px", color: "var(--gpColor-Grey-3, #aaa)", fontSize: "14px", textAlign: "center" }
              }, "No subfolders")
            )
          )
        )
      ),
      saveError && h("div", { role: "alert" }, saveError)
    ),
    h(
      DFL.DialogFooter,
      null,
      h(
        DFL.Focusable,
        {
          "flow-children": "row",
          style: { display: "flex", gap: "8px", justifyContent: "flex-end", padding: "0 4px" }
        },
        h(DFL.DialogButton, {
          onClick: handleCreateFolder,
          disabled: loading || saving || Boolean(listError) || creating && !newFolderName.trim(),
          style: { ...actionStyle, marginRight: "auto" }
        }, "Create Folder"),
        h(DFL.DialogButton, { onClick: handleCancel, disabled: saving, style: actionStyle }, "Cancel"),
        h(DFL.DialogButton, {
          onClick: handleSelectCurrent,
          disabled: loading || saving || creating || Boolean(listError) && !missing,
          style: actionStyle
        }, selecting.current ? "Saving\u2026" : missing ? "Create and Select" : "Select")
      )
    )
  );
};

// src/index.tsx
var React = SP_REACT;
var { useState, useEffect } = React;
var { showModal, PanelSection: PanelSection2, PanelSectionRow: PanelSectionRow2, ToggleField, DialogButton } = DFL;
var Content = () => {
  const [home, setHome] = useState("");
  const [update, setUpdate] = useState(null);
  async function check() {
    try {
      setUpdate({ ...await checkForUpdate(), url: UPDATE_URL });
    } catch {
      setUpdate({ error: "Could not check for updates." });
    }
  }
  useEffect(() => {
    void check();
  }, []);
  const [logsDir, setLogsDirState] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [notificationsEnabled, setNotificationsEnabledState] = useState(true);
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const [path, notifEnabled, homePath] = await Promise.all([
          getLogsDir(),
          getNotificationsEnabled(),
          getHome()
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
  const handleToggleNotifications = async (enabled) => {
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
    let modalRef;
    modalRef = showModal(
      /* @__PURE__ */ React.createElement(DirectoryPickerModal, { startPath: logsDir || home, home, closeModal: () => modalRef?.Close(), onSelect: ({ path }) => {
        setLogsDirState(path);
        setStatus("Log folder updated.");
      } }),
      window,
      {
        strTitle: "Select Log Folder",
        bHideMainWindowForPopouts: true,
        popupWidth: 700,
        popupHeight: 650,
        fnOnClose: () => {
          if (trigger instanceof HTMLElement) trigger.focus();
        }
      }
    );
  };
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(PanelSection2, { title: "Settings" }, /* @__PURE__ */ React.createElement(PanelSectionRow2, null, /* @__PURE__ */ React.createElement(
    DialogButton,
    {
      disabled: loading || !home,
      onClick: openDirectoryPicker,
      style: { width: "100%", margin: 0, minHeight: "40px", padding: "5px 10px", lineHeight: "1.2" }
    },
    /* @__PURE__ */ React.createElement("span", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", minWidth: 0 } }, iconLabel(FaFolder, "Log Folder"), logsDir && /* @__PURE__ */ React.createElement("span", { title: logsDir, style: {
      fontSize: "11px",
      lineHeight: "1.2",
      maxWidth: "100%",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap"
    } }, logsDir.length > 36 ? "\u2026" + logsDir.slice(-35) : logsDir))
  )), /* @__PURE__ */ React.createElement(PanelSectionRow2, null, /* @__PURE__ */ React.createElement(
    ToggleField,
    {
      label: "Notifications",
      description: "Show alerts for log activity and plugin updates",
      checked: notificationsEnabled,
      onChange: handleToggleNotifications
    }
  )), status !== "" && /* @__PURE__ */ React.createElement(PanelSectionRow2, null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: "12px", textAlign: "center" } }, status))), /* @__PURE__ */ React.createElement(UpdatePanel, { update, check }));
};
var index_default = definePlugin(() => {
  const toastListener = addEventListener("super_deck_logs_toast", (message) => {
    toaster.toast({ title: "Super Deck Logs", body: message });
  });
  let mounted = true;
  let notifiedVersion;
  const notifyAboutUpdate = async () => {
    try {
      const update = await checkForUpdate();
      if ("available" in update && update.available && update.latest !== notifiedVersion && await getNotificationsEnabled() && mounted) {
        notifiedVersion = update.latest;
        toaster.toast({
          title: "Super Deck Logs",
          body: `Version ${update.latest} is available. Open Update in the plugin for the install link.`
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
    title: /* @__PURE__ */ React.createElement("div", null, "Super Deck Logs"),
    icon: /* @__PURE__ */ React.createElement(FaFolder, null),
    content: /* @__PURE__ */ React.createElement(Content, null),
    onDismount() {
      mounted = false;
      clearInterval(updateTimer);
      removeEventListener("super_deck_logs_toast", toastListener);
    }
  };
});
export {
  index_default as default
};
