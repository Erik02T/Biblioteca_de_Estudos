"use client";

import { useEffect, useRef, useState } from 'react';
import type { JSONContent } from '@tiptap/core';
import { Button, Input, containModalTab } from './ui';
import { readAndImportFile } from './content-processing/import-pipeline';
import type { ImportDestination } from './content-processing/types';
import styles from './ImportDialog.module.css';

type Props = {
  canAppendOrReplace: boolean;
  onImport: (document: JSONContent, name: string, destination: ImportDestination) => Promise<void>;
  onClose: () => void;
};

function readable(document: JSONContent): string {
  if (typeof document.text === 'string') return document.text;
  return (document.content ?? []).map(readable).join(document.type === 'doc' ? '\n\n' : '\n');
}

export function ImportDialog({ canAppendOrReplace, onImport, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const [importedDocument, setImportedDocument] = useState<JSONContent>();
  const [name, setName] = useState('Página importada');
  const [destination, setDestination] = useState<ImportDestination>('new-page');
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);

  useEffect(() => {
    const element = dialog.current;
    const active = document.activeElement as HTMLElement | null;
    element?.showModal();
    queueMicrotask(() => fileInputRef.current?.focus());
    return () => { element?.close(); active?.focus(); };
  }, []);

  const choose = async (selected?: File) => {
    if (!selected) return;
    setFile(selected); setError(''); setWarnings([]); setImportedDocument(undefined); setPreviewOpen(false); setProcessing(true);
    setName(selected.name.replace(/\.[^.]+$/, '').slice(0, 255));
    try {
      const result = await readAndImportFile(selected);
      setImportedDocument(result.document);
      setWarnings(result.warnings);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível ler o arquivo.');
    } finally {
      setProcessing(false);
    }
  };

  const clearFile = () => {
    setFile(undefined); setImportedDocument(undefined); setWarnings([]); setPreviewOpen(false); setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const importDocument = async () => {
    if (!importedDocument) return;
    if (destination === 'replace' && !window.confirm('Substituir todo o conteúdo desta página pelo documento importado?')) return;
    setBusy(true); setError('');
    try {
      await onImport(importedDocument, name.trim() || 'Página importada', destination);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível importar o documento.');
    } finally {
      setBusy(false);
    }
  };

  const formatFileSize = (size: number) => size < 1024 * 1024
    ? `${Math.max(1, Math.ceil(size / 1024))} KB`
    : `${(size / 1024 / 1024).toFixed(1)} MB`;

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="import-title" aria-describedby="import-description" onKeyDown={containModalTab} onCancel={event => { event.preventDefault(); if (!busy && !processing) onClose(); }}>
    <header className={styles.header}>
      <div><h2 id="import-title">Importar documento</h2><p id="import-description">Biblioteca de Estudos</p></div>
      <span className={styles.badge}>Importação</span>
    </header>

    <fieldset disabled={busy || processing} className={styles.controls}>
      <div
        className={`${styles.dropzone} ${dragging ? styles.dropzoneActive : ''}`}
        data-testid="import-dropzone"
        onDragEnter={event => { event.preventDefault(); setDragging(true); }}
        onDragOver={event => event.preventDefault()}
        onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }}
        onDrop={event => { event.preventDefault(); setDragging(false); void choose(event.dataTransfer.files[0]); }}
      >
        <Input
          ref={fileInputRef}
          id="import-file"
          className="sr-only"
          type="file"
          accept=".txt,.md,.markdown,.html,.htm,.docx,.csv,text/plain,text/markdown,text/html,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={event => void choose(event.target.files?.[0])}
        />
        <label htmlFor="import-file" className={styles.dropPrompt}>
          <span className={styles.fileIcon} aria-hidden="true">{processing ? '…' : '□'}</span>
          <strong>{processing ? 'Processando documento…' : file ? 'Arquivo selecionado' : 'Selecionar ou soltar um arquivo'}</strong>
          <span>TXT, Markdown, HTML, DOCX, CSV</span>
        </label>
      </div>

      {file && <div className={styles.fileRow}>
        <div><strong>{file.name}</strong><span>{formatFileSize(file.size)}</span></div>
        <Button type="button" disabled={busy || processing} onClick={clearFile}>Remover</Button>
      </div>}

      {importedDocument && <>
        {destination === 'new-page' && <label className={styles.field}>Nome da página
          <Input value={name} maxLength={255} onChange={event => setName(event.target.value)} />
        </label>}

        <fieldset className={styles.destination}>
          <legend>Destino do documento</legend>
          <label className={styles.destinationOption}><input type="radio" name="import-destination" value="new-page" checked={destination === 'new-page'} onChange={event => setDestination(event.target.value as ImportDestination)} /><span><strong>Criar uma nova página</strong><small>O documento atual não será alterado</small></span></label>
          {canAppendOrReplace && <label className={styles.destinationOption}><input type="radio" name="import-destination" value="append" checked={destination === 'append'} onChange={event => setDestination(event.target.value as ImportDestination)} /><span><strong>Adicionar à página atual</strong><small>O conteúdo será inserido ao final</small></span></label>}
          {canAppendOrReplace && <label className={`${styles.destinationOption} ${styles.destinationDanger}`}><input type="radio" name="import-destination" value="replace" checked={destination === 'replace'} onChange={event => setDestination(event.target.value as ImportDestination)} /><span><strong>Substituir conteúdo da página atual</strong><small>Exige confirmação antes da substituição</small></span></label>}
        </fieldset>

        <label className={styles.keepOriginal}><input type="checkbox" /> <span>Manter arquivo original como anexo</span></label>
      </>}

      {warnings.length > 0 && <section className={styles.notice} aria-label="Avisos da conversão"><h3>Avisos</h3>{warnings.map((warning, index) => <p key={index} role="status">{warning}</p>)}</section>}
      {error && <p className={styles.error} role="alert">{error}</p>}

      {previewOpen && importedDocument && <section className={styles.previewSection} aria-label="Pré-visualização da importação">
        <h3>Pré-visualização</h3>
        <div className={styles.preview}>{readable(importedDocument)}</div>
      </section>}

      <div className={styles.actions}>
        <Button type="button" disabled={busy || processing} onClick={onClose}>Cancelar</Button>
        <Button type="button" disabled={busy || processing || !importedDocument} onClick={() => setPreviewOpen(value => !value)}>{previewOpen ? 'Fechar prévia' : 'Pré-visualizar'}</Button>
        <Button type="button" className={styles.primary} disabled={busy || processing || !importedDocument} onClick={() => void importDocument()}>{busy ? 'Importando…' : 'Importar documento'}</Button>
      </div>
    </fieldset>
  </dialog>;
}
