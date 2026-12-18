import { useEffect, useRef, useState } from "react";
import { useStrings } from "../i18n/LanguageContext";

const ALLOWED_TAGS = new Set([
  "a", "blockquote", "br", "caption", "code", "em", "h1", "h2", "h3", "h4",
  "h5", "h6", "img", "li", "ol", "p", "pre", "span", "strong", "table", "tbody",
  "td", "th", "thead", "tr", "ul",
]);
const GLOBAL_ATTRIBUTES = new Set(["class", "title"]);
const TABLE_ATTRIBUTES = new Set(["colspan", "rowspan"]);

function isSafeDocxURL(value: string, allowImageData: boolean): boolean {
  try {
    const url = new URL(value, window.location.origin);
    if (["https:", "http:", "mailto:", "tel:"].includes(url.protocol)) return true;
    return allowImageData && /^data:image\/(?:png|gif|jpe?g|webp);base64,/i.test(value);
  } catch {
    return false;
  }
}

// Mammoth HTML is untrusted; strip unsupported elements and unsafe attributes.
export function sanitizeDocxHtml(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const element of Array.from(template.content.querySelectorAll("*"))) {
    const tag = element.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      element.replaceWith(...Array.from(element.childNodes));
      continue;
    }
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      const allowed = GLOBAL_ATTRIBUTES.has(name)
        || (tag === "a" && name === "href")
        || (tag === "img" && name === "src")
        || (["td", "th"].includes(tag) && TABLE_ATTRIBUTES.has(name));
      if (!allowed || ((name === "href" || name === "src") && !isSafeDocxURL(attribute.value, tag === "img"))) {
        element.removeAttribute(attribute.name);
      }
    }
  }
  return template.innerHTML;
}

export function applyDocxPageFit(host: HTMLElement, wrapper: HTMLElement, page: HTMLElement): number | null {
  const pageWidth = page.offsetWidth;
  const availableWidth = host.clientWidth;
  if (!pageWidth || !availableWidth) return null;
  const scale = Math.min(1, availableWidth / pageWidth);
  page.style.transformOrigin = "top left";
  page.style.transform = `scale(${scale})`;
  wrapper.style.height = `${page.offsetHeight * scale}px`;
  return scale;
}

export function DocxDocumentPreview({ blob, fitToWidth = false }: { blob: Blob; fitToWidth?: boolean }) {
  const copy = useStrings().sharedUi;
  const hostRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    const host = hostRef.current;
    if (!host) return;
    host.replaceChildren();
    setError(null);

    void (async () => {
      const stagingHost = document.createElement("div");
      try {
        const docx = await import("docx-preview");
        try {
          await docx.renderAsync(blob, stagingHost, stagingHost, {
            className: "docx",
            useBase64URL: true,
            renderAltChunks: false,
          });
        } catch (renderError) {
          // Keep a usable preview if docx-preview hits a DOM insertion error on
          // documents with unsupported or unusual Word markup.
          const mammoth = await import("mammoth");
          const { value } = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() });
          stagingHost.innerHTML = sanitizeDocxHtml(value);
          if (!stagingHost.childNodes.length) throw renderError;
        }
        if (cancelled) return;
        for (const link of Array.from(stagingHost.querySelectorAll<HTMLAnchorElement>("a[href]"))) {
          if (!isSafeDocxURL(link.href, false)) link.removeAttribute("href");
        }
        host.replaceChildren(...Array.from(stagingHost.childNodes));
        if (fitToWidth) {
          const wrapper = host.querySelector<HTMLElement>(".docx-wrapper");
          const page = wrapper?.querySelector<HTMLElement>(":scope > section.docx");
          if (wrapper && page) {
            const fitPage = () => applyDocxPageFit(host, wrapper, page);
            fitPage();
            if (typeof ResizeObserver !== "undefined") {
              resizeObserver = new ResizeObserver(fitPage);
              resizeObserver.observe(host);
              resizeObserver.observe(page);
            }
          }
        }
      } catch (err) {
        console.error("Failed to render DOCX preview:", err);
        if (!cancelled) setError(copy.documentNotRendered);
      }
    })();

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      host.replaceChildren();
    };
  }, [blob, copy.documentNotRendered, fitToWidth]);

  return (
    <div className="document-viewer-docx" ref={hostRef}>
      {error && <div className="document-preview-error" role="alert">{error}</div>}
    </div>
  );
}
