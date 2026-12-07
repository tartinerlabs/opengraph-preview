import { describe, expect, it } from "vitest";
import {
  evaluateChecks,
  fallbackNote,
  fixSnippet,
  isHttpOnPublicHost,
  isRelativeImageUrl,
  issuesLabel,
  splitCheckMessage,
} from "./evaluate-checks.ts";
import type { OpenGraphTags } from "./extract-open-graph.ts";

const completeTags: OpenGraphTags = {
  canonicalUrl: "https://example.com/coffee",
  crawlerInvisibleTags: [],
  description: "A page about coffee.",
  faviconUrl: "https://example.com/favicon.ico",
  image: "https://example.com/og.png",
  imageContentType: null,
  imageFileSizeBytes: null,
  ogDescription: "A page about coffee.",
  ogImage: "https://example.com/og.png",
  ogImageAlt: "A cup of coffee",
  ogImageCount: 1,
  ogImageHeight: "630",
  ogImageRaw: "https://example.com/og.png",
  ogImageWidth: "1200",
  ogSiteName: "Example",
  ogTitle: "Coffee",
  ogUrl: "https://example.com/coffee",
  ogVideo: "",
  ogVideoHeight: "",
  ogVideoType: "",
  ogVideoWidth: "",
  siteName: "Example",
  themeColor: "#111111",
  title: "Coffee",
  twitterCard: "summary_large_image",
  twitterDescription: "A page about coffee.",
  twitterImage: "https://example.com/og.png",
  twitterImageAlt: "",
  twitterImageRaw: "https://example.com/og.png",
  twitterPlayer: "",
  twitterPlayerHeight: "",
  twitterPlayerWidth: "",
  twitterTitle: "Coffee",
  url: "https://example.com/coffee",
};

describe("isRelativeImageUrl", () => {
  it("should treat path and root-relative URLs as relative", () => {
    expect(isRelativeImageUrl("/opengraph-image")).toBe(true);
    expect(isRelativeImageUrl("opengraph-image.png")).toBe(true);
    expect(isRelativeImageUrl("../img.png")).toBe(true);
  });

  it("should not treat absolute or protocol-relative URLs as relative", () => {
    expect(isRelativeImageUrl("https://example.com/og.png")).toBe(false);
    expect(isRelativeImageUrl("http://example.com/og.png")).toBe(false);
    expect(isRelativeImageUrl("//cdn.example.com/og.png")).toBe(false);
    expect(isRelativeImageUrl("")).toBe(false);
  });
});

describe("isHttpOnPublicHost", () => {
  it("should flag http images on a public host", () => {
    expect(isHttpOnPublicHost("http://example.com/og.png")).toBe(true);
  });

  it("should allow http on localhost and ignore https", () => {
    expect(isHttpOnPublicHost("http://localhost:3000/og.png")).toBe(false);
    expect(isHttpOnPublicHost("http://127.0.0.1/og.png")).toBe(false);
    expect(isHttpOnPublicHost("https://example.com/og.png")).toBe(false);
    expect(isHttpOnPublicHost("/opengraph-image")).toBe(false);
  });
});

