<script setup lang="ts">
import Image from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';
import { EditorContent, useEditor } from '@tiptap/vue-3';
import { Bold, Heading, ImagePlus, Italic, List, ListOrdered, LoaderCircle, Quote, Redo2, Underline, Undo2 } from '@lucide/vue';
import { computed, onUnmounted, ref, useTemplateRef } from 'vue';
import { toast } from '@/composables/toast';
import { t, type Label } from '@/lib/i18n';
import { shrinkPicture } from '@/lib/picture';

/** Text with lists and pictures, as HTML. The API keeps only the tags that this toolbar makes. */
const model = defineModel<string>({ required: true });
const props = defineProps<{ label: string; maxImages: number }>();

const picker = useTemplateRef('picker');
const adding = ref(false);
const editor = useEditor({
  content: model.value,
  extensions: [
    StarterKit.configure({ heading: { levels: [3] }, code: false, codeBlock: false, horizontalRule: false, link: { openOnClick: false, defaultProtocol: 'https', protocols: ['mailto'] } }),
    // A picture copied from a web page points to that page, so only pictures that come with the text are taken.
    Image.extend({ parseHTML: () => [{ tag: 'img[src^="data:image/"]' }] }).configure({ allowBase64: true }),
  ],
  editorProps: {
    attributes: { class: 'rich-text', role: 'textbox', 'aria-multiline': 'true', 'aria-label': props.label },
    handlePaste: (_, event) => takeFiles(event.clipboardData),
    handleDrop: (_, event, __, isMove) => !isMove && takeFiles(event.dataTransfer),
  },
  // New text and pictures go after what is already there.
  onCreate: ({ editor: current }) => { current.commands.setTextSelection(current.state.doc.content.size); },
  onUpdate: ({ editor: current }) => { model.value = current.getHTML(); },
});

let isClosed = false;
onUnmounted(() => { isClosed = true; });
function takeFiles(data: DataTransfer | null) {
  const files = [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'));
  // Word sends a picture of the text along with the text itself.
  if (!files.length || data!.types.includes('text/html')) return false;
  void addPictures(files);
  return true;
}
async function addPictures(files: File[]) {
  adding.value = true;
  try {
    for (const file of files) {
      const count = editor.value!.getHTML().split('<img ').length - 1;
      if (count >= props.maxImages) {
        toast(t('Mỗi nhật ký có tối đa {max} ảnh.', { max: props.maxImages }), 'error');
        break;
      }
      const src = await shrinkPicture(file).catch(() => null);
      if (isClosed) return;
      if (src) editor.value!.chain().focus().setImage({ src, alt: file.name }).createParagraphNear().run();
      else toast(t('Không đọc được ảnh {name}. Hãy dùng ảnh JPG hoặc PNG.', { name: file.name }), 'error');
    }
  } finally {
    adding.value = false;
  }
}
function pick(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = '';
  void addPictures(files);
}

interface Tool { label: Label; icon: typeof Bold; run: () => unknown; isOn?: boolean; isOff?: boolean }
const groups = computed<Tool[][]>(() => {
  const current = editor.value;
  if (!current) return [];
  const chain = () => current.chain().focus();
  return [
    [
      { label: 'In đậm', icon: Bold, run: () => chain().toggleBold().run(), isOn: current.isActive('bold') },
      { label: 'In nghiêng', icon: Italic, run: () => chain().toggleItalic().run(), isOn: current.isActive('italic') },
      { label: 'Gạch chân', icon: Underline, run: () => chain().toggleUnderline().run(), isOn: current.isActive('underline') },
      { label: 'Tiêu đề nhỏ', icon: Heading, run: () => chain().toggleHeading({ level: 3 }).run(), isOn: current.isActive('heading') },
    ],
    [
      { label: 'Danh sách gạch đầu dòng', icon: List, run: () => chain().toggleBulletList().run(), isOn: current.isActive('bulletList') },
      { label: 'Danh sách đánh số', icon: ListOrdered, run: () => chain().toggleOrderedList().run(), isOn: current.isActive('orderedList') },
      { label: 'Trích dẫn', icon: Quote, run: () => chain().toggleBlockquote().run(), isOn: current.isActive('blockquote') },
    ],
    [{ label: 'Chèn ảnh', icon: adding.value ? LoaderCircle : ImagePlus, run: () => picker.value!.click(), isOff: adding.value }],
    [
      { label: 'Hoàn tác', icon: Undo2, run: () => chain().undo().run(), isOff: !current.can().undo() },
      { label: 'Làm lại thao tác', icon: Redo2, run: () => chain().redo().run(), isOff: !current.can().redo() },
    ],
  ];
});
</script>

<template>
  <div class="editor">
    <div class="tools" role="toolbar" :aria-label="t('Định dạng nội dung')">
      <div v-for="(tools, index) in groups" :key="index" class="group">
        <button
          v-for="tool in tools" :key="tool.label" type="button" class="tool" :class="{ on: tool.isOn }" :title="t(tool.label)" :aria-label="t(tool.label)"
          :aria-pressed="tool.isOn" :disabled="tool.isOff" @mousedown.prevent @click="tool.run()"
        ><component :is="tool.icon" :size="17" aria-hidden="true" :class="{ 'animate-spin': tool.icon === LoaderCircle }" /></button>
      </div>
    </div>
    <EditorContent :editor="editor" class="page" />
    <input ref="picker" type="file" accept="image/*" multiple hidden @change="pick" />
  </div>
</template>

<style scoped>
.editor { overflow: hidden; border: 1px solid var(--color-field); border-radius: 12px; background: var(--color-surface); transition: border-color 150ms, box-shadow 150ms; }
.editor:hover { border-color: var(--color-field-hover); }
.editor:focus-within { border-color: var(--color-brand); box-shadow: 0 0 0 3px var(--color-field-ring); }
.tools { display: flex; flex-wrap: wrap; gap: 4px 0; padding: 6px; border-bottom: 1px solid var(--color-line); background: var(--color-canvas); }
.group { display: flex; gap: 2px; }
.group + .group { margin-left: 6px; padding-left: 6px; border-left: 1px solid var(--color-line); }
.tool { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 8px; color: var(--color-muted); transition: background-color 120ms, color 120ms; }
.tool:hover:not(:disabled) { background: var(--color-brand-soft); color: var(--color-brand-ink); }
.tool.on { background: var(--color-brand-soft); color: var(--color-brand-ink); box-shadow: inset 0 0 0 1px var(--color-hover-line); }
.tool:focus-visible { outline: 2px solid var(--color-brand); outline-offset: -2px; }
.tool:disabled { opacity: 0.4; }
.page { max-height: min(46vh, 420px); overflow-y: auto; }
.page :deep(.rich-text) { min-height: 180px; padding: 12px 14px; outline: none; }
.page :deep(img.ProseMirror-selectednode) { outline: 3px solid var(--color-brand); outline-offset: 2px; }
</style>
