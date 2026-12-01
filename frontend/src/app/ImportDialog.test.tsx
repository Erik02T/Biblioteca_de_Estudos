import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ImportDialog } from './ImportDialog';

jest.mock('./content-processing/import-pipeline', () => ({
  readAndImportFile: jest.fn(async (file: File) => ({
    document: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Conteúdo importado' }] }] },
    format: file.name.endsWith('.csv') ? 'csv' : 'txt',
    warnings: ['Aviso de conversão'],
  })),
}));

test('cancelar fecha o diálogo sem importar', () => {
  const onClose = jest.fn();
  render(<ImportDialog canAppendOrReplace onImport={jest.fn(async () => {})} onClose={onClose} />);
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('previsualiza CSV, apresenta destino e chama o callback', async () => {
  const onImport = jest.fn(async () => {});
  render(<ImportDialog canAppendOrReplace onImport={onImport} onClose={jest.fn()} />);

  const file = new File(['Tipo,Exemplo'], 'dados.csv', { type: 'text/csv' });
  fireEvent.change(screen.getByLabelText(/TXT, Markdown/), { target: { files: [file] } });

  await waitFor(() => expect(screen.getByRole('button', { name: 'Pré-visualizar' })).toBeEnabled());
  expect(screen.getByText('Aviso de conversão')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Pré-visualizar' }));
  expect(screen.getByText('Conteúdo importado')).toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Destino do documento' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('radio', { name: /Adicionar à página atual/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Importar documento' }));

  await waitFor(() => expect(onImport).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'doc' }),
    'dados',
    'append',
  ));
});

test('área de seleção aceita drag and drop e permite remover o arquivo', async () => {
  render(<ImportDialog canAppendOrReplace onImport={jest.fn(async () => {})} onClose={jest.fn()} />);
  const dropzone = screen.getByTestId('import-dropzone');
  const file = new File(['Tipo,Exemplo'], 'dados.csv', { type: 'text/csv' });

  fireEvent.dragEnter(dropzone);
  expect(dropzone).toHaveAttribute('data-testid', 'import-dropzone');
  fireEvent.drop(dropzone, { dataTransfer: { files: [file] } });

  await waitFor(() => expect(screen.getByText('dados.csv')).toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
  expect(screen.queryByText('dados.csv')).not.toBeInTheDocument();
});

test('substituir exige confirmação', async () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  const onImport = jest.fn(async () => {});
  render(<ImportDialog canAppendOrReplace onImport={onImport} onClose={jest.fn()} />);
  fireEvent.change(screen.getByLabelText(/TXT, Markdown/), { target: { files: [new File(['teste'], 'teste.txt', { type: 'text/plain' })] } });

  await waitFor(() => expect(screen.getByRole('button', { name: 'Importar documento' })).toBeEnabled());
  fireEvent.click(screen.getByRole('radio', { name: /Substituir conteúdo/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Importar documento' }));

  expect(confirm).toHaveBeenCalledWith('Substituir todo o conteúdo desta página pelo documento importado?');
  expect(onImport).not.toHaveBeenCalled();
  confirm.mockRestore();
});
