import {
  Button,
  Card,
  Chip,
  ColorSwatch,
  Link,
  parseColor,
  Separator,
  Table,
  Tabs,
  Tooltip,
} from "@heroui/react";
import { ItemCard, ItemCardGroup } from "@heroui-pro/react";
import { Icon } from "@iconify/react";
import {
  Fragment,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  checksForPlatform,
  type PlatformId,
  platformImage,
} from "./check-platforms.ts";
import {
  type Check,
  evaluateChecks,
  fallbackNote,
  fixSnippet,
  issuesLabel,
  splitCheckMessage,
} from "./evaluate-checks.ts";
import type { OpenGraphTags } from "./extract-open-graph.ts";
import {
  DiscordPreview,
  FacebookPreview,
  LinkedInPreview,
  OgImagePreview,
  RedditPreview,
  SlackPreview,
  TelegramPreview,
  WhatsAppPreview,
  XPreview,
} from "./platform-previews.tsx";
import { PopupHeader } from "./popup-header.tsx";
import { freshImageSrc } from "./preview-image.tsx";
import type { TabIdentity } from "./use-open-graph-preview.ts";

type PreviewProps = Parameters<typeof OgImagePreview>[0];

const PLATFORM_TABS: Array<{
  // Platforms that cache the first scrape, and how to refresh it.
  cacheNote?: string;
  icon: string;
  id: PlatformId;
  label: string;
  Preview: (props: PreviewProps) => ReactNode;
  readsCardType: boolean;
  // Approximate width the platform draws this card at. The stage beside the
  // rail is wider than most feeds, so it caps each card rather than stretch it.
  widthClassName: string;
}> = [
  {
    icon: "gravity-ui:picture",
    id: "image",
    label: "Image",
    Preview: OgImagePreview,
    readsCardType: false,
    widthClassName: "max-w-[600px]",
  },
  {
    icon: "simple-icons:x",
    id: "x",
    label: "X",
    Preview: XPreview,
    readsCardType: true,
    widthClassName: "max-w-[516px]",
  },
  {
    cacheNote:
      "Facebook caches the first scrape. Re-scrape the URL in Sharing Debugger.",
    icon: "simple-icons:facebook",
    id: "facebook",
    label: "Facebook",
    Preview: FacebookPreview,
    readsCardType: false,
    widthClassName: "max-w-[500px]",
  },
  {
    cacheNote:
      "LinkedIn caches the first scrape. Re-scrape the URL in Post Inspector.",
    icon: "simple-icons:linkedin",
    id: "linkedin",
    label: "LinkedIn",
    Preview: LinkedInPreview,
    readsCardType: false,
    widthClassName: "max-w-[552px]",
  },
  {
    icon: "simple-icons:slack",
    id: "slack",
    label: "Slack",
    Preview: SlackPreview,
    readsCardType: true,
    widthClassName: "",
  },
  {
    icon: "simple-icons:discord",
    id: "discord",
    label: "Discord",
    Preview: DiscordPreview,
    readsCardType: true,
    widthClassName: "max-w-[432px]",
  },
  {
    cacheNote: "WhatsApp caches the first scrape. This popup cannot clear it.",
    icon: "simple-icons:whatsapp",
    id: "whatsapp",
    label: "WhatsApp",
    Preview: WhatsAppPreview,
    readsCardType: false,
    widthClassName: "max-w-[396px]",
  },
  {
    cacheNote:
      "Telegram caches the first scrape. Send the URL to @WebpageBot to refresh it.",
    icon: "simple-icons:telegram",
    id: "telegram",
    label: "Telegram",
    Preview: TelegramPreview,
    readsCardType: false,
    widthClassName: "max-w-[420px]",
  },
  {
    cacheNote: "Reddit caches the first scrape. This popup cannot clear it.",
    icon: "simple-icons:reddit",
    id: "reddit",
    label: "Reddit",
    Preview: RedditPreview,
    readsCardType: false,
    widthClassName: "max-w-[640px]",
  },
];

type RawTagGroup = "Open Graph" | "X" | "Other";

