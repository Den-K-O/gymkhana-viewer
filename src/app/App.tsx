import { lazy, Suspense, useEffect, useMemo, useRef } from "react";
import { EditorCanvas } from "../editor/EditorCanvas";
import { FilePanel } from "../editor/panels/FilePanel";
import { IssuesPanel } from "../editor/panels/IssuesPanel";
import { MODE_READY, ModeTabs } from "../editor/panels/ModeTabs";
import { ParamsPanel } from "../editor/panels/ParamsPanel";
import { SelectionPanel } from "../editor/panels/SelectionPanel";
import { TurnPanel } from "../editor/panels/TurnPanel";
import { useFluidPath } from "../fluid/useFluidPath";
import { buildPath } from "../geometry/route";
import { Hud } from "../preview/Hud";
import { PreviewLayer } from "../preview/PreviewLayer";
import { PreviewPanel, togglePlay } from "../preview/PreviewPanel";
import { usePlaybackLoop } from "../preview/usePlaybackLoop";
import { PrintPanel } from "../print/PrintPanel";
import { PrintView } from "../print/PrintView";
import { usePrintModel } from "../print/usePrintModel";
import { simulate } from "../sim/speed";
import { FIGURES } from "../model/fixtures/figures";
import {
  cancelAll,
  deleteSelection,
  deleteTarget,
  flipSelectedTurn,
  runTime,
  toggleSnap,
  toggleTurnCentre,
} from "./actions";
import { restoreTrack, startAutosave } from "./persist";
import { useEditor, type Mode } from "./store";
import { LANG, LANGS, setLang, type Lang } from "./i18n";
import { S } from "./strings";
import { MOBILE_QUERY, nextSheet, useMedia, useUi } from "./ui";

const HelpView = lazy(() => import("../help/HelpView"));

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLInputElement ||
  t instanceof HTMLSelectElement ||
  t instanceof HTMLTextAreaElement;

function onKey(e: KeyboardEvent) {
  const typing = isTyping(e.target);
  if (e.key === "F1" || (e.key === "?" && !typing)) {
    e.preventDefault();
    useEditor.getState().setHelp(!useEditor.getState().helpOpen);
    return;
  }
  if (useEditor.getState().helpOpen) {
    if (e.key === "Escape") useEditor.getState().setHelp(false);
    return;
  }
  if (typing) return;
  if (e.code === "Space" && useEditor.getState().mode === "preview") {
    e.preventDefault();
    togglePlay(runTime.current);
    return;
  }
  const st = useEditor.getState();
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (mod && key === "z") {
    e.preventDefault();
    if (e.shiftKey) st.redo();
    else st.undo();
  } else if (mod && key === "y") {
    e.preventDefault();
    st.redo();
  } else if (mod) {
    return;
  } else if (e.key === "Delete" || e.key === "Backspace") {
    if (deleteTarget(st)) {
      e.preventDefault();
      deleteSelection();
    } else if (st.mode === "route") e.preventDefault();
  } else if (key === "c" || key === "x") {
    if (key === "c") toggleTurnCentre();
    else flipSelectedTurn();
  } else if (e.key === "Escape") {
    cancelAll();
  } else if (key === "g") {
    toggleSnap();
  } else if (e.key === "1" || e.key === "2" || e.key === "3" || e.key === "4") {
    const m = (["layout", "route", "preview", "print"] as Mode[])[+e.key - 1]!;
    if (MODE_READY[m]) st.setMode(m);
  }
}

