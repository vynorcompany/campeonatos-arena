import { readFileSync } from "./helpers/style-source";
import assert from "node:assert/strict";

import { resolve } from "node:path";
import test from "node:test";
import { portalQuery } from "../src/lib/portal/navigation";

test("the athlete portal preserves the Ligas section requested by its navigation link", () => {
  const page = readFileSync(resolve(process.cwd(), "src/app/classificacao/[arenaSlug]/page.tsx"), "utf8");
  assert.match(portalQuery("leagues", "games"), /section=leagues/);
  assert.match(page, /searchParams\?\.section === "leagues"/);
});
