import { detectImportFormat, importTextDocument, DOCUMENT_IMPORT_MAX_BYTES } from './import-pipeline';

test('detecta formatos P0 e rejeita extensões futuras', () => {
  expect(detectImportFormat('material.txt')).toBe('txt');
  expect(detectImportFormat('Material.MD')).toBe('md');
  expect(detectImportFormat('pagina.html')).toBe('html');
  expect(detectImportFormat('arquivo.docx')).toBe('docx');
  expect(detectImportFormat('dados.csv')).toBe('csv');
  expect(detectImportFormat('arquivo.pdf')).toBeNull();
});

test('converte TXT em parágrafos Tiptap editáveis', () => {
  const result = importTextDocument('txt', 'Primeiro parágrafo\ncontinuação\n\nSegundo parágrafo');
  expect(result.document.type).toBe('doc');
  expect(JSON.stringify(result.document)).toContain('Primeiro parágrafo');
  expect(JSON.stringify(result.document)).toContain('Segundo parágrafo');
});

test('converte Markdown em títulos, listas, bloco de código e links seguros', () => {
  const result = importTextDocument('md', '# Fundamentos\n\n**JavaScript** é uma linguagem.\n\n- Variáveis\n- Funções\n\n```js\nconst x = 1;\n```\n\n[Docs](https://example.com/docs)');
  const json = JSON.stringify(result.document);
  expect(json).toContain('Fundamentos');
  expect(json).toContain('Variáveis');
  expect(json).toContain('const x = 1;');
  expect(json).toContain('https://example.com/docs');
});

test('converte tabelas, checklists e callouts Markdown em nós estruturados', () => {
  const result = importTextDocument('md', '| Tipo | Exemplo |\n|---|---|\n| String | "Olá" |\n| Number | 10 |\n\n- [x] Revisar conceitos\n- [ ] Praticar exercícios\n\n> [!TIP]\n> Pratique todos os dias.');
  const json = JSON.stringify(result.document);
  expect(json).toContain('"type":"table"');
  expect(json).toContain('tableHeader');
  expect(json).toContain('tableCell');
  expect(json).toContain('taskList');
  expect(json).toContain('Revisar conceitos');
  expect(json).toContain('"variant":"tip"');
  expect(json).toContain('Pratique todos os dias');
});

test('HTML externo passa pela sanitização antes da conversão', () => {
  const result = importTextDocument('html', '<h2 onclick="alert(1)">Título</h2><script>alert(1)</script><p><strong>Texto</strong></p><a href="javascript:alert(1)">ruim</a>');
  const json = JSON.stringify(result.document);
  expect(json).toContain('Título');
  expect(json).toContain('Texto');
  expect(json).not.toContain('alert(1)');
  expect(json).not.toContain('javascript:');
});

test('converte CSV simples em tabela Tiptap editável', () => {
  const result = importTextDocument('csv', 'Tipo,Exemplo\nString,"Olá"\nNumber,10');
  const json = JSON.stringify(result.document);
  expect(json).toContain('"type":"table"');
  expect(json).toContain('tableHeader');
  expect(json).toContain('String');
  expect(json).toContain('Olá');
  expect(json).toContain('10');
});

test('limite de arquivo fica abaixo do limite documental existente', () => {
  expect(DOCUMENT_IMPORT_MAX_BYTES).toBe(5 * 1024 * 1024);
});
