import { Button, Chip, Skeleton } from "@heroui/react";
import { TextShimmer } from "@heroui-pro/react";
import { Icon } from "@iconify/react";
import { type Check, issuesLabel } from "./evaluate-checks.ts";
import { describeTab } from "./extract-open-graph.ts";
import type { TabIdentity } from "./use-open-graph-preview.ts";

export type HeaderStatus =
  | { kind: "loading" }
  | { kind: "none"; label: "Not readable" | "No result" }
  | { checks: readonly Check[]; kind: "issues"; onPress: () => void };

// No HeroUI variant is danger-soft with a ring, so the pill sets the Button's
// own colour variables from the soft status tokens. Notes alone stay neutral.
const STATUS_TINT = {
  error:
    "[--button-bg:var(--danger-soft)] [--button-bg-hover:color-mix(in_oklab,var(--danger-soft)_88%,var(--danger))] [--button-fg:var(--danger-soft-foreground)] soft-ring-danger",
  note: "[--button-bg:var(--default)] [--button-bg-hover:color-mix(in_oklab,var(--default)_88%,var(--foreground))] [--button-fg:var(--foreground)] shadow-[inset_0_0_0_1px_var(--border)]",
};

function StatusNode({ status }: { status: HeaderStatus }) {
  if (status.kind === "loading") {
    return (
      <span
        aria-hidden
        className="shrink-0 animate-in fade-in fill-mode-both delay-300 motion-reduce:animate-none"
      >
        <TextShimmer className="status-shimmer text-chrome font-semibold">
          Reading tags
        </TextShimmer>
      </span>
    );
  }

  if (status.kind === "none") {
    return (
      <Chip
        className="h-7 shrink-0 rounded-full px-3 font-semibold"
        color="default"
        size="md"
        variant="soft"
      >
        <Chip.Label>{status.label}</Chip.Label>
      </Chip>
    );
  }

  const { checks } = status;
  const text = issuesLabel(checks);

  // Nothing to jump to, so a clean page gets a static chip, not a button.
  if (checks.length === 0) {
    return (
      <Chip
        className="h-7 shrink-0 gap-1.5 rounded-full bg-success-soft px-3 font-semibold text-success-soft-foreground soft-ring-success"
        size="md"
        variant="soft"
      >
        <Icon aria-hidden className="size-3.5" icon="gravity-ui:circle-check" />
        <Chip.Label>{text}</Chip.Label>
      </Chip>
    );
  }

  const hasError = checks.some((check) => check.severity === "error");

  return (
    <Button
      aria-label={`${text}. Go to Checks`}
      className={`h-7 min-w-0 shrink-0 gap-1.5 rounded-full ps-3 pe-2 text-chrome font-semibold tabular-nums ${hasError ? STATUS_TINT.error : STATUS_TINT.note}`}
      size="sm"
      variant="tertiary"
      onPress={status.onPress}
    >
      <Icon
        aria-hidden
        className="size-3.5"
        icon={hasError ? "gravity-ui:circle-xmark" : "gravity-ui:circle-info"}
      />
      {text}
      {/* The chevron is what separates this button from the static chips. */}
      <Icon aria-hidden className="size-3.5" icon="gravity-ui:chevron-down" />
    </Button>
  );
}

export function PopupHeader({
  status,
  tab,
}: {
  status: HeaderStatus;
  tab: TabIdentity | null;
}) {
  const identity = tab ? describeTab(tab.url, tab.title) : null;

  return (
    <>
      <div aria-hidden className="popup-glow" />
      <header className="flex items-center gap-3 px-3 pt-3 pb-3">
        <h1 className="sr-only">Open Graph Preview</h1>
        {/* The extension icon already carries its own tile, so a plain img
          fits better than an Avatar frame around it. */}
        <img
          alt=""
          className="size-8 shrink-0"
          height={32}
          src="/icons/96.png"
          width={32}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          {identity ? (
            <>
              <p
                className="truncate text-title font-semibold leading-5 tracking-[-0.012em]"
                title={tab?.title || undefined}
              >
                {identity.primary}
              </p>
              {identity.secondary ? (
                <p
                  className="truncate font-mono text-chrome leading-4.5 text-muted"
                  title={tab?.url}
                >
                  {identity.secondary}
                </p>
              ) : null}
            </>
          ) : status.kind === "loading" ? (
            <div aria-hidden className="flex flex-col gap-1.5 py-0.5">
              <Skeleton
                animationType="shimmer"
                className="bg-default h-4 w-28 rounded-md"
              />
              <Skeleton
                animationType="shimmer"
                className="bg-default h-3.5 w-44 rounded-md"
              />
            </div>
          ) : (
            <p className="truncate text-title font-semibold leading-5 tracking-[-0.012em]">
              No page URL
            </p>
          )}
        </div>
        <StatusNode status={status} />
      </header>
    </>
  );
}
