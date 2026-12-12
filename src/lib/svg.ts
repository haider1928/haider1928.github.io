export function validateSvg(source: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error("SVG document types are not accepted.");
  const parsed = new DOMParser().parseFromString(source, "image/svg+xml");
  if (parsed.querySelector("parsererror") || parsed.documentElement.localName !== "svg")
    throw new Error("Choose a valid SVG file.");
  if (
    parsed.querySelector(
      "script,foreignObject,iframe,object,embed,image,audio,video,animate,animateTransform,set",
    )
  )
    throw new Error("SVGs may not contain scripts, embedded documents, or external media.");
  for (const style of Array.from(parsed.querySelectorAll("style"))) {
    if (/javascript:|@import|expression\s*\(|url\s*\(\s*['"]?(?!#)/i.test(style.textContent ?? ""))
      throw new Error("SVG styles may not load external resources or scripts.");
  }
  for (const element of Array.from(parsed.querySelectorAll("*"))) {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();
      if (name.startsWith("on")) throw new Error("SVG event handlers are not accepted.");
      if ((name === "href" || name.endsWith(":href")) && value.length > 0 && !value.startsWith("#"))
        throw new Error("SVG links must point to an element inside the same file.");
      if (/url\s*\(\s*['"]?(?!#)|@import|javascript:/i.test(value))
        throw new Error("SVGs may not load external resources or scripts.");
    }
  }
}