describe("evaluateChecks", () => {
  it("should return no checks when tags and image look complete", () => {
    expect(
      evaluateChecks(completeTags, {
        naturalHeight: 630,
        naturalWidth: 1200,
      }),
    ).toEqual([]);
  });

  it("should name a missing og:title and state the Twitter fallback", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogTitle: "",
        title: "twitter title",
        twitterTitle: "twitter title",
      }).map((check) => check.message),
    ).toContain("og:title is missing. Previews use twitter:title.");
  });

  it("should name a missing og:title and state the document title fallback", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogTitle: "",
        title: "Document title",
        twitterTitle: "",
      }).map((check) => check.message),
    ).toContain("og:title is missing. Previews use the document title.");
  });

  it("should name a missing og:description and state the Twitter fallback", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        description: "twitter description",
        ogDescription: "",
        twitterDescription: "twitter description",
      }).map((check) => check.message),
    ).toContain("og:description is missing. Previews use twitter:description.");
  });

  it("should name a missing og:image and state that Discord ignores twitter:image", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogImage: "",
        ogImageRaw: "",
        twitterImageRaw: "https://example.com/twitter.png",
      }).map((check) => check.message),
    ).toContain(
      "og:image is missing. Previews use twitter:image. Discord ignores twitter:image.",
    );
  });

  it("should name a missing og:image when no Twitter fallback exists", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        image: "",
        ogImage: "",
        ogImageRaw: "",
        twitterImage: "",
        twitterImageRaw: "",
      }).map((check) => check.message),
    ).toContain("og:image is missing. Previews draw no image.");
  });

  it("should warn when twitter:card is missing", () => {
    expect(
      evaluateChecks({ ...completeTags, twitterCard: "" }).map(
        (check) => check.message,
      ),
    ).toContain("twitter:card is missing. X will draw a small summary card.");
  });

  it("should warn when twitter:card is summary", () => {
    expect(
      evaluateChecks({ ...completeTags, twitterCard: "summary" }).map(
        (check) => check.message,
      ),
    ).toContain("twitter:card is summary. X will not draw the large card.");
  });

  it("should not warn about a complete player card", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        twitterCard: "player",
        twitterPlayer: "https://example.com/embed/1",
        twitterPlayerHeight: "270",
        twitterPlayerWidth: "480",
      }),
    ).toEqual([]);
  });

  it("should name a player card with no twitter:player", () => {
    expect(
      evaluateChecks({ ...completeTags, twitterCard: "player" }).map(
        (check) => check.message,
      ),
    ).toContain(
      "twitter:card is player but twitter:player is missing. X will not draw the player card.",
    );
  });

  it("should name a player card with no player size", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        twitterCard: "player",
        twitterPlayer: "https://example.com/embed/1",
        twitterPlayerWidth: "480",
      }).map((check) => check.id),
    ).toEqual(["twitter-player-size"]);
  });

  it("should name a twitter:player URL that is not https", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        twitterPlayer: "http://example.com/embed/1",
      }).map((check) => check.message),
    ).toContain(
      "twitter:player is not an https URL (http://example.com/embed/1). X requires https for the player.",
    );
  });

  it("should name an og:video URL crawlers cannot resolve", () => {
    expect(
      evaluateChecks({ ...completeTags, ogVideo: "/video.mp4" }).map(
        (check) => check.message,
      ),
    ).toContain(
      "og:video is not an absolute http(s) URL (/video.mp4). Crawlers will not resolve it.",
    );
    expect(
      evaluateChecks({
        ...completeTags,
        ogVideo: "https://example.com/video.mp4",
      }),
    ).toEqual([]);
  });

  it("should name a relative og:image URL", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogImageRaw: "/opengraph-image?abc",
      }).map((check) => check.message),
    ).toContain(
      "og:image is a relative URL (/opengraph-image?abc). Crawlers will not resolve it.",
    );
  });

  it("should name a data: og:image by scheme, not as a relative URL", () => {
    const messages = evaluateChecks({
      ...completeTags,
      ogImageRaw: "data:image/png;base64,iVBORw0KGgo=",
    }).map((check) => check.message);
    expect(messages).toContain(
      "og:image is a data: URL. Crawlers only fetch http(s) images.",
    );
    expect(messages.some((message) => message.includes("relative"))).toBe(
      false,
    );
  });

  it("should name an http og:image on a public host", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogImageRaw: "http://example.com/og.png",
      }).map((check) => check.message),
    ).toContain(
      "og:image uses http://example.com/og.png. WhatsApp and Discord require https.",
    );
  });

  it("should name a protocol-relative image that resolves to http", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogImage: "http://cdn.example.com/og.png",
        ogImageRaw: "//cdn.example.com/og.png",
      }).map((check) => check.message),
    ).toContain(
      "og:image uses http://cdn.example.com/og.png. WhatsApp and Discord require https.",
    );
  });

  it("should name a broken og:image URL", () => {
    expect(
      evaluateChecks(completeTags, {
        brokenImageUrls: new Set([completeTags.ogImage]),
        naturalHeight: null,
        naturalWidth: null,
      }).map((check) => check.message),
    ).toContain("The og:image URL did not return an image.");
  });

  it("should name a broken twitter:image without blaming og:image", () => {
    const messages = evaluateChecks(
      {
        ...completeTags,
        twitterImage: "https://example.com/twitter.png",
        twitterImageRaw: "https://example.com/twitter.png",
      },
      {
        brokenImageUrls: new Set(["https://example.com/twitter.png"]),
        naturalHeight: 630,
        naturalWidth: 1200,
      },
    ).map((check) => check.message);
    expect(messages).toContain(
      "The twitter:image URL did not return an image.",
    );
    expect(messages).not.toContain("The og:image URL did not return an image.");
  });

  it("should not flag http images on localhost", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogImageRaw: "http://localhost:3000/og.png",
      }).map((check) => check.id),
    ).not.toContain("http-image");
  });

  it("should name live tags that are missing from the HTML source", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        crawlerInvisibleTags: ["og:title", "og:image"],
      }).map((check) => check.message),
    ).toContain(
      "og:title and og:image are present in the live DOM but missing from the HTML source. Crawlers will not see these tags.",
    );
  });

  it("should use singular copy for one crawler-invisible tag", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        crawlerInvisibleTags: ["og:title"],
      }).map((check) => check.message),
    ).toContain(
      "og:title is present in the live DOM but missing from the HTML source. Crawlers will not see this tag.",
    );
  });

  it("should flag an image under 200px", () => {
    expect(
      evaluateChecks(completeTags, {
        naturalHeight: 80,
        naturalWidth: 120,
      }).map((check) => check.message),
    ).toContain("og:image is 120×80, under 200px. Platforms may ignore it.");
  });

  it("should flag an image far from 1.91:1", () => {
    expect(
      evaluateChecks(completeTags, {
        naturalHeight: 800,
        naturalWidth: 800,
      }).map((check) => check.message),
    ).toContain(
      "og:image is 1:1. Platforms crop toward 1.91:1. Old Reddit square-crops.",
    );
  });

  it("should not flag a 16:9 image as far from 1.91:1", () => {
    expect(
      evaluateChecks(completeTags, {
        naturalHeight: 720,
        naturalWidth: 1280,
      }).map((check) => check.id),
    ).not.toContain("image-aspect");
  });

  it("should fall back to declared og:image width and height when natural size is unknown", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogImageHeight: "100",
        ogImageWidth: "100",
      }).map((check) => check.message),
    ).toContain("og:image is 100×100, under 200px. Platforms may ignore it.");
  });

  it("should flag Facebook file size over 8 MB", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        imageFileSizeBytes: 9 * 1024 * 1024,
      }).map((check) => check.message),
    ).toContain("og:image is 9.0 MB. Facebook rejects images over 8 MB.");
  });

  it("should flag WhatsApp file size over 600 KB when under 8 MB", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        imageFileSizeBytes: 800 * 1024,
      }).map((check) => check.message),
    ).toContain("og:image is 800 KB. WhatsApp expects images under 600 KB.");
  });

  it("should skip image dimension checks when no image tag exists", () => {
    expect(
      evaluateChecks(
        {
          ...completeTags,
          image: "",
          ogImage: "",
          ogImageRaw: "",
          twitterImage: "",
          twitterImageRaw: "",
        },
        { naturalHeight: 80, naturalWidth: 80 },
      ).map((check) => check.id),
    ).not.toContain("image-too-small");
  });

  it("should flag an SVG og:image by path extension", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogImage: "https://example.com/og.svg?v=2",
        ogImageRaw: "https://example.com/og.svg?v=2",
      }).map((check) => check.message),
    ).toContain(
      "og:image is an SVG (https://example.com/og.svg?v=2). Social platforms do not render SVG og:image.",
    );
  });

  it("should flag an SVG og:image by content-type", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        imageContentType: "image/svg+xml; charset=utf-8",
      }).map((check) => check.id),
    ).toContain("image-format");
  });

  it("should not flag PNG images as an unsupported format", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        imageContentType: "image/png",
      }).map((check) => check.id),
    ).not.toContain("image-format");
  });

  it("should name the first og:image when several are declared", () => {
    expect(
      evaluateChecks({ ...completeTags, ogImageCount: 3 }).map(
        (check) => check.message,
      ),
    ).toContain(
      "og:image is declared 3 times. Platforms use the first og:image (https://example.com/og.png).",
    );
  });

  it("should flag a relative og:url", () => {
    expect(
      evaluateChecks({ ...completeTags, ogUrl: "/coffee" }).map(
        (check) => check.message,
      ),
    ).toContain(
      "og:url is not an absolute http(s) URL (/coffee). Crawlers will not resolve it.",
    );
  });

  it("should flag og:url that differs from the canonical link", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        canonicalUrl: "https://example.com/tea",
      }).map((check) => check.message),
    ).toContain(
      'og:url is https://example.com/coffee but link rel="canonical" is https://example.com/tea. Shares may be counted against different URLs.',
    );
  });

  it("should ignore trailing-slash and hash differences between og:url and canonical", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        canonicalUrl: "https://example.com/coffee/#top",
      }).map((check) => check.id),
    ).not.toContain("og-url-canonical");
  });

  it("should skip the canonical comparison when canonical is missing", () => {
    expect(
      evaluateChecks({ ...completeTags, canonicalUrl: "" }).map(
        (check) => check.id,
      ),
    ).not.toContain("og-url-canonical");
  });

  it("should flag an image without og:image:alt or twitter:image:alt", () => {
    expect(
      evaluateChecks({ ...completeTags, ogImageAlt: "" }).map(
        (check) => check.message,
      ),
    ).toContain(
      "og:image:alt and twitter:image:alt are missing. The preview image has no alt text.",
    );
  });

  it("should accept twitter:image:alt in place of og:image:alt", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogImageAlt: "",
        twitterImageAlt: "A cup of coffee",
      }).map((check) => check.id),
    ).not.toContain("missing-image-alt");
  });

  it("should name declared and actual size when dimensions differ", () => {
    expect(
      evaluateChecks(completeTags, {
        naturalHeight: 600,
        naturalWidth: 1000,
      }).map((check) => check.message),
    ).toContain(
      "og:image:width and og:image:height declare 1200×630, but og:image is 1000×600.",
    );
  });

  it("should skip the dimension mismatch when the image size is unknown", () => {
    expect(
      evaluateChecks(completeTags, {
        naturalHeight: null,
        naturalWidth: null,
      }).map((check) => check.id),
    ).not.toContain("image-dimension-mismatch");
  });

  it("should note og:image dimensions that are not both declared", () => {
    const message =
      "og:image:width and og:image:height are not both set. Facebook may draw no image the first time the link is shared.";
    expect(
      evaluateChecks({
        ...completeTags,
        ogImageHeight: "",
        ogImageWidth: "",
      }),
    ).toEqual([{ id: "missing-image-dimensions", message, severity: "note" }]);
    expect(
      evaluateChecks({ ...completeTags, ogImageHeight: "" }).map(
        (check) => check.id,
      ),
    ).toContain("missing-image-dimensions");
  });

  it("should skip the missing dimensions note when og:image is not set", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogImage: "",
        ogImageHeight: "",
        ogImageRaw: "",
        ogImageWidth: "",
      }).map((check) => check.id),
    ).not.toContain("missing-image-dimensions");
  });

  it("should flag twitter:title over X's 70 character limit", () => {
    expect(
      evaluateChecks({ ...completeTags, twitterTitle: "a".repeat(71) }).map(
        (check) => check.message,
      ),
    ).toContain(
      "twitter:title is 71 characters. X card markup allows at most 70.",
    );
  });

  it("should not flag a title of exactly 70 characters", () => {
    expect(
      evaluateChecks({ ...completeTags, twitterTitle: "a".repeat(70) }).map(
        (check) => check.id,
      ),
    ).not.toContain("title-length");
  });

  it("should name og:title when X falls back to it", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogTitle: "a".repeat(80),
        title: "a".repeat(80),
        twitterTitle: "",
      }).map((check) => check.message),
    ).toContain("og:title is 80 characters. X card markup allows at most 70.");
  });

  it("should name the document title when no title tags exist", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        ogTitle: "",
        title: "a".repeat(75),
        twitterTitle: "",
      }).map((check) => check.message),
    ).toContain(
      "The document title is 75 characters. X card markup allows at most 70.",
    );
  });

  it("should flag twitter:description over X's 200 character limit", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        twitterDescription: "a".repeat(201),
        twitterCard: "summary",
      }).map((check) => check.message),
    ).toContain(
      "twitter:description is 201 characters. X card markup allows at most 200.",
    );
  });

  it("should name og:description when X falls back to it", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        description: "a".repeat(250),
        ogDescription: "a".repeat(250),
        twitterCard: "summary",
        twitterDescription: "",
      }).map((check) => check.message),
    ).toContain(
      "og:description is 250 characters. X card markup allows at most 200.",
    );
  });

  it("should name the meta description when no description tags exist", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        description: "a".repeat(210),
        twitterCard: "summary",
        ogDescription: "",
        twitterDescription: "",
      }).map((check) => check.message),
    ).toContain(
      "The meta description is 210 characters. X card markup allows at most 200.",
    );
  });

  it("should not flag description length on a summary_large_image card", () => {
    expect(
      evaluateChecks({
        ...completeTags,
        twitterDescription: "a".repeat(201),
      }).map((check) => check.id),
    ).not.toContain("description-length");
  });
});

