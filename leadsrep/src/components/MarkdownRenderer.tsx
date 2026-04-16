'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import React from 'react';

interface MarkdownRendererProps {
  content: string;
}

export default function MarkdownRenderer({ content }: MarkdownRendererProps) {
  return (
    <ReactMarkdown
      remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
      components={{
        // Tables
        table: ({ children }) => (
          <div className="overflow-x-auto my-3 rounded-lg border border-slate-200/60 backdrop-blur-sm">
            <table className="w-full text-sm">{children}</table>
          </div>
        ),
        thead: ({ children }) => (
          <thead className="bg-slate-50/80 border-b border-slate-200/60">{children}</thead>
        ),
        tbody: ({ children }) => (
          <tbody className="divide-y divide-slate-100/60">{children}</tbody>
        ),
        tr: ({ children }) => (
          <tr className="hover:bg-slate-50/30 transition-colors">{children}</tr>
        ),
        th: ({ children }) => (
          <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-500 whitespace-nowrap uppercase tracking-wider">
            {children}
          </th>
        ),
        td: ({ children }) => (
          <td className="px-4 py-2.5 text-sm text-slate-700">{children}</td>
        ),
        // Task Lists
        input: ({ checked, ...props }) => (
          <input
            type="checkbox"
            checked={checked}
            readOnly
            className="mr-2 rounded border-slate-300 text-blue-600 cursor-default"
            {...props}
          />
        ),
        // Inline Code
        code: ({ className, children, ...props }) => {
          const isInline = !className;
          if (isInline) {
            return (
              <code
                className="font-mono text-xs text-cyan-700 bg-slate-100/80 rounded px-1.5 py-0.5"
                {...props}
              >
                {children}
              </code>
            );
          }
          return (
            <code className={className} {...props}>
              {children}
            </code>
          );
        },
        // Code Blocks
        pre: ({ children }) => (
          <div className="relative my-3">
            <pre className="bg-slate-900 text-slate-100 rounded-lg p-4 overflow-x-auto text-sm leading-relaxed">
              {children}
            </pre>
          </div>
        ),
        // Text styling
        strong: ({ children }) => (
          <strong className="font-semibold text-slate-900">{children}</strong>
        ),
        em: ({ children }) => (
          <em className="italic text-slate-600">{children}</em>
        ),
        del: ({ children }) => (
          <del className="line-through text-slate-400">{children}</del>
        ),
        // Links
        a: ({ href, children }) => (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 hover:underline transition-colors font-medium"
          >
            {children}
          </a>
        ),
        // Paragraphs
        p: ({ children }) => (
          <p className="mb-3 last:mb-0 leading-relaxed text-slate-700">{children}</p>
        ),
        // Headings
        h1: ({ children }) => (
          <h1 className="text-xl font-bold text-slate-900 mb-3 mt-4 tracking-tight">{children}</h1>
        ),
        h2: ({ children }) => (
          <h2 className="text-lg font-semibold text-slate-900 mb-2 mt-4 tracking-tight">{children}</h2>
        ),
        h3: ({ children }) => (
          <h3 className="text-base font-semibold text-slate-900 mb-2 mt-3">{children}</h3>
        ),
        // Lists
        ul: ({ children }) => (
          <ul className="list-disc list-inside space-y-1 mb-3 text-slate-700">{children}</ul>
        ),
        ol: ({ children }) => (
          <ol className="list-decimal list-inside space-y-1 mb-3 text-slate-700">{children}</ol>
        ),
        li: ({ children }) => (
          <li className="text-sm leading-relaxed">{children}</li>
        ),
        // Blockquote
        blockquote: ({ children }) => (
          <blockquote className="border-l-4 border-slate-300 pl-4 my-3 text-slate-500 italic">
            {children}
          </blockquote>
        ),
        // Horizontal Rule
        hr: () => <hr className="my-4 border-slate-200" />,
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
