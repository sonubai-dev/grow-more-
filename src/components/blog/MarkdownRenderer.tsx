import React from 'react';
import { resolveSafeExternalUrl } from '../../lib/urlSafety';

interface MarkdownRendererProps {
  content: string;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches markdown links [label](url), inline code `code`, **bold**, and *italic*
  const tokenRegex = /(\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const label = linkMatch[1];
        const rawHref = linkMatch[2].trim();
        const isInternal = rawHref.startsWith('/');
        const isMailto = /^mailto:[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(rawHref);
        const safeHref = isInternal || isMailto
          ? rawHref
          : resolveSafeExternalUrl(rawHref, null, 'https://zellonai.online');

        nodes.push(
          <a
            key={`lnk_${keyIdx++}`}
            href={safeHref}
            target={isInternal || isMailto ? undefined : '_blank'}
            rel={isInternal || isMailto ? undefined : 'noopener noreferrer'}
            className="text-indigo-600 font-semibold underline decoration-indigo-300 hover:text-indigo-700 hover:decoration-indigo-600 transition-colors"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('`')) {
      nodes.push(
        <code
          key={`code_${keyIdx++}`}
          className="px-1.5 py-0.5 rounded-md bg-slate-100 text-indigo-700 font-mono text-[0.88em] border border-slate-200/70"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**')) {
      nodes.push(
        <strong key={`b_${keyIdx++}`} className="font-bold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*')) {
      nodes.push(
        <em key={`i_${keyIdx++}`} className="italic text-slate-700">
          {token.slice(1, -1)}
        </em>
      );
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      elements.push(
        <h3
          key={`h3_${blockKey++}`}
          className="text-lg sm:text-xl font-bold text-slate-900 mt-7 mb-2.5 tracking-tight"
        >
          {renderInlineMarkdown(trimmed.slice(4))}
        </h3>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      elements.push(
        <h2
          key={`h2_${blockKey++}`}
          className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-9 mb-3 tracking-tight border-b border-slate-100 pb-2"
        >
          {renderInlineMarkdown(trimmed.slice(3))}
        </h2>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('# ')) {
      elements.push(
        <h2
          key={`h1_${blockKey++}`}
          className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-8 mb-3 tracking-tight"
        >
          {renderInlineMarkdown(trimmed.slice(2))}
        </h2>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      elements.push(
        <blockquote
          key={`bq_${blockKey++}`}
          className="my-5 pl-4 border-l-4 border-indigo-500 bg-indigo-50/40 py-3 pr-4 rounded-r-xl text-slate-700 italic leading-relaxed"
        >
          {renderInlineMarkdown(quoteLines.join(' '))}
        </blockquote>
      );
      continue;
    }

    // Unordered list (- or *)
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      elements.push(
        <ul
          key={`ul_${blockKey++}`}
          className="my-4 space-y-2 list-disc pl-6 text-slate-700 leading-relaxed"
        >
          {items.map((item, idx) => (
            <li key={idx} className="pl-1">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1., 2., ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol
          key={`ol_${blockKey++}`}
          className="my-4 space-y-2 list-decimal pl-6 text-slate-700 leading-relaxed"
        >
          {items.map((item, idx) => (
            <li key={idx} className="pl-1">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph (group contiguous non-empty lines that aren't headings/lists/quotes)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3}\s+|>\s+|[-*]\s+|\d+\.\s+)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    elements.push(
      <p key={`p_${blockKey++}`} className="my-4 text-base text-slate-700 leading-7">
        {renderInlineMarkdown(paraLines.join(' '))}
      </p>
    );
  }

  return <div className="prose-zellonai">{elements}</div>;
};
