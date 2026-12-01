import { originalDocumentText, unsupportedEditorFeatures } from './editor-document';

test('F10 aceita mídia, referências legadas e IDs sem alterar o JSON original; bloqueia dados desconhecidos', () => {
  const original = { type: 'doc', content: [{ type: 'image', attrs: { attachmentId: 'image-id' } }, { type: 'attachment', attrs: { attachmentId: 'file-id' } }, { type: 'pageReference', attrs: { pageId: 'page-id' } }, { type: 'paragraph', attrs: { id: 'legacy-block-id' } }] };
  const copy = JSON.stringify(original);
  expect(unsupportedEditorFeatures(original)).toEqual([]);
  expect(JSON.stringify(original)).toBe(copy);
  expect(unsupportedEditorFeatures({ type: 'doc', content: [{ type: 'image', attrs: { attachmentId: 'id', cropUnknown: 0.2 } }, { type: 'unknownNode' }] })).toEqual(['image.cropUnknown', 'unknownNode']);
});

test('preserva cores de texto reconhecidas e bloqueia atributos desconhecidos', () => {
  const colored = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Azul', marks: [{ type: 'textStyle', attrs: { color: '#2563eb' } }] }] }] };
  expect(unsupportedEditorFeatures(colored)).toEqual([]);
  expect(unsupportedEditorFeatures({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'X', marks: [{ type: 'textStyle', attrs: { unknown: true } }] }] }] })).toEqual(['textStyle.unknown']);
});

test('reconhece um diagrama estruturado e mantém bloqueio para nós desconhecidos', () => {
  const diagram = { type: 'doc', content: [{ type: 'diagram', attrs: { kind: 'flow', direction: 'down' }, content: [{ type: 'text', text: 'Ctrl + V\nPossui HTML?\nNormalizar HTML' }] }] };
  expect(unsupportedEditorFeatures(diagram)).toEqual([]);
  expect(unsupportedEditorFeatures({ type: 'doc', content: [{ type: 'futureDiagram' }] })).toEqual(['futureDiagram']);
});

test('reconhece nós de tabela e mantém bloqueio para nós desconhecidos', () => {
  const table = { type: 'doc', content: [{ type: 'table', content: [{ type: 'tableRow', content: [{ type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Tipo' }] }] }, { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'String' }] }] }] }] }] };
  expect(unsupportedEditorFeatures(table)).toEqual([]);
  expect(unsupportedEditorFeatures({ type: 'doc', content: [{ type: 'futureTable' }] })).toEqual(['futureTable']);
});

test('aceita os tipos reais do editor e detecta estruturas e marcas incompatíveis', () => {
  const document = { type: 'doc', content: [{ type: 'heading', attrs: { level: 6 }, content: [{ type: 'text', text: '日本語', marks: [{ type: 'link', attrs: { href: 'https://example.com' } }] }] }, { type: 'codeBlock', attrs: { language: 'javascript' }, content: [{ type: 'text', text: 'let x = 1;' }] }] };
  expect(unsupportedEditorFeatures(document)).toEqual([]);
  expect(originalDocumentText(document)).toBe('日本語\n\nlet x = 1;');
  expect(unsupportedEditorFeatures({ type: 'doc', content: [{ type: 'text', text: 'Inválido' }] })).toEqual(['structure']);
  expect(unsupportedEditorFeatures({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A', marks: [{ type: 'unsupportedMark' }] }] }] })).toEqual(['unsupportedMark']);
});
