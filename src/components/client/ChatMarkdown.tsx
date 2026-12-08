"use client";

import React from "react";
import Link from "next/link";

const SAFE_INTERNAL_PATH_RE =
  /^\/(?:tours(?:\/[a-zA-Z0-9._~%-]+)*|cart|checkout|orders\/lookup|contact|terms|privacy|login|account\/orders|news(?:\/[a-zA-Z0-9._~%-]+)*)(?:[?#][^\s)]*)?$/;

function isSafeInternalPath(href: string): boolean {
  if (!href.startsWith("/") || href.startsWith("//")) return false;
  return SAFE_INTERNAL_PATH_RE.test(href);
}

function getInlineLinkClass(isUser: boolean): string {
  return isUser
    ? "underline underline-offset-2 font-semibold text-white hover:text-white/85"
    : "underline underline-offset-2 font-semibold text-client-primary hover:text-client-primary-hover";
}

function renderInlineToken(
  token: string,
  key: string,
  isUser: boolean
): React.ReactNode {
  const mdLinkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
  if (mdLinkMatch) {
    const [, label, rawHref] = mdLinkMatch;
    const href = rawHref.trim();
    if (isSafeInternalPath(href)) {
      return (
        <Link key={key} href={href} className={getInlineLinkClass(isUser)}>
          {label}
        </Link>
      );
    }
    return label;
  }

  if (token.startsWith("**") && token.endsWith("**")) {
    return (
      <strong
        key={key}
        className={isUser ? "font-semibold text-white" : "font-semibold text-ink"}
      >
        {token.slice(2, -2)}
      </strong>
    );
  }

  if (token.startsWith("`") && token.endsWith("`")) {
    return (
      <code
        key={key}
        className={
          isUser
            ? "px-1 py-0.5 rounded bg-white/20 text-white font-mono text-[12px]"
            : "px-1.5 py-0.5 rounded bg-client-soft text-client-primary border border-client-border/60 font-mono text-[12px] font-medium"
        }
      >
        {token.slice(1, -1)}
      </code>
    );
  }

  if (isSafeInternalPath(token)) {
    return (
      <Link key={key} href={token} className={getInlineLinkClass(isUser)}>
        {token}
      </Link>
    );
  }

  return token;
}

function renderInlineMarkdown(text: string, isUser: boolean): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex =
    /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`|(?<![a-zA-Z0-9._~%-])\/(?:tours(?:\/[a-zA-Z0-9._~%-]+)*|cart|checkout|orders\/lookup|contact|terms|privacy|login|account\/orders|news(?:\/[a-zA-Z0-9._~%-]+)*)(?:[?#][^\s.,;:!?)]*)?)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    parts.push(renderInlineToken(match[0], `tok-${keyIdx++}`, isUser));
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function isBlockStartLine(trimmed: string): boolean {
  return (
    trimmed === "" ||
    /^[-*•]\s+/.test(trimmed) ||
    /^\d+\.\s+/.test(trimmed) ||
    /^#{1,4}\s+/.test(trimmed) ||
    /^(-{3,}|\*{3,})$/.test(trimmed)
  );
}

function collectBulletItems(lines: string[], startIndex: number) {
  const items: string[] = [];
  let i = startIndex;
  while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
    items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
    i++;
  }
  return { items, nextIndex: i };
}

function collectOrderedItems(lines: string[], startIndex: number) {
  const items: string[] = [];
  let i = startIndex;
  while (i < lines.length) {
    const m = lines[i].trim().match(/^\d+\.\s+(.*)$/);
    if (!m) break;
    items.push(m[1]);
    i++;
  }
  return { items, nextIndex: i };
}

function collectParagraphLines(lines: string[], startIndex: number) {
  const paraLines: string[] = [];
  let i = startIndex;
  while (i < lines.length && !isBlockStartLine(lines[i].trim())) {
    paraLines.push(lines[i].trim());
    i++;
  }
  return { paraLines, nextIndex: i };
}

export function ChatMarkdown({
  content,
  isUser = false,
}: {
  content: string;
  isUser?: boolean;
}) {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push(
        <hr
          key={`hr-${blockKey++}`}
          className={
            isUser ? "border-white/25 my-1.5" : "border-border-subtle my-1.5"
          }
        />
      );
      i++;
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.*)$/);
    if (headingMatch) {
      blocks.push(
        <p
          key={`h-${blockKey++}`}
          className={
            isUser
              ? "font-bold text-white text-[13.5px] pt-1"
              : "font-bold text-client-primary text-[13.5px] pt-1"
          }
        >
          {renderInlineMarkdown(headingMatch[1], isUser)}
        </p>
      );
      i++;
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const { items, nextIndex } = collectBulletItems(lines, i);
      i = nextIndex;
      blocks.push(
        <ul
          key={`ul-${blockKey++}`}
          className="list-disc pl-4 space-y-1 my-1"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item, isUser)}</li>
          ))}
        </ul>
      );
      continue;
    }

    const olMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (olMatch) {
      const startNum = Number(olMatch[1]) || 1;
      const { items, nextIndex } = collectOrderedItems(lines, i);
      i = nextIndex;
      blocks.push(
        <ol
          key={`ol-${blockKey++}`}
          start={startNum}
          className="list-decimal pl-4 space-y-1 my-1"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item, isUser)}</li>
          ))}
        </ol>
      );
      continue;
    }

    const { paraLines, nextIndex } = collectParagraphLines(lines, i);
    i = nextIndex;
    blocks.push(
      <p key={`p-${blockKey++}`} className="leading-relaxed">
        {paraLines.map((pl, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInlineMarkdown(pl, isUser)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className="space-y-1.5">{blocks}</div>;
}
