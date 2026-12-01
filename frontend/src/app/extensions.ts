import Highlight from "@tiptap/extension-highlight";
import { TextStyle } from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import StarterKit from "@tiptap/starter-kit";
import { Callout, Column, Columns, Diagram, ToggleBlock } from "./editor-blocks";
import { DocumentCodeBlock } from './document-code';
import { DocumentImage, DocumentAttachment, PageReference } from './document-nodes';
import { DocumentIdentity, DocumentBlockKeys } from './document-identity';
import { TableKit } from '@tiptap/extension-table';

export const editorExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4, 5, 6] },
    codeBlock: false,
  }),
  DocumentCodeBlock,
  Highlight.configure({ multicolor: true }),
  TextStyle,
  Color,
  TaskList,
  TaskItem.configure({ nested: true }),
  ToggleBlock,
  Callout,
  Columns,
  Column,
  Diagram,
  DocumentImage,
  DocumentAttachment,
  PageReference,
  TableKit,
  DocumentIdentity,
  DocumentBlockKeys,
];
