/** Sorts the comma-separated `skills` setting into three groups, each with a category colour. */
const BREAK = /burp|nmap|owasp|recon|osint|pentest|metasploit|wireshark|forensic|security/i;
const AUTOMATE = /agent|automat|llm|\bai\b|scrap|bot/i;

export function groupSkills(raw: string | null | undefined) {
  const all = (raw ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  const groups = [
    {
      name: "Build",
      color: "var(--c-dev)",
      items: all.filter((k) => !BREAK.test(k) && !AUTOMATE.test(k)),
    },
    { name: "Break", color: "var(--c-sec)", items: all.filter((k) => BREAK.test(k)) },
    {
      name: "Automate",
      color: "var(--c-ai)",
      items: all.filter((k) => !BREAK.test(k) && AUTOMATE.test(k)),
    },
  ];
  return groups.filter((g) => g.items.length);
}
