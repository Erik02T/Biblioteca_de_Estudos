import { generateJSON, type JSONContent } from '@tiptap/core';
import mammoth from 'mammoth';
import { editorExtensions } from '../extensions';
import { sanitizePastedHTML } from '../smart-paste';
import type { DocumentImportResult, ImportFormat } from './types';

export const DOCUMENT_IMPORT_MAX_BYTES = 5 * 1024 * 1024;

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inlineHtml(text: string): string {
  let html = escapeHtml(text);
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = html.replace(/_([^_]+)_/g, '<em>$1</em>');
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|mailto:[^)\s]+)\)/g, '<a href="$2">$1</a>');
  return html;
}

function splitMarkdownTableRow(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'));
}

function markdownTable(lines: string[], start: number): { html: string; next: number } | null {
  if (start + 1 >= lines.length) return null;
  const header = splitMarkdownTableRow(lines[start]);
  const delimiter = splitMarkdownTableRow(lines[start + 1]);
  if (!header.length || delimiter.length !== header.length || !delimiter.every(cell => /^:?-{3,}:?$/.test(cell))) return null;

  const rows: string[][] = [];
  let index = start + 2;
  while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
    const row = splitMarkdownTableRow(lines[index]);
    if (row.length !== header.length) break;
    rows.push(row);
    index += 1;
  }

  const renderCell = (cell: string) => inlineHtml(cell);
  const alignments = delimiter.map(cell => cell.startsWith(':') && cell.endsWith(':') ? 'center' : cell.endsWith(':') ? 'right' : 'left');
  const head = header.map((cell, column) => `<th style="text-align:${alignments[column]}" scope="col">${renderCell(cell)}</th>`).join('');
  const body = rows.map(row => `<tr>${row.map((cell, column) => `<td style="text-align:${alignments[column]}">${renderCell(cell)}</td>`).join('')}</tr>`).join('');
  return { html: `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`, next: index };
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"'; index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      row.push(field); field = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field); field = '';
      if (row.some(cell => cell.trim())) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }

  row.push(field);
  if (row.some(cell => cell.trim())) rows.push(row);
  return rows;
}