describe("splitCheckMessage", () => {
  it("should split at the first sentence and keep the period on the lead", () => {
    expect(
      splitCheckMessage("og:title is missing. Previews use twitter:title."),
    ).toEqual({
      detail: "Previews use twitter:title.",
      lead: "og:title is missing.",
    });
  });

  it("should return an empty detail for a single sentence", () => {
    expect(
      splitCheckMessage("The og:image URL did not return an image."),
    ).toEqual({
      detail: "",
      lead: "The og:image URL did not return an image.",
    });
  });

  it("should keep a parenthesised URL in the lead", () => {
    expect(
      splitCheckMessage(
        "og:image is a relative URL (/images/og.png). Crawlers will not resolve it.",
      ),
    ).toEqual({
      detail: "Crawlers will not resolve it.",
      lead: "og:image is a relative URL (/images/og.png).",
    });
  });

  it("should not split inside a decimal aspect ratio", () => {
    expect(
      splitCheckMessage(
        "og:image is 1.33:1. Platforms crop toward 1.91:1. Old Reddit square-crops.",
      ),
    ).toEqual({
      detail: "Platforms crop toward 1.91:1. Old Reddit square-crops.",
      lead: "og:image is 1.33:1.",
    });
  });
});

describe("fallbackNote", () => {
  const empty: OpenGraphTags = {
    ...completeTags,
    description: "",
    ogDescription: "",
    ogImageRaw: "",
    ogTitle: "",
    title: "",
    twitterDescription: "",
    twitterImageRaw: "",
    twitterTitle: "",
  };

  it("should name twitter:title, then the document title, for og:title", () => {
    expect(fallbackNote("og:title", { ...empty, twitterTitle: "T" })).toBe(
      "Previews use twitter:title.",
    );
    expect(fallbackNote("og:title", { ...empty, title: "Doc" })).toBe(
      "Previews use the document title.",
    );
    expect(fallbackNote("og:title", empty)).toBeNull();
  });

  it("should name twitter:description, then the meta description, for og:description", () => {
    expect(
      fallbackNote("og:description", { ...empty, twitterDescription: "D" }),
    ).toBe("Previews use twitter:description.");
    expect(fallbackNote("og:description", { ...empty, description: "D" })).toBe(
      "Previews use the meta description.",
    );
    expect(fallbackNote("og:description", empty)).toBeNull();
  });

  it("should note Discord ignoring twitter:image for og:image", () => {
    expect(
      fallbackNote("og:image", {
        ...empty,
        twitterImageRaw: "https://a/i.png",
      }),
    ).toBe("Previews use twitter:image. Discord ignores twitter:image.");
    expect(fallbackNote("og:image", empty)).toBeNull();
  });

  it("should describe the X fallbacks", () => {
    expect(fallbackNote("twitter:card", empty)).toBe(
      "X draws a small summary card.",
    );
    expect(fallbackNote("twitter:title", { ...empty, ogTitle: "T" })).toBe(
      "X uses og:title.",
    );
    expect(fallbackNote("twitter:title", { ...empty, title: "Doc" })).toBe(
      "X uses the document title.",
    );
    expect(
      fallbackNote("twitter:description", { ...empty, ogDescription: "D" }),
    ).toBe("X uses og:description.");
    expect(
      fallbackNote("twitter:description", { ...empty, description: "D" }),
    ).toBe("X uses the meta description.");
    expect(
      fallbackNote("twitter:image", {
        ...empty,
        ogImageRaw: "https://a/i.png",
      }),
    ).toBe("X uses og:image.");
    expect(fallbackNote("twitter:image", empty)).toBeNull();
  });

  it("should give Discord's default bar colour for theme-color", () => {
    expect(fallbackNote("theme-color", empty)).toBe("Discord uses #202225.");
  });

  it("should return null for tags without a known fallback", () => {
    expect(fallbackNote("og:url", empty)).toBeNull();
    expect(fallbackNote("og:site_name", empty)).toBeNull();
    expect(fallbackNote("og:image:width", empty)).toBeNull();
  });
});