const RAW_TAG_ROWS: Array<{
  group: RawTagGroup;
  label: string;
  mono: boolean;
  value: (tags: OpenGraphTags) => string;
}> = [
  {
    group: "Open Graph",
    label: "og:title",
    mono: false,
    value: (tags) => tags.ogTitle,
  },
  {
    group: "Open Graph",
    label: "og:description",
    mono: false,
    value: (tags) => tags.ogDescription,
  },
  {
    group: "Open Graph",
    label: "og:image",
    mono: true,
    value: (tags) => tags.ogImageRaw,
  },
  {
    group: "Open Graph",
    label: "og:image:width",
    mono: true,
    value: (tags) => tags.ogImageWidth,
  },
  {
    group: "Open Graph",
    label: "og:image:height",
    mono: true,
    value: (tags) => tags.ogImageHeight,
  },
  {
    group: "Open Graph",
    label: "og:video",
    mono: true,
    value: (tags) => tags.ogVideo,
  },
  {
    group: "Open Graph",
    label: "og:video:type",
    mono: true,
    value: (tags) => tags.ogVideoType,
  },
  {
    group: "Open Graph",
    label: "og:video:width",
    mono: true,
    value: (tags) => tags.ogVideoWidth,
  },
  {
    group: "Open Graph",
    label: "og:video:height",
    mono: true,
    value: (tags) => tags.ogVideoHeight,
  },
  {
    group: "Open Graph",
    label: "og:url",
    mono: true,
    value: (tags) => tags.ogUrl,
  },
  {
    group: "Open Graph",
    label: "og:site_name",
    mono: false,
    value: (tags) => tags.ogSiteName,
  },
  {
    group: "X",
    label: "twitter:card",
    mono: true,
    value: (tags) => tags.twitterCard,
  },
  {
    group: "X",
    label: "twitter:title",
    mono: false,
    value: (tags) => tags.twitterTitle,
  },
  {
    group: "X",
    label: "twitter:description",
    mono: false,
    value: (tags) => tags.twitterDescription,
  },
  {
    group: "X",
    label: "twitter:image",
    mono: true,
    value: (tags) => tags.twitterImageRaw,
  },
  {
    group: "X",
    label: "twitter:player",
    mono: true,
    value: (tags) => tags.twitterPlayer,
  },
  {
    group: "X",
    label: "twitter:player:width",
    mono: true,
    value: (tags) => tags.twitterPlayerWidth,
  },
  {
    group: "X",
    label: "twitter:player:height",
    mono: true,
    value: (tags) => tags.twitterPlayerHeight,
  },
  {
    group: "Other",
    label: "theme-color",
    mono: true,
    value: (tags) => tags.themeColor,
  },
];

const RAW_TAG_GROUPS: Array<{
  icon: string;
  iconClassName: string;
  name: RawTagGroup;
}> = [
  { icon: "gravity-ui:globe", iconClassName: "size-3.5", name: "Open Graph" },
  { icon: "simple-icons:x", iconClassName: "size-3", name: "X" },
  { icon: "gravity-ui:code", iconClassName: "size-3.5", name: "Other" },
];

// Tag names inside check messages and notes render as inline code.
const TAG_TOKEN = /((?:og|twitter):[a-z_:]*[a-z_]|theme-color)/g;

