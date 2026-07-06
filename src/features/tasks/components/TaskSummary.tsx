"use client";

import { useState } from "react";
import Markdown, { type Components } from "react-markdown";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { Spinner } from "@/components/ui/Spinner";
import { useAppSelector } from "@/store/hooks";
import { useTaskSummaryStream } from "../hooks/useTaskSummaryStream";
import { selectSummaryForTask } from "../selectors/summarySelectors";

/**
 * `rehype-sanitize`'s default schema already strips `<script>` tags,
 * `on*` event handler attributes, and unsafe URL protocols (e.g.
 * `javascript:`) from the hast tree. We extend it only to allow
 * `className` on `code` elements so fenced code blocks keep their
 * `language-xxx` class -- that's just a CSS hook, not an executable
 * attribute, so it doesn't weaken the sanitization.
 *
 * Note: the summary payload also contains *raw* HTML (`<img onerror=...>`,
 * `<script>...</script>`) embedded directly in the markdown source, not
 * produced by markdown syntax. `react-markdown` only turns markdown into
 * hast elements -- without the `rehype-raw` plugin (and without passing
 * `allowDangerousHtml` to remark-rehype, which we don't), raw HTML nodes in
 * the source are dropped entirely by `mdast-util-to-hast` and never reach
 * the DOM at all. So that content is inert before `rehype-sanitize` even
 * runs; the schema below is defense-in-depth for anything markdown syntax
 * itself could produce (image/link URLs).
 */
const summarySchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [...(defaultSchema.attributes?.code ?? []), "className"],
  },
};

const markdownComponents: Components = {
  h1: (props) => <h1 className="text-lg font-semibold text-gray-900" {...props} />,
  h2: (props) => <h2 className="text-base font-semibold text-gray-900" {...props} />,
  h3: (props) => <h3 className="text-sm font-semibold text-gray-900" {...props} />,
  p: (props) => <p className="text-sm leading-relaxed text-gray-700" {...props} />,
  ul: (props) => <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700" {...props} />,
  ol: (props) => <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-700" {...props} />,
  li: (props) => <li {...props} />,
  strong: (props) => <strong className="font-semibold text-gray-900" {...props} />,
  em: (props) => <em className="italic" {...props} />,
  a: (props) => <a className="text-blue-600 underline" {...props} />,
  code: ({ className, ...props }) => (
    <code className={`rounded bg-gray-100 px-1 py-0.5 text-xs text-gray-800 ${className ?? ""}`} {...props} />
  ),
  pre: (props) => (
    <pre className="overflow-x-auto rounded-md bg-gray-900 p-3 text-xs text-gray-100" {...props} />
  ),
};

export function TaskSummary({ taskId }: { taskId: string }) {
  const [retryToken, setRetryToken] = useState(0);
  useTaskSummaryStream(taskId, retryToken);
  const summary = useAppSelector(selectSummaryForTask(taskId));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900">AI summary</h3>
        {summary.status === "streaming" ? <Spinner label="Generating…" /> : null}
      </div>

      {summary.status === "error" ? (
        <ErrorBanner
          message={summary.error ?? "Failed to load summary."}
          onRetry={() => setRetryToken((n) => n + 1)}
        />
      ) : null}

      {summary.text ? (
        <div className="flex flex-col gap-2 rounded-lg border border-gray-200 bg-white p-4">
          <Markdown rehypePlugins={[[rehypeSanitize, summarySchema]]} components={markdownComponents}>
            {summary.text}
          </Markdown>
        </div>
      ) : summary.status === "streaming" ? (
        <p className="text-sm text-gray-400">Waiting for the first chunk…</p>
      ) : null}
    </div>
  );
}