function csvToHtml(text: string): string {
  const rows = parseCsv(text);
  if (!rows.length) return '';
  const width = Math.max(...rows.map(row => row.length));
  const headers = rows[0];
  const head = Array.from({ length: width }, (_, column) => `<th scope="col">${inlineHtml(headers[column] ?? '')}</th>`).join('');
  const body = rows.slice(1).map(row => `<tr>${Array.from({ length: width }, (_, column) => `<td>${inlineHtml(row[column] ?? '')}</td>`).join('')}</tr>`).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function markdownToHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const parts: string[] = [];
  let inCode = false;
  let codeLanguage = '';
  let codeLines: string[] = [];
  let lineIndex = 0;

  while (lineIndex < lines.length) {
    const line = lines[lineIndex];
    lineIndex += 1;
    if (line.startsWith('```')) {
      if (!inCode) {
        inCode = true;
        codeLanguage = line.slice(3).trim();
        codeLines = [];
      } else {
        const language = codeLanguage ? ` data-language="${escapeHtml(codeLanguage)}"` : '';
        parts.push(`<pre${language}><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCode = false;
        codeLanguage = '';
        codeLines = [];
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    const table = line.includes('|') ? markdownTable(lines, lineIndex - 1) : null;
    if (table) {
      parts.push(table.html);
      lineIndex = table.next;
    } else {
      const heading = /^(#{1,6})\s+(.+)$/.exec(line);
      if (heading) {
      const level = heading[1].length;
      parts.push(`<h${level}>${inlineHtml(heading[2])}</h${level}>`);
    } else if (/^[-*_]{3,}\s*$/.test(line)) {
      parts.push('<hr>');
    } else if (/^[-+*]\s+/.test(line)) {
      const item = line.replace(/^[-+*]\s+/, '');
      const task = /^\[([ xX])\]\s+(.+)$/.exec(item);
      if (task) {
        parts.push(`<ul data-type="taskList"><li data-type="taskItem" data-checked="${task[1].toLowerCase() === 'x' ? 'true' : 'false'}"><p>${inlineHtml(task[2])}</p></li></ul>`);
      } else {
        parts.push(`<ul><li>${inlineHtml(item)}</li></ul>`);
      }
    } else if (/^\d+[.)]\s+/.test(line)) {
      parts.push(`<ol><li>${inlineHtml(line.replace(/^\d+[.)]\s+/, ''))}</li></ol>`);
    } else if (/^>\s?/.test(line)) {
      const quote = line.replace(/^>\s?/, '');
      const callout = /^\[!(NOTE|TIP|WARNING|IMPORTANT)\]\s*/i.exec(quote);
      if (callout) {
        const variant = callout[1].toLowerCase() === 'warning' ? 'warning' : callout[1].toLowerCase() === 'tip' ? 'tip' : 'note';
        const bodyLines: string[] = [];
        while (lineIndex < lines.length) {
          const next = /^>\s?(.+)$/.exec(lines[lineIndex]);
          if (!next) break;
          bodyLines.push(next[1]);
          lineIndex += 1;
        }
        const body = bodyLines.length ? bodyLines.map(text => `<p>${inlineHtml(text)}</p>`).join('') : '<p></p>';
        parts.push(`<aside class="callout callout-${variant}" data-variant="${variant}">${body}</aside>`);
      } else {
        parts.push(`<blockquote><p>${inlineHtml(quote)}</p></blockquote>`);
      }
    } else if (!line.trim()) {
      parts.push('<p></p>');
    } else {
      parts.push(`<p>${inlineHtml(line)}</p>`);
    }
    }
  }

  if (inCode) parts.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  return parts.join('');
}

export function detectImportFormat(fileName: string): ImportFormat | null {
  const extension = fileName.toLowerCase().split('.').pop();
  if (extension === 'txt') return 'txt';
  if (extension === 'md' || extension === 'markdown') return 'md';
  if (extension === 'html' || extension === 'htm') return 'html';
  if (extension === 'docx') return 'docx';
  if (extension === 'csv') return 'csv';
  return null;
}

export function importTextDocument(format: ImportFormat, text: string): DocumentImportResult {
  let html = '';
  const warnings: string[] = [];

  if (format === 'txt') {
    html = text.replace(/\r\n?/g, '\n').split(/\n{2,}/).filter(Boolean).map(block => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`).join('');
  } else if (format === 'md') {
    html = markdownToHtml(text);
  } else if (format === 'csv') {
    html = csvToHtml(text);
  } else {
    html = sanitizePastedHTML(text);
  }

  const document = generateJSON(html, editorExtensions) as JSONContent;
  if (document.type !== 'doc') document.type = 'doc';
  if (!Array.isArray(document.content)) document.content = [{ type: 'paragraph' }];

  return { document, format, warnings };
}

export function readAndImportFile(file: File): Promise<DocumentImportResult> {
  if (file.size > DOCUMENT_IMPORT_MAX_BYTES) {
    return Promise.reject(new Error(`Arquivo muito grande. Limite: ${DOCUMENT_IMPORT_MAX_BYTES / 1024 / 1024} MB.`));
  }
  const format = detectImportFormat(file.name);
  if (!format) return Promise.reject(new Error('Formato não suportado nesta etapa: use TXT, Markdown, HTML, DOCX ou CSV.'));
  if (format === 'docx') {
    return file.arrayBuffer().then(async buffer => {
      const converted = await mammoth.convertToHtml({ arrayBuffer: buffer });
      const warnings = converted.messages.filter(message => message.type === 'warning').map(message => message.message);
      const html = sanitizePastedHTML(converted.value);
      const document = generateJSON(html, editorExtensions) as JSONContent;
      if (document.type !== 'doc') document.type = 'doc';
      if (!Array.isArray(document.content)) document.content = [{ type: 'paragraph' }];
      return { document, format: 'docx' as const, warnings };
    });
  }
  return file.text().then(text => importTextDocument(format, text));
}
