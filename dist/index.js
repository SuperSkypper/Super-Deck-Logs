const manifest = {"name":"Super Deck Logs"};
const API_VERSION = 2;
const internalAPIConnection = window.__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit;
if (!internalAPIConnection) {
    throw new Error('[@decky/api]: Failed to connect to the loader as as the loader API was not initialized. This is likely a bug in Decky Loader.');
}
let api;
try {
    api = internalAPIConnection.connect(API_VERSION, manifest.name);
}
catch {
    api = internalAPIConnection.connect(1, manifest.name);
    console.warn(`[@decky/api] Requested API version ${API_VERSION} but the running loader only supports version 1. Some features may not work.`);
}
if (api._version != API_VERSION) {
    console.warn(`[@decky/api] Requested API version ${API_VERSION} but the running loader only supports version ${api._version}. Some features may not work.`);
}
const callable = api.callable;
const addEventListener = api.addEventListener;
const removeEventListener = api.removeEventListener;
const toaster = api.toaster;
const definePlugin = (fn) => {
    return (...args) => {
        return fn(...args);
    };
};

var DefaultContext = {
  color: undefined,
  size: undefined,
  className: undefined,
  style: undefined,
  attr: undefined
};
var IconContext = SP_REACT.createContext && /*#__PURE__*/SP_REACT.createContext(DefaultContext);

