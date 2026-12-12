import { describe, expect, it } from "vitest";
import { groupSkills } from "@/lib/skills";
import { seedSettings } from "@/lib/seed";

describe("groupSkills", () => {
  it("puts each skill in exactly one group", () => {
    const g = groupSkills("Python, Nmap, LLM agents, Recon & OSINT, Automation");
    expect(g.map((x) => [x.name, x.items])).toEqual([
      ["Build", ["Python"]],
      ["Break", ["Nmap", "Recon & OSINT"]],
      ["Automate", ["LLM agents", "Automation"]],
    ]);
  });

  it("keeps every starter skill and drops empty groups", () => {
    const raw = seedSettings.skills;
    expect(groupSkills(raw).flatMap((g) => g.items)).toHaveLength(raw.split(",").length);
    expect(groupSkills("")).toEqual([]);
  });
});
