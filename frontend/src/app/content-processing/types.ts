import type { JSONContent } from '@tiptap/core';

export type ImportFormat = 'txt' | 'md' | 'html' | 'docx' | 'csv';
export type ImportDestination = 'new-page' | 'append' | 'replace';

export type DocumentImportResult = {
  document: JSONContent;
  format: ImportFormat;
  warnings: string[];
};
