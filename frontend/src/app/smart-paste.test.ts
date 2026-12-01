import { sanitizePastedHTML } from './smart-paste';

test('sanitiza HTML colado e preserva estrutura semantica', () => {
  const result = sanitizePastedHTML(`
    <h2 onclick="alert(1)">Fundamentos</h2>
    <p><strong>JavaScript</strong> é uma linguagem.</p>
    <ul><li>Variáveis</li><li>Funções</li></ul>
    <table><tbody><tr><th>Tipo</th><td>String</td></tr></tbody></table>
  `);

  expect(result).toContain('<h2>Fundamentos</h2>');
  expect(result).toContain('<strong>JavaScript</strong>');
  expect(result).toContain('<ul><li>Variáveis</li><li>Funções</li></ul>');
  expect(result).toContain('<table><tbody><tr><th>Tipo</th><td>String</td></tr></tbody></table>');
  expect(result).not.toContain('onclick');
});

test('remove scripts, SVG e links inseguros', () => {
  const result = sanitizePastedHTML(`
    <script>alert(1)</script>
    <svg><text>malicioso</text></svg>
    <a href="javascript:alert(1)">perigoso</a>
    <a href="https://example.com/a?token=private">seguro</a>
  `);

  expect(result).not.toContain('script');
  expect(result).not.toContain('javascript:');
  expect(result).not.toContain('svg');
  expect(result).toContain('https://example.com/a?token=private');
  expect(result).toContain('seguro');
});
