import { beforeEach, describe, expect, it, vi } from "vitest";

/* jsdom has no matchMedia; the theme module reads it when it loads. */
function stubSystem(dark: boolean) {
  vi.stubGlobal("matchMedia", () => ({ matches: dark, addEventListener() {}, removeEventListener() {} }));
}

describe("theme", () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    document.documentElement.className = "";
  });

  it("cycles system, light, dark", async () => {
    stubSystem(false);
    const { nextTheme } = await import("./theme");
    expect(nextTheme("system")).toBe("light");
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme("dark")).toBe("system");
  });

  it("follows the system until a choice is made, and remembers the choice in this browser", async () => {
    stubSystem(true);
    const { setTheme } = await import("./theme");
    setTheme("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("platerelay.theme")).toBe("light");
    setTheme("system");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("platerelay.theme")).toBeNull();
  });
});
