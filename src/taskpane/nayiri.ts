import type { DocumentSpelling } from "../engine/lexicon/lexicon";
import type { TextKey } from "./i18n";

export interface NayiriDictionary {
  id: number;
  value: string;
  label: TextKey;
  spelling: DocumentSpelling;
}

/** Main Armenian dictionaries hosted by Nayiri.com. The first book prints classical spelling. */
export const NAYIRI_DICTIONARIES: NayiriDictionary[] = [
  { id: 24, value: "nayiri-24", label: "dictAghayan", spelling: "reformed" },
  { id: 6, value: "nayiri-6", label: "dictMalkhasiants", spelling: "classical" },
  { id: 29, value: "nayiri-29", label: "dictAcademy", spelling: "reformed" },
  { id: 8, value: "nayiri-8", label: "dictDonigian", spelling: "classical" },
  { id: 25, value: "nayiri-25", label: "dictSukiasyan1967", spelling: "reformed" },
  { id: 47, value: "nayiri-47", label: "dictSukiasyan2009", spelling: "reformed" },
];

const SEARCH = /^http:\/\/www\.nayiri\.com\/imagedDictionaryBrowser\.jsp\?dictionaryId=\d+&query=/;

export function nayiriByValue(value: string): NayiriDictionary | undefined {
  return NAYIRI_DICTIONARIES.filter((item) => item.value === value)[0];
}

/** Same headword search Nayiri.com uses for one imaged dictionary. */
export function nayiriSearchUrl(dictionaryId: number, query: string): string {
  return `http://www.nayiri.com/imagedDictionaryBrowser.jsp?dictionaryId=${dictionaryId}&query=${encodeURIComponent(query)}`;
}

export function isNayiriSearchUrl(url: string): boolean {
  return SEARCH.test(url);
}

let dialog: Office.Dialog | null = null;

/** Opens Nayiri.com's own search page for this dictionary and word. */
export function openNayiriSearch(url: string): void {
  if (!isNayiriSearchUrl(url)) {
    return;
  }
  const bridge = `${location.origin}${location.pathname.replace(/taskpane\.html$/, "nayiri.html")}?to=${encodeURIComponent(url)}`;
  const fallback = () => openInBrowser(url);
  try {
    if (Office.context.requirements.isSetSupported("DialogApi", "1.1")) {
      if (dialog) {
        dialog.close();
        dialog = null;
      }
      Office.context.ui.displayDialogAsync(bridge, { height: 80, width: 60, displayInIframe: false }, (result) => {
        if (result.status !== Office.AsyncResultStatus.Succeeded) {
          fallback();
          return;
        }
        dialog = result.value;
        dialog.addEventHandler(Office.EventType.DialogEventReceived, () => {
          dialog = null;
        });
      });
      return;
    }
  } catch {
    // Word 2016 and a plain browser do not always offer the dialog.
  }
  fallback();
}

function openInBrowser(url: string): void {
  try {
    if (Office.context.requirements.isSetSupported("OpenBrowserWindowApi", "1.1")) {
      Office.context.ui.openBrowserWindow(url);
      return;
    }
  } catch {
    // Fall through to a normal browser tab.
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