function withTagTokens(text: string): ReactNode {
  return text.split(TAG_TOKEN).map((part, index) =>
    index % 2 === 1 ? (
      <code
        className="rounded-md bg-default px-1 py-px font-mono text-chrome text-foreground"
        // biome-ignore lint/suspicious/noArrayIndexKey: parts are positional and static
        key={index}
      >
        {part}
      </code>
    ) : (
      part
    ),
  );
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Video and player tags only apply to pages that embed media, so their rows
// stay out of the table until one of them is set.
function isMediaTag(label: string): boolean {
  return label.startsWith("og:video") || label.startsWith("twitter:player");
}

const SEVERITY_ICON = {
  error: "gravity-ui:circle-xmark",
  note: "gravity-ui:circle-info",
} as const;

export function PreviewTabs({
  defaultSelectedKey = "image",
  tab,
  tags,
}: {
  defaultSelectedKey?: PlatformId;
  tab: TabIdentity;
  tags: OpenGraphTags;
}) {
  const [brokenImageUrls, setBrokenImageUrls] = useState<Set<string>>(
    () => new Set(),
  );
  const [selectedKey, setSelectedKey] = useState<string>(defaultSelectedKey);
  const checksRef = useRef<HTMLElement>(null);
  const [naturalWidth, setNaturalWidth] = useState<number | null>(null);
  const [naturalHeight, setNaturalHeight] = useState<number | null>(null);

  useEffect(() => {
    if (!tags.image) {
      setNaturalWidth(null);
      setNaturalHeight(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) {
        setNaturalWidth(img.naturalWidth);
        setNaturalHeight(img.naturalHeight);
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setNaturalWidth(null);
        setNaturalHeight(null);
      }
    };
    img.src = freshImageSrc(tags.image);

    return () => {
      cancelled = true;
    };
  }, [tags.image]);

  const checks = evaluateChecks(tags, {
    brokenImageUrls,
    naturalHeight,
    naturalWidth,
  });
  const fix = fixSnippet(tags, checks, { naturalHeight, naturalWidth });
  const previewProps: PreviewProps = {
    ...tags,
    brokenImageUrls,
    naturalHeight,
    naturalWidth,
    onImageBroken: (src: string) => {
      if (!src) {
        return;
      }
      setBrokenImageUrls((current) => {
        if (current.has(src)) {
          return current;
        }
        const next = new Set(current);
        next.add(src);
        return next;
      });
    },
  };

  const focusChecks = () => {
    const section = checksRef.current;
    if (!section) {
      return;
    }
    section.focus({ preventScroll: true });
    section.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  };

  const dimensionsLabel = (src: string) => {
    if (!src) {
      return "No image";
    }
    if (brokenImageUrls.has(src)) {
      return "Did not load";
    }
    if (src === tags.image && naturalWidth && naturalHeight) {
      return `${naturalWidth} × ${naturalHeight}`;
    }
    return "";
  };

  return (
    <div className="relative isolate flex flex-col overflow-hidden bg-background text-foreground">
      <PopupHeader
        status={{ checks, kind: "issues", onPress: focusChecks }}
        tab={tab}
      />
      <main className="flex flex-col">
        <Tabs
          className="mx-3 mt-1 w-auto gap-3"
          orientation="vertical"
          selectedKey={selectedKey}
          variant="primary"
          onSelectionChange={(key) => {
            setSelectedKey(String(key));
          }}
        >
          <Tabs.ListContainer className="w-44 shrink-0 self-start rounded-2xl bg-[color-mix(in_oklab,var(--surface)_55%,transparent)] shadow-[inset_0_0_0_1px_var(--border)]">
            <Tabs.List
              aria-label="Platform previews"
              className="w-full gap-0.5 bg-transparent p-1"
            >
              {PLATFORM_TABS.map(({ icon, id, label }) => {
                const related = checksForPlatform(checks, id, tags);
                const hasError = related.some(
                  (check) => check.severity === "error",
                );
                return (
                  <Tabs.Tab
                    aria-label={
                      related.length
                        ? `${label}, ${issuesLabel(related)}`
                        : undefined
                    }
                    className="h-8 justify-start gap-2 rounded-xl px-2 text-start text-chrome data-[selected=true]:font-semibold data-[selected=true]:text-foreground"
                    id={id}
                    key={id}
                  >
                    <Icon
                      aria-hidden
                      className="size-3.5 shrink-0"
                      icon={icon}
                    />
                    {label}
                    {/* An error gets its own icon and colour; notes get a
                      quiet dot, so the rail only shouts when a card breaks. */}
                    {hasError ? (
                      <Icon
                        aria-hidden
                        className="ms-auto size-3.5 shrink-0 text-danger"
                        icon={SEVERITY_ICON.error}
                      />
                    ) : related.length ? (
                      <span
                        aria-hidden
                        className="ms-auto me-1 size-1.5 shrink-0 rounded-full bg-muted"
                      />
                    ) : null}
                    <Tabs.Indicator className="rounded-xl bg-segment shadow-[var(--shadow-pill)]" />
                  </Tabs.Tab>
                );
              })}
            </Tabs.List>
          </Tabs.ListContainer>
          {PLATFORM_TABS.map(
            ({
              cacheNote,
              id,
              label,
              Preview,
              readsCardType,
              widthClassName,
            }) => {
              const related = checksForPlatform(checks, id, tags);
              const dimensions = dimensionsLabel(platformImage(id, tags));
              return (
                <Tabs.Panel
                  className="min-w-0 flex-1 rounded-3xl p-0 outline-none data-[focus-visible=true]:status-focused"
                  id={id}
                  key={id}
                >
                  <div className="stage rounded-3xl p-2">
                    <div className="flex min-h-6 items-center gap-2 px-1 pb-2 text-chrome leading-4.5 text-muted">
                      <span className="font-semibold text-foreground">
                        {label}
                      </span>
                      {readsCardType ? (
                        <Chip
                          className="h-6 rounded-md bg-surface px-1.5 font-mono text-foreground shadow-[inset_0_0_0_1px_var(--border)]"
                          color="default"
                          size="sm"
                          variant="tertiary"
                        >
                          <Chip.Label>
                            {tags.twitterCard.trim() || "twitter:card not set"}
                          </Chip.Label>
                        </Chip>
                      ) : null}
                      {dimensions ? (
                        <span className="ms-auto font-mono tabular-nums">
                          {dimensions}
                        </span>
                      ) : null}
                    </div>
                    {/* Cards never invert with the popup. Discord's card is dark,
                    so its empty state takes dark tokens. The Image tab gets a
                    ring so its light empty state has an edge on the stage. */}
                    <div
                      className={`mx-auto w-full ${widthClassName} ${
                        id === "discord"
                          ? "dark"
                          : id === "image"
                            ? "light rounded-2xl shadow-[0_0_0_1px_var(--border)]"
                            : "light"
                      }`}
                      data-theme={id === "discord" ? "dark" : "light"}
                    >
                      <Preview {...previewProps} />
                    </div>
                    {related.length > 0 ? (
                      <RelatedIssue checks={related} onShowAll={focusChecks} />
                    ) : null}
                    {cacheNote ? (
                      <p className="flex items-start gap-2 px-1 pt-2 text-chrome leading-4.5 text-muted">
                        <Icon
                          aria-hidden
                          className="mt-0.5 size-3.5 shrink-0"
                          icon="gravity-ui:arrows-rotate-right"
                        />
                        {cacheNote}
                      </p>
                    ) : null}
                  </div>
                </Tabs.Panel>
              );
            },
          )}
        </Tabs>
        <ChecksSection
          checks={checks}
          checksRef={checksRef}
          fix={fix}
          url={tags.url}
        />
        <RawTagsSection tags={tags} />
        <div className="h-4" />
      </main>
    </div>
  );
}

function RelatedIssue({
  checks,
  onShowAll,
}: {
  checks: Check[];
  onShowAll: () => void;
}) {
  const [first] = checks;
  if (!first) {
    return null;
  }
  const more = checks.length - 1;

  return (
    <p className="flex items-start gap-2 px-1 pt-2 text-chrome leading-4.5 text-muted">
      <Icon
        aria-hidden
        className={`mt-0.5 size-3.5 shrink-0 ${first.severity === "error" ? "text-danger" : ""}`}
        icon={SEVERITY_ICON[first.severity]}
      />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {first.message}
        {more > 0 ? (
          <>
            {" "}
            <Link
              className="text-chrome font-medium text-foreground underline decoration-[var(--border)] underline-offset-2 hover:decoration-current"
              onPress={onShowAll}
            >
              {more} more in Checks
            </Link>
          </>
        ) : null}
      </span>
    </p>
  );
}

function ChecksSection({
  checks,
  checksRef,
  fix,
  url,
}: {
  checks: Check[];
  checksRef: RefObject<HTMLElement | null>;
  // Meta tags that resolve the fixable checks; empty when there are none.
  fix: string;
  url: string;
}) {
  return (
    <section
      aria-labelledby="checks-heading"
      className="mx-3 mt-4 scroll-mt-3 rounded-2xl outline-none focus-visible:status-focused"
      ref={checksRef}
      tabIndex={-1}
    >
      <ItemCardGroup layout="list" variant="default">
        <ItemCardGroup.Header className="flex items-center gap-2 px-3 pt-3 pb-1">
          <div className="flex min-w-0 flex-1 items-baseline gap-2">
            <ItemCardGroup.Title
              aria-level={2}
              className="text-title leading-5 tracking-[-0.012em]"
              id="checks-heading"
            >
              Checks
            </ItemCardGroup.Title>
            <ItemCardGroup.Description className="mt-0 tabular-nums">
              {issuesLabel(checks)}
            </ItemCardGroup.Description>
          </div>
          {fix ? (
            <CopyButton
              icon="gravity-ui:code"
              label="fix as meta tags"
              tooltip="Copy fix as meta tags"
              value={fix}
            />
          ) : null}
          {checks.length > 0 ? (
            <CopyButton
              label="issues"
              value={[url, ...checks.map((check) => check.message)].join("\n")}
            />
          ) : null}
        </ItemCardGroup.Header>
        {checks.length === 0 ? (
          <ItemCard className="items-center px-3 py-2" variant="transparent">
            <ItemCard.Icon className="size-7 rounded-lg bg-success-soft text-success-soft-foreground">
              <Icon aria-hidden icon="gravity-ui:circle-check" />
            </ItemCard.Icon>
            <ItemCard.Content>
              <ItemCard.Title>
                No issues in the tags this popup can see.
              </ItemCard.Title>
            </ItemCard.Content>
          </ItemCard>
        ) : (
          <ul className="flex flex-col">
            {checks.map((check, index) => {
              const { detail, lead } = splitCheckMessage(check.message);
              return (
                <li key={check.id}>
                  {index > 0 ? <Separator className="mx-3 w-auto" /> : null}
                  <ItemCard
                    className="items-start px-3 py-2"
                    variant="transparent"
                  >
                    <ItemCard.Icon
                      className={`size-7 rounded-lg ${
                        check.severity === "error"
                          ? "bg-danger-soft text-danger-soft-foreground"
                          : "bg-default text-muted"
                      }`}
                    >
                      <Icon aria-hidden icon={SEVERITY_ICON[check.severity]} />
                    </ItemCard.Icon>
                    <ItemCard.Content>
                      <ItemCard.Title>{withTagTokens(lead)}</ItemCard.Title>
                      {detail ? (
                        <ItemCard.Description>
                          {withTagTokens(detail)}
                        </ItemCard.Description>
                      ) : null}
                    </ItemCard.Content>
                  </ItemCard>
                </li>
              );
            })}
          </ul>
        )}
      </ItemCardGroup>
    </section>
  );
}

// A page-controlled value only reaches ColorSwatch when both the browser and
// React Aria parse it as a colour, so url(...) or other strings never load.
function parseSwatchColor(value: string) {
  if (!CSS.supports("color", value)) {
    return null;
  }
  try {
    return parseColor(value);
  } catch {
    return null;
  }
}

function RawTagValue({
  label,
  mono,
  tags,
  value,
}: {
  label: string;
  mono: boolean;
  tags: OpenGraphTags;
  value: string;
}) {
  if (!value) {
    const note = fallbackNote(label, tags);
    return (
      <div className="flex flex-col items-start gap-0.5">
        <span className="font-sans text-muted">Not set</span>
        {note ? (
          <span className="font-sans text-chrome leading-4.5 text-muted">
            {withTagTokens(note)}
          </span>
        ) : null}
      </div>
    );
  }

  const swatch = label === "theme-color" ? parseSwatchColor(value) : null;

  return (
    <span className={mono ? "font-mono tabular-nums" : undefined}>
      {swatch ? (
        <ColorSwatch
          aria-hidden
          className="me-1.5 inline-block align-[-2px]"
          color={swatch}
          shape="square"
          size="xs"
        />
      ) : null}
      {value}
    </span>
  );
}

function RawTagsSection({ tags }: { tags: OpenGraphTags }) {
  const setCount = RAW_TAG_ROWS.filter((row) => row.value(tags)).length;
  const mediaRows = RAW_TAG_ROWS.filter((row) => isMediaTag(row.label));
  const hideMedia = mediaRows.every((row) => !row.value(tags));

  return (
    <section aria-labelledby="raw-tags-heading" className="mx-3 mt-4">
      <Card className="gap-0 overflow-hidden p-0" variant="default">
        <Card.Header className="flex-row items-baseline gap-2 px-3 pt-3 pb-1">
          <Card.Title
            aria-level={2}
            className="text-title font-semibold leading-5 tracking-[-0.012em]"
            id="raw-tags-heading"
            role="heading"
          >
            Raw tags
          </Card.Title>
          <Card.Description className="text-chrome tabular-nums text-muted">
            {setCount} set
          </Card.Description>
        </Card.Header>
        <Card.Content className="gap-0">
          {RAW_TAG_GROUPS.map((group, index) => {
            const rows = RAW_TAG_ROWS.filter(
              (row) =>
                row.group === group.name &&
                !(hideMedia && isMediaTag(row.label)),
            );
            return (
              <Fragment key={group.name}>
                {index > 0 ? <Separator /> : null}
                <p className="flex items-center gap-1.5 px-3 pt-2.5 pb-1 text-chrome font-semibold leading-4.5 text-muted">
                  <Icon
                    aria-hidden
                    className={group.iconClassName}
                    icon={group.icon}
                  />
                  {group.name}
                </p>
                <Table
                  className="rounded-none [&_tr:last-child_td]:border-b-0"
                  variant="secondary"
                >
                  <Table.ScrollContainer>
                    <Table.Content
                      aria-label={`${group.name} tags`}
                      className="text-chrome leading-5"
                    >
                      <Table.Header className="sr-only">
                        <Table.Column className="w-[172px]" isRowHeader>
                          Tag
                        </Table.Column>
                        <Table.Column>Value</Table.Column>
                        <Table.Column className="w-9">Copy</Table.Column>
                      </Table.Header>
                      <Table.Body>
                        {rows.map((row) => {
                          const value = row.value(tags);
                          return (
                            <Table.Row
                              className="align-top"
                              id={row.label}
                              key={row.label}
                            >
                              <Table.Cell className="w-[172px] max-w-[172px] truncate bg-transparent py-2 ps-3 pe-2 align-top font-mono text-chrome text-muted">
                                <span title={row.label}>{row.label}</span>
                              </Table.Cell>
                              <Table.Cell className="bg-transparent px-0 py-2 pe-2 align-top text-chrome leading-5 text-foreground [overflow-wrap:anywhere]">
                                <RawTagValue
                                  label={row.label}
                                  mono={row.mono}
                                  tags={tags}
                                  value={value}
                                />
                              </Table.Cell>
                              <Table.Cell className="w-9 bg-transparent py-1 ps-0 pe-1.5 align-top text-end">
                                {value ? (
                                  <CopyButton label={row.label} value={value} />
                                ) : null}
                              </Table.Cell>
                            </Table.Row>
                          );
                        })}
                      </Table.Body>
                    </Table.Content>
                  </Table.ScrollContainer>
                </Table>
              </Fragment>
            );
          })}
          {hideMedia ? (
            <>
              <Separator />
              <p className="px-3 py-2 text-chrome leading-4.5 text-muted">
                {mediaRows.length} video and player tags, none set.
              </p>
            </>
          ) : null}
        </Card.Content>
      </Card>
    </section>
  );
}

function CopyButton({
  icon = "gravity-ui:copy",
  label,
  tooltip = "Copy",
  value,
}: {
  icon?: string;
  label: string;
  tooltip?: string;
  value: string;
}) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  const timeoutRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timeoutRef.current), []);

  const show = (next: "copied" | "failed") => {
    setResult(next);
    window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => {
      setResult(null);
    }, 1500);
  };

  return (
    <>
      <Tooltip>
        <Button
          aria-label={`Copy ${label}`}
          className={`size-7 rounded-lg transition-colors duration-150 motion-reduce:transition-none ${
            result === "copied"
              ? "[--button-bg:var(--accent-soft)] [--button-fg:var(--accent-soft-foreground)]"
              : result === "failed"
                ? "[--button-bg:var(--danger-soft)] [--button-fg:var(--danger-soft-foreground)]"
                : "text-muted hover:text-foreground [--button-bg-hover:var(--default)]"
          }`}
          isIconOnly
          size="sm"
          variant="ghost"
          onPress={() => {
            navigator.clipboard.writeText(value).then(
              () => show("copied"),
              () => show("failed"),
            );
          }}
        >
          <Icon
            className="size-4 animate-in fade-in zoom-in-75 duration-150 motion-reduce:animate-none"
            icon={
              result === "copied"
                ? "gravity-ui:check"
                : result === "failed"
                  ? "gravity-ui:xmark"
                  : icon
            }
            key={result ?? "copy"}
          />
        </Button>
        <Tooltip.Content>
          {result === "copied"
            ? "Copied"
            : result === "failed"
              ? "Copy failed"
              : tooltip}
        </Tooltip.Content>
      </Tooltip>
      <span aria-live="polite" className="sr-only">
        {result === "copied"
          ? `Copied ${label}`
          : result === "failed"
            ? `Could not copy ${label}`
            : ""}
      </span>
    </>
  );
}