describe("check severity", () => {
  it("should list errors before notes", () => {
    const checks = evaluateChecks(
      { ...completeTags, ogImageAlt: "", twitterCard: "" },
      {
        brokenImageUrls: new Set([completeTags.ogImage]),
        naturalHeight: null,
        naturalWidth: null,
      },
    );
    expect(checks.map((check) => [check.id, check.severity])).toEqual([
      ["image-broken", "error"],
      ["twitter-card", "note"],
      ["missing-image-alt", "note"],
    ]);
  });

  it("should treat a missing og:image as a note only when twitter:image covers it", () => {
    const severityOf = (twitterImageRaw: string) =>
      evaluateChecks({ ...completeTags, ogImageRaw: "", twitterImageRaw }).find(
        (check) => check.id === "missing-og-image",
      )?.severity;
    expect(severityOf("https://example.com/og.png")).toBe("note");
    expect(severityOf("")).toBe("error");
  });
});

describe("issuesLabel", () => {
  it("should count errors and notes separately", () => {
    const error = {
      id: "image-broken",
      message: "",
      severity: "error",
    } as const;
    const note = { id: "twitter-card", message: "", severity: "note" } as const;
    expect(issuesLabel([])).toBe("No issues");
    expect(issuesLabel([error])).toBe("1 error");
    expect(issuesLabel([note, note])).toBe("2 notes");
    expect(issuesLabel([error, note, note])).toBe("1 error, 2 notes");
  });
});

