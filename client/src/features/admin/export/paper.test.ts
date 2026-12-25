import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Paper } from "./Paper";

describe("Paper", () => {
  // Une page nommée réservait une première feuille debout, blanche, au moindre élément invisible avant le tableau (25/12).
  it("couche la feuille pour tout le document, jamais par une page nommée", () => {
    expect(renderToStaticMarkup(createElement(Paper, null, "x"))).toContain("@page { size: A4 landscape");
    for (const file of ["print.css", "paper.css"]) {
      const css = readFileSync(`src/styles/${file}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(css).not.toMatch(/@page\s+[a-z]/);
      expect(css).not.toMatch(/[{;\s]page:\s/);
    }
  });
});
