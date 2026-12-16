const projectArt: Record<string, string> = {
  skillbridge: "web-app.svg",
  "live-hacking-event": "security-tool.svg",
  "voip-esp32": "iot-esp32.svg",
  "board-ready": "ai-agent.svg",
};

export function projectArtworkPath(slug: string) {
  const key = slug.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const match = Object.entries(projectArt).find(([name]) => key.includes(name));
  return `/graphics/projects/${match?.[1] ?? "generic-project.svg"}`;
}

export function ProjectArt({ slug }: { slug: string }) {
  return (
    <img
      src={projectArtworkPath(slug)}
      alt=""
      aria-hidden="true"
      loading="lazy"
      className="h-full w-full object-cover"
    />
  );
}