describe("fixSnippet", () => {
  const snippetFor = (
    tags: OpenGraphTags,
    imageMeta = { naturalHeight: null, naturalWidth: null } as {
      naturalHeight: number | null;
      naturalWidth: number | null;
    },
  ) => fixSnippet(tags, evaluateChecks(tags, imageMeta), imageMeta);

  it("should be empty when no check has a mechanical fix", () => {
    expect(snippetFor(completeTags)).toBe("");
    expect(snippetFor({ ...completeTags, ogImageAlt: "" })).toBe("");
  });

  it("should declare the measured size when dimensions are missing", () => {
    const tags = { ...completeTags, ogImageHeight: "", ogImageWidth: "" };
    expect(snippetFor(tags, { naturalHeight: 630, naturalWidth: 1200 })).toBe(
      [
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
      ].join("\n"),
    );
    expect(snippetFor(tags)).toBe("");
  });

  it("should fill missing og tags from the fallbacks previews use", () => {
    expect(
      snippetFor({
        ...completeTags,
        ogDescription: "",
        ogImage: "",
        ogImageRaw: "",
        ogTitle: "",
        twitterDescription: "",
        twitterTitle: "",
      }),
    ).toBe(
      [
        '<meta property="og:title" content="Coffee">',
        '<meta property="og:description" content="A page about coffee.">',
        '<meta property="og:image" content="https://example.com/og.png">',
      ].join("\n"),
    );
  });

  it("should leave out a missing tag when the page has no value for it", () => {
    expect(
      snippetFor({ ...completeTags, ogTitle: "", title: "", twitterTitle: "" }),
    ).toBe("");
  });

  it("should escape attribute values", () => {
    expect(
      snippetFor({
        ...completeTags,
        ogTitle: "",
        twitterTitle: 'Tea & "Coffee" <now>',
      }),
    ).toBe(
      '<meta property="og:title" content="Tea &amp; &quot;Coffee&quot; &lt;now&gt;">',
    );
  });

  it("should resolve a relative og:image and og:url", () => {
    expect(
      snippetFor({
        ...completeTags,
        ogImage: "https://example.com/opengraph-image",
        ogImageRaw: "/opengraph-image",
        ogUrl: "/coffee",
      }),
    ).toBe(
      [
        '<meta property="og:image" content="https://example.com/opengraph-image">',
        '<meta property="og:url" content="https://example.com/coffee">',
      ].join("\n"),
    );
  });

  it("should not offer a fix for a data: og:image", () => {
    const raw = "data:image/png;base64,iVBORw0KGgo=";
    expect(snippetFor({ ...completeTags, ogImage: raw, ogImageRaw: raw })).toBe(
      "",
    );
  });

  it("should declare the measured image size on a dimension mismatch", () => {
    expect(
      snippetFor(completeTags, { naturalHeight: 418, naturalWidth: 800 }),
    ).toBe(
      [
        '<meta property="og:image:width" content="800">',
        '<meta property="og:image:height" content="418">',
      ].join("\n"),
    );
  });

  it("should add twitter:card only when it is missing", () => {
    expect(snippetFor({ ...completeTags, twitterCard: "" })).toBe(
      '<meta name="twitter:card" content="summary_large_image">',
    );
    expect(snippetFor({ ...completeTags, twitterCard: "summary" })).toBe("");
  });
});
