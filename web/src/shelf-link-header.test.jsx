import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import App from "./App";
import { startLab } from "./testServer";

// The header's Shelf link back to the Demo Shelf (owner, 2026-12-03) reads its own setting, SHELF_LINK_URL, through the real server's
// GET /api/shelf. SHELF_URL is the loopback shelf Real reads, never the link. MODE=mock: these tests never read a shelf on this machine.
let lab;
afterEach(async () => { cleanup(); await lab?.close(); lab = null; window.location.hash = ""; });

describe("Shelf link in the header", () => {
  it("shows exactly one Shelf link, to SHELF_LINK_URL (path kept), in a new tab; SHELF_URL does not leak into it", async () => {
    lab = await startLab({ env: { MODE: "mock", SHELF_LINK_URL: "https://shelf.example:8443/demo-shelf", SHELF_URL: "http://127.0.0.1:9" } });
    render(<App />);
    const bar = within(await screen.findByTestId("top-menu"));
    const link = await bar.findByRole("link", { name: "Shelf" });
    expect(link).toHaveAttribute("href", "https://shelf.example:8443/demo-shelf");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.getAllByRole("link", { name: "Shelf" })).toHaveLength(1);
  });

  it("shows no Shelf link when SHELF_LINK_URL is unset, even with SHELF_URL set", async () => {
    lab = await startLab({ env: { MODE: "mock", SHELF_URL: "http://127.0.0.1:9" } });
    render(<App />);
    await screen.findByTestId("rows");
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.queryByRole("link", { name: "Shelf" })).toBeNull();
  });
});
