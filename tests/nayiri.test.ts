import { describe, expect, it } from "vitest";
import { isNayiriSearchUrl, nayiriByValue, nayiriSearchUrl, NAYIRI_DICTIONARIES } from "../src/taskpane/nayiri";

describe("Nayiri search", () => {
  it("lists the main dictionaries with Aghayan first", () => {
    expect(NAYIRI_DICTIONARIES.map((item) => item.value)).toEqual([
      "nayiri-24",
      "nayiri-6",
      "nayiri-29",
      "nayiri-8",
      "nayiri-25",
      "nayiri-47",
    ]);
    expect(nayiriByValue("nayiri-24")).toMatchObject({ id: 24, spelling: "reformed" });
    expect(nayiriByValue("hyspell")).toBeUndefined();
  });

  it("builds the same headword search Nayiri.com uses", () => {
    const url = nayiriSearchUrl(24, "լույս");
    expect(url).toBe(`http://www.nayiri.com/imagedDictionaryBrowser.jsp?dictionaryId=24&query=${encodeURIComponent("լույս")}`);
    expect(isNayiriSearchUrl(url)).toBe(true);
    expect(isNayiriSearchUrl("https://example.com/")).toBe(false);
  });
});