var _excluded = ["attr", "size", "title"];
function _objectWithoutProperties(e, t) { if (null == e) return {}; var o, r, i = _objectWithoutPropertiesLoose(e, t); if (Object.getOwnPropertySymbols) { var n = Object.getOwnPropertySymbols(e); for (r = 0; r < n.length; r++) o = n[r], -1 === t.indexOf(o) && {}.propertyIsEnumerable.call(e, o) && (i[o] = e[o]); } return i; }
function _objectWithoutPropertiesLoose(r, e) { if (null == r) return {}; var t = {}; for (var n in r) if ({}.hasOwnProperty.call(r, n)) { if (-1 !== e.indexOf(n)) continue; t[n] = r[n]; } return t; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function ownKeys(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
function _objectSpread(e) { for (var r = 1; r < arguments.length; r++) { var t = null != arguments[r] ? arguments[r] : {}; r % 2 ? ownKeys(Object(t), true).forEach(function (r) { _defineProperty(e, r, t[r]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function (r) { Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r)); }); } return e; }
function _defineProperty(e, r, t) { return (r = _toPropertyKey(r)) in e ? Object.defineProperty(e, r, { value: t, enumerable: true, configurable: true, writable: true }) : e[r] = t, e; }
function _toPropertyKey(t) { var i = _toPrimitive(t, "string"); return "symbol" == typeof i ? i : i + ""; }
function _toPrimitive(t, r) { if ("object" != typeof t || !t) return t; var e = t[Symbol.toPrimitive]; if (void 0 !== e) { var i = e.call(t, r); if ("object" != typeof i) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === r ? String : Number)(t); }
function Tree2Element(tree) {
  return tree && tree.map((node, i) => /*#__PURE__*/SP_REACT.createElement(node.tag, _objectSpread({
    key: i
  }, node.attr), Tree2Element(node.child)));
}
function GenIcon(data) {
  return props => /*#__PURE__*/SP_REACT.createElement(IconBase, _extends({
    attr: _objectSpread({}, data.attr)
  }, props), Tree2Element(data.child));
}
function IconBase(props) {
  var elem = conf => {
    var {
        attr,
        size,
        title
      } = props,
      svgProps = _objectWithoutProperties(props, _excluded);
    var computedSize = size || conf.size || "1em";
    var className;
    if (conf.className) className = conf.className;
    if (props.className) className = (className ? className + " " : "") + props.className;
    return /*#__PURE__*/SP_REACT.createElement("svg", _extends({
      stroke: "currentColor",
      fill: "currentColor",
      strokeWidth: "0"
    }, conf.attr, attr, svgProps, {
      className: className,
      style: _objectSpread(_objectSpread({
        color: props.color || conf.color
      }, conf.style), props.style),
      height: computedSize,
      width: computedSize,
      xmlns: "http://www.w3.org/2000/svg"
    }), title && /*#__PURE__*/SP_REACT.createElement("title", null, title), props.children);
  };
  return IconContext !== undefined ? /*#__PURE__*/SP_REACT.createElement(IconContext.Consumer, null, conf => elem(conf)) : elem(DefaultContext);
}

// THIS FILE IS AUTO GENERATED
function FaHome (props) {
  return GenIcon({"attr":{"viewBox":"0 0 576 512"},"child":[{"tag":"path","attr":{"d":"M280.37 148.26L96 300.11V464a16 16 0 0 0 16 16l112.06-.29a16 16 0 0 0 15.92-16V368a16 16 0 0 1 16-16h64a16 16 0 0 1 16 16v95.64a16 16 0 0 0 16 16.05L464 480a16 16 0 0 0 16-16V300L295.67 148.26a12.19 12.19 0 0 0-15.3 0zM571.6 251.47L488 182.56V44.05a12 12 0 0 0-12-12h-56a12 12 0 0 0-12 12v72.61L318.47 43a48 48 0 0 0-61 0L4.34 251.47a12 12 0 0 0-1.6 16.9l25.5 31A12 12 0 0 0 45.15 301l235.22-193.74a12.19 12.19 0 0 1 15.3 0L530.9 301a12 12 0 0 0 16.9-1.6l25.5-31a12 12 0 0 0-1.7-16.93z"},"child":[]}]})(props);
}function FaFolder (props) {
  return GenIcon({"attr":{"viewBox":"0 0 512 512"},"child":[{"tag":"path","attr":{"d":"M464 128H272l-64-64H48C21.49 64 0 85.49 0 112v288c0 26.51 21.49 48 48 48h416c26.51 0 48-21.49 48-48V176c0-26.51-21.49-48-48-48z"},"child":[]}]})(props);
}function FaChevronLeft (props) {
  return GenIcon({"attr":{"viewBox":"0 0 320 512"},"child":[{"tag":"path","attr":{"d":"M34.52 239.03L228.87 44.69c9.37-9.37 24.57-9.37 33.94 0l22.67 22.67c9.36 9.36 9.37 24.52.04 33.9L131.49 256l154.02 154.75c9.34 9.38 9.32 24.54-.04 33.9l-22.67 22.67c-9.37 9.37-24.57 9.37-33.94 0L34.52 272.97c-9.37-9.37-9.37-24.57 0-33.94z"},"child":[]}]})(props);
}

const UPDATE_URL = "https://github.com/SuperSkypper/Super-Deck-Logs/releases/latest/download/Super-Deck-Logs.zip";
const UPDATE_INTERVAL_MS = 6 * 60 * 60 * 1000;
const checkForUpdate = callable("check_for_update");

const getLogsDir = callable("get_logs_dir");
const setLogsDir = callable("set_logs_dir");
const listDirectory = callable("list_directory");
const getNotificationsEnabled = callable("get_notifications_enabled");
const setNotificationsEnabled = callable("set_notifications_enabled");
const HOME_PATH = "/home/deck";
const DirectoryItem = ({ item, onSelect }) => {
    const isParent = item === "..";
    return (SP_REACT.createElement(DFL.DialogButton, { style: {
            width: "100%",
            marginBottom: "4px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "14px",
            padding: "12px 14px",
        }, onClick: () => onSelect(item) },
        isParent ? SP_REACT.createElement(FaChevronLeft, { size: 14 }) : SP_REACT.createElement(FaFolder, { size: 14 }),
        isParent ? ".. (Parent folder)" : item));
};
const DirectoryPickerModal = ({ startPath, closeModal, onSelect }) => {
    const [currentPath, setCurrentPath] = SP_REACT.useState(startPath);
    const [directories, setDirectories] = SP_REACT.useState([]);
    const [parentPath, setParentPath] = SP_REACT.useState(null);
    const [loading, setLoading] = SP_REACT.useState(false);
    const listRef = SP_REACT.useRef(null);
    SP_REACT.useEffect(() => {
        setCurrentPath(startPath);
        loadDirectories(startPath);
    }, [startPath]);
    // After loading finishes, focus the first button in the list
    SP_REACT.useEffect(() => {
        if (!loading && listRef.current) {
            const firstButton = listRef.current.querySelector("button");
            firstButton?.focus();
        }
    }, [loading]);
    const loadDirectories = async (path) => {
        setLoading(true);
        try {
            const res = await listDirectory({ path });
            if (res.success) {
                setDirectories(res.dirs || []);
                setParentPath(res.parent || null);
            }
            else {
                setDirectories([]);
                setParentPath(null);
            }
        }
        catch (e) {
            console.error("Error loading directories:", e);
            setDirectories([]);
            setParentPath(null);
        }
        setLoading(false);
    };
    const listItems = parentPath ? ["..", ...directories] : directories;
    const handleSelectItem = (item) => {
        if (item === "..") {
            handleGoUp();
        }
        else {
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
    return (SP_REACT.createElement(DFL.ModalRoot, { onCancel: closeModal, closeModal: closeModal, bDisableBackgroundDismiss: true },
        SP_REACT.createElement(DFL.DialogBody, null,
            SP_REACT.createElement("div", { style: {
                    padding: "10px 12px",
                    borderRadius: "4px",
                    wordBreak: "break-all",
                    fontSize: "13px",
                    marginBottom: "12px",
                    background: "var(--gpColor-Grey-7, rgba(255,255,255,0.05))",
                    color: "var(--gpColor-Grey-2, #ccc)",
                } },
                 
                currentPath),
            SP_REACT.createElement(DFL.DialogControlsSection, null, loading ? (SP_REACT.createElement("div", { style: { textAlign: "center", padding: "40px", color: "var(--gpColor-Grey-3, #aaa)" } }, "Loading...")) : (
            // flow-children="column" enables D-Pad up/down navigation between list items
            SP_REACT.createElement(DFL.Focusable, { ref: listRef, "flow-children": "column", style: { display: "flex", flexDirection: "column" } },
                SP_REACT.createElement(DFL.DialogButton, { style: {
                        width: "100%",
                        marginBottom: "4px",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        fontSize: "14px",
                        padding: "12px 14px",
                    }, onClick: handleGoHome },
                    SP_REACT.createElement(FaHome, { size: 14 }),
                    "Home"),
                listItems.length > 0 ? (listItems.map((item, index) => (SP_REACT.createElement(DirectoryItem, { key: `${item}-${index}`, item: item, onSelect: handleSelectItem })))) : (SP_REACT.createElement("div", { style: { padding: "20px", color: "var(--gpColor-Grey-3, #aaa)", fontSize: "14px", textAlign: "center" } }, "No subdirectories found"))))),
            SP_REACT.createElement("div", { style: { fontSize: "12px", color: "var(--gpColor-Grey-4, #666)", marginTop: "8px", textAlign: "center" } }, "Use D-Pad to navigate \u00EF\u00BF\u00BD (A) to open/select \u00EF\u00BF\u00BD (B) to cancel")),
        SP_REACT.createElement(DFL.DialogFooter, null,
            SP_REACT.createElement(DFL.Focusable, { "flow-children": "row", style: { display: "flex", gap: "8px", justifyContent: "flex-end", padding: "0 4px" } },
                SP_REACT.createElement(DFL.DialogButton, { onClick: closeModal, style: { minWidth: 0, width: "100px", padding: "8px 12px", fontSize: "13px" } }, "Cancel"),
                SP_REACT.createElement(DFL.DialogButton, { onClick: handleSelectCurrent, style: { minWidth: 0, width: "100px", padding: "8px 12px", fontSize: "13px" } }, "Select")))));
};
const UpdatePanel = () => {
  const [update, setUpdate] = SP_REACT.useState(null);
  const [checking, setChecking] = SP_REACT.useState(false);
  const [copyStatus, setCopyStatus] = SP_REACT.useState("");

  const check = async () => {
    setChecking(true);
    setCopyStatus("");
    try {
      setUpdate(await checkForUpdate());
    } catch {
      setUpdate({ error: "Could not check for updates." });
    } finally {
      setChecking(false);
    }
  };

  SP_REACT.useEffect(() => {
    void check();
  }, []);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(UPDATE_URL);
      setCopyStatus("Link copied. Paste it into Decky’s Install Plugin from URL.");
    } catch {
      setCopyStatus("Could not copy the link. You can use the URL shown below.");
    }
  };

  const row = DFL.PanelSectionRow;
  return SP_REACT.createElement(DFL.PanelSection, { title: "Update" },
    SP_REACT.createElement(row, null,
      SP_REACT.createElement(DFL.ButtonItem, { layout: "below", onClick: check, disabled: checking },
        checking ? "Checking for updates…" : "Check for updates")),
    update && SP_REACT.createElement(row, null,
      SP_REACT.createElement("div", null, "error" in update ? update.error : update.available
        ? `Version ${update.latest} is available. Installed: ${update.installed}.`
        : `Version ${update.installed} is up to date.`)),
    update && "available" in update && update.available && SP_REACT.createElement(SP_REACT.Fragment, null,
      SP_REACT.createElement(row, null,
        SP_REACT.createElement(DFL.ButtonItem, { layout: "below", onClick: copyLink }, "Copy install link")),
      SP_REACT.createElement(row, null,
        SP_REACT.createElement("div", { style: { overflowWrap: "anywhere", userSelect: "text" } }, UPDATE_URL)),
      copyStatus && SP_REACT.createElement(row, null, SP_REACT.createElement("div", null, copyStatus))));
};

const Content = () => {
    const [logsDir, setLogsDirState] = SP_REACT.useState("");
    const [status, setStatus] = SP_REACT.useState("");
    const [loading, setLoading] = SP_REACT.useState(true);
    const [notificationsEnabled, setNotificationsEnabledState] = SP_REACT.useState(true);
    SP_REACT.useEffect(() => {
        const loadSettings = async () => {
            try {
                const [path, notifEnabled] = await Promise.all([
                    getLogsDir(),
                    getNotificationsEnabled(),
                ]);
                setLogsDirState(path);
                setNotificationsEnabledState(notifEnabled);
            }
            catch (e) {
                console.error("Error loading settings:", e);
            }
            finally {
                setLoading(false);
            }
        };
        loadSettings();
    }, []);
    const handleSelectPath = async (path) => {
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
        let modalRef;
        modalRef = DFL.showModal(SP_REACT.createElement(DirectoryPickerModal, { startPath: logsDir || "/home", closeModal: () => modalRef?.Close(), onSelect: handleSelectPath }), window, {
            strTitle: "Select Log Directory",
            bHideMainWindowForPopouts: true,
            popupWidth: 700,
            popupHeight: 650,
            fnOnClose: () => modalRef?.Close(),
        });
    };
    return (SP_REACT.createElement(SP_REACT.Fragment, null,
        SP_REACT.createElement(DFL.PanelSection, { title: "Settings" },
            SP_REACT.createElement(DFL.PanelSectionRow, null,
                SP_REACT.createElement("div", { style: { fontSize: "12px", color: "var(--gpColor-Grey-3, #aaa)", marginBottom: "4px" } }, "Current Log Folder:"),
                SP_REACT.createElement("div", { style: {
                        fontSize: "11px",
                        wordBreak: "break-all",
                        color: "var(--gpColor-Grey-2, #ccc)",
                        marginBottom: "12px",
                    } }, loading ? "Loading..." : `${logsDir}`)),
            SP_REACT.createElement(DFL.PanelSectionRow, null,
                SP_REACT.createElement(DFL.ButtonItem, { layout: "below", onClick: openDirectoryPicker },
                    SP_REACT.createElement(FaFolder, { style: { marginRight: "8px" } }),
                    "Select Folder")),
            SP_REACT.createElement(DFL.PanelSectionRow, null,
                SP_REACT.createElement(DFL.ToggleField, { label: "Notifications", description: "Show alerts for log activity and plugin updates", checked: notificationsEnabled, onChange: handleToggleNotifications })),
            status !== "" && (SP_REACT.createElement(DFL.PanelSectionRow, null,
                SP_REACT.createElement("div", { style: { fontSize: "12px", textAlign: "center" } }, status)))),
        SP_REACT.createElement(UpdatePanel, null)));
};
var index = definePlugin(() => {
    const toastListener = addEventListener("super_deck_logs_toast", (message) => {
        toaster.toast({ title: "Super Deck Logs", body: message });
    });

    let mounted = true;
    let notifiedVersion;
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
        title: SP_REACT.createElement("div", null, "Super Deck Logs"),
        icon: SP_REACT.createElement(FaFolder, null),
        content: SP_REACT.createElement(Content, null),
        onDismount() {
            mounted = false;
            clearInterval(updateTimer);
            removeEventListener("super_deck_logs_toast", toastListener);
        },
    };
});

export { index as default };
