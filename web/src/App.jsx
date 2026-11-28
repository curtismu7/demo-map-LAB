import React from "react";
import { getMap, getJson, postReset, setMode } from "./api";
import { applyTheme, savedTheme } from "./theme";
import { filterRows } from "./lib/filter.js";
import ShelfLink from "./components/ShelfLink.jsx";
import VerifyMark from "./components/VerifyMark.jsx";
import TopMenu from "./top-menu/TopMenu";
import HelpDialog from "./help-dialog/HelpDialog.jsx";
import ModeModal from "./mode-modal/ModeModal.jsx";
import { HELP_SECTIONS } from "./helpContent";
import Row from "./components/Row.jsx";
import TalkTrackSection from "./components/TalkTrackSection.jsx";
import { isRowOpen } from "./lib/rowOpen.js";

// The Real-or-mock modal's lines (it replaced the simulation banner). Until /api/info answers it says MOCK with the Mock line; if it never does, MOCK with the unknown line.
export const MODE_LINES = {
  mock: "A made-up sample shelf: invented apps on .example hosts. Nothing is read from your demo shelf or fetched from the network, and the AI-DEMO2 page links point at a placeholder address.",
  real: "Your local demo shelf, read live and read-only from this machine; running and not-running come from the shelf itself. With LINK_BASE_URL set the rows also carry the page links; without it, apps only.",
  unknown: "The server did not answer, so the mode is not known and nothing is shown until it does.",
};

export default function App() {
  const [info, setInfo] = React.useState(undefined); // undefined = loading, null = failed
  const [map, setMap] = React.useState(undefined);   // undefined = loading, null = failed
  const [mapError, setMapError] = React.useState(null);
  const [epoch, setEpoch] = React.useState(0);       // bumped on every mode switch: the data reloads
  const [switchError, setSwitchError] = React.useState("");
  const [theme, setTheme] = React.useState(savedTheme);
  const [query, setQuery] = React.useState("");
  const [closed, setClosed] = React.useState({});    // row id -> true when collapsed, false when opened; unset = the default (isRowOpen)
  const [showTalk, setShowTalk] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);

  React.useEffect(() => { applyTheme(theme); }, [theme]);
  React.useEffect(() => {
    let alive = true;
    setMap(undefined); setMapError(null);
    getJson("/api/info").then((i) => { if (alive) setInfo(i); }, () => { if (alive) setInfo(null); });
    getMap().then((m) => { if (alive) setMap(m); }, (e) => { if (alive) { setMap(null); setMapError(e); } });
    return () => { alive = false; };
  }, [epoch]);

  const real = info?.source === "real";
  async function switchTo(source) {
    setSwitchError("");
    const r = await setMode(source);
    if (!r.ok) setSwitchError(r.body?.detail || `Could not switch (HTTP ${r.status}).`);
    setEpoch((e) => e + 1);
  }
  // Reset (rule 3): the server is back to its launch mode; the data reloads with the epoch bump.
  async function resetLab() {
    setSwitchError("");
    const r = await postReset();
    if (!r.ok) setSwitchError(r.body?.detail || `Could not reset (HTTP ${r.status}).`);
    setEpoch((e) => e + 1);
  }

  const realHint = info && !info.realAvailable ? info.realReason || "Real is not configured. Mock keeps working." : "";
  const modeLines = { mock: info === null ? MODE_LINES.unknown : MODE_LINES.mock, real: MODE_LINES.real };
  const filtering = query.trim() !== "";
  const rows = React.useMemo(() => (map?.rows ? filterRows(map.rows, query) : []), [map, query]);
  const setAll = (isClosed) => setClosed(Object.fromEntries((map?.rows || []).map((r) => [r.id, isClosed])));

  return (
    <div className="app">
      <a className="skip-link" href="#main" data-testid="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      <header className="shell-bar">
        <span className="shell-brand"><span className="shell-logo" aria-hidden="true">DM</span> Demo Map <span className="shell-badge" data-testid="mode">{info ? (real ? "Real" : "Mock") : "..."}</span></span>
        <span className="shell-spacer" />
        <span className="shell-right">
          <TopMenu
            mode={{ value: real ? "real" : "mock", onChange: switchTo, realAvailable: info ? !!info.realAvailable : null, realHint: realHint }}
            theme={{ value: theme, onChange: setTheme }}
            talkTrack={{ active: showTalk, onToggle: () => setShowTalk((v) => !v) }}
            help={{ onClick: () => setHelpOpen(true), title: "What this lab is, and what is simulated" }}
            version={info?.version || null}
            onReset={resetLab}
          >
            <ShelfLink />
            <VerifyMark id="demo-map-lab" />
          </TopMenu>
        </span>
      </header>
      <main className="page" id="main" tabIndex={-1}>
        <h1 className="page-title">Demo Map</h1>
        <p className="lede">The demo family on one page: for the Personal Agent demo, the Digital Worker agent and each Ping product, the standalone apps that belong there and the AI-DEMO2 pages to open next to them.</p>
        {realHint && <p className="muted" id="real-hint" data-testid="real-hint">{realHint}</p>}
        {switchError && <p className="field-error" role="alert" data-testid="switch-error">{switchError}</p>}
        <div className="toolbar">
          <label className="filter">
            <span className="filter__label">Filter</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="App name or description" data-testid="filter" autoComplete="off" spellCheck={false} />
          </label>
          <span className="toolbar__buttons">
            <button type="button" data-testid="expand-all" onClick={() => setAll(false)}>Expand all</button>
            <button type="button" data-testid="collapse-all" onClick={() => setAll(true)}>Collapse all</button>
          </span>
        </div>
        {map && <p className="meta" data-testid="stamp">{map.counts.apps} apps, {map.counts.matched} placed in {map.counts.rows - (map.counts.unmatched ? 1 : 0)} rows, {map.counts.unmatched} under More apps, {map.counts.running} running{map.generatedAt ? `. Shelf data from ${map.generatedAt}.` : "."}</p>}
        {map?.warnings?.map((w) => <p key={w} className="notice" data-testid="warning">{w}</p>)}
        {showTalk && <TalkTrackSection />}
        <HelpDialog isOpen={helpOpen} onClose={() => setHelpOpen(false)} sections={HELP_SECTIONS} docsUrl="https://github.com/curtismu7/demo-map-LAB#readme" />
        {map === null ? (
          <div className="field-error" role="alert" data-testid="map-error">
            {mapError?.message || "The map could not be loaded."} Nothing is shown.
            {mapError?.problems?.length > 0 && <ul>{mapError.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
          </div>
        ) : map === undefined ? <p className="muted" data-testid="loading">Loading...</p>
          : (
            <div className="rows" data-testid="rows">
              {rows.map((r) => <Row key={r.id} row={r} filtering={filtering} open={isRowOpen(r, closed, filtering)} onToggle={() => setClosed((c) => ({ ...c, [r.id]: isRowOpen(r, c, filtering) }))} />)}
              {rows.length === 0 && <p className="muted" data-testid="no-match">Nothing matches the filter.</p>}
            </div>
          )}
      </main>
      <ModeModal mode={real ? "real" : "mock"} lines={modeLines} storageKey="dm-mode" />
    </div>
  );
}