export function App() {
  const track = useEditor((s) => s.track);
  const geo = useMemo(() => buildPath(track), [track]);
  const fluid = useFluidPath(track, geo);
  const mode = useEditor((s) => s.mode);
  // Route editing works on the geometric line (clicks, ghosts and turn arcs refer to it);
  // the other modes show and simulate the fluid line when there is one.
  const path = mode === "route" ? geo : fluid.path;
  const underlay =
    mode === "route" && fluid.path !== geo ? fluid.path : undefined;
  const hasRoute = track.route.turns.length > 0;
  const helpOpen = useEditor((s) => s.helpOpen);
  const sim = useMemo(
    () =>
      mode === "preview" && hasRoute ? simulate(path, track.params.sim) : null,
    [mode, hasRoute, path, track.params.sim],
  );
  const printModel = usePrintModel(track, path, mode === "print" && hasRoute);
  runTime.current = sim?.time ?? 0;
  usePlaybackLoop(sim?.time ?? 0, mode === "preview");

  useEffect(() => {
    useEditor.getState().load(restoreTrack() ?? structuredClone(FIGURES.gp8!));
    const stop = startAutosave();
    window.addEventListener("keydown", onKey);
    return () => {
      stop();
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const mobile = useMedia(MOBILE_QUERY);
  const panelOpen = useUi((s) => s.panelOpen);
  const sheet = useUi((s) => s.sheet);
  const sheetDrag = useRef<{ id: number; y: number } | null>(null);
  const layoutCls = mobile
    ? `app mobile sheet-${sheet}`
    : `app${panelOpen ? "" : " panel-closed"}`;

  return (
    <div className={layoutCls}>
      <aside className={`panel${!mobile && !panelOpen ? " collapsed" : ""}`}>
        {mobile ? (
          <div
            className="sheet-handle"
            role="button"
            aria-label={S.panel.sheet}
            title={S.panel.sheet}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              sheetDrag.current = { id: e.pointerId, y: e.clientY };
            }}
            onPointerUp={(e) => {
              const d = sheetDrag.current;
              sheetDrag.current = null;
              if (d?.id === e.pointerId)
                useUi.getState().setSheet(nextSheet(sheet, e.clientY - d.y));
            }}
            onPointerCancel={() => (sheetDrag.current = null)}
          >
            <span />
          </div>
        ) : (
          <button
            className="panel-expand"
            title={S.panel.expand}
            aria-label={S.panel.expand}
            onClick={() => useUi.getState().setPanelOpen(true)}
          >
            »
          </button>
        )}
        <div className="panel-content">
        <h1>
          {!mobile && (
            <button
              className="panel-collapse"
              title={S.panel.collapse}
              aria-label={S.panel.collapse}
              onClick={() => useUi.getState().setPanelOpen(false)}
            >
              «
            </button>
          )}
          <span className="app-title">{S.appTitle}</span>
          <select className="lang-select" value={LANG} title={S.language} aria-label={S.language} onChange={(e) => setLang(e.target.value as Lang)}>
            {LANGS.map((l) => (
              <option key={l.id} value={l.id} title={l.name}>
                {l.short}
              </option>
            ))}
          </select>
          <button
            className={`help-btn${helpOpen ? " on" : ""}`}
            title={S.help.button}
            aria-label={S.help.button}
            onClick={() => useEditor.getState().setHelp(!helpOpen)}
          >
            ?
          </button>
        </h1>
        <ModeTabs />
        <FilePanel />
        {mode === "route" && <TurnPanel path={path} />}
        {mode === "layout" && <SelectionPanel />}
        {mode === "preview" &&
          (hasRoute ? (
            <PreviewPanel sim={sim} />
          ) : (
            <p className="muted">{S.noRoutePreview}</p>
          ))}
        {mode === "print" &&
          (printModel ? (
            <PrintPanel ctx={printModel.ctx} pages={printModel.pages} />
          ) : (
            <p className="muted">{S.print.noRoute}</p>
          ))}
        {mode !== "print" && <ParamsPanel fluid={fluid} />}
        <IssuesPanel path={path} hasRoute={hasRoute} />
        </div>
      </aside>
      <main className="stage">
        {printModel ? (
          <PrintView ctx={printModel.ctx} pages={printModel.pages} />
        ) : (
          <EditorCanvas
            path={path}
            underlay={underlay}
            showPath={hasRoute || mode === "route"}
            overlay={
              sim
                ? (api) => (
                    <PreviewLayer
                      path={path}
                      sim={sim}
                      onFollow={api.centreOn}
                    />
                  )
                : undefined
            }
          />
        )}
        {sim && <Hud path={path} sim={sim} />}
        {helpOpen && (
          <Suspense fallback={null}>
            <HelpView />
          </Suspense>
        )}
      </main>
    </div>
  );
}
