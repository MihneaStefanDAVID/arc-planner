import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Italic,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  LinkIcon,
  ImageIcon,
  Undo2,
  Redo2,
  Heading1,
  Heading2,
  Check,
  X,
} from "lucide-react";
import { open as openExternalUrl } from "@tauri-apps/plugin-shell";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toast } from "@/stores/toastStore";
import { saveNoteImage } from "@/lib/noteImages";
import "./notes.css";

interface Props {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export function NotesEditor({ content, onChange, placeholder }: Props) {
  const lastExternalContent = useRef(content);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [linkInputOpen, setLinkInputOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");

  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: false, autolink: true }),
      Image,
      Placeholder.configure({ placeholder: placeholder ?? "Write anything…" }),
    ],
    content,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      lastExternalContent.current = html;
      onChange(html);
    },
    editorProps: {
      attributes: { class: "tiptap" },
      handleDOMEvents: {
        click(_view, event) {
          const link = (event.target as HTMLElement).closest("a");
          if (!link) return false;
          event.preventDefault();
          openExternalUrl(link.href).catch((err) => toast(`Couldn't open link: ${err}`));
          return true;
        },
      },
      handlePaste(view, event) {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (files.length === 0) return false;
        event.preventDefault();
        files.forEach(async (file) => {
          try {
            const src = await saveNoteImage(file);
            view.dispatch(view.state.tr.replaceSelectionWith(view.state.schema.nodes.image.create({ src })));
          } catch (err) {
            toast(`Couldn't add image: ${err}`);
          }
        });
        return true;
      },
      handleDrop(view, event) {
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (files.length === 0) return false;
        event.preventDefault();
        files.forEach(async (file) => {
          try {
            const src = await saveNoteImage(file);
            const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? view.state.selection.from;
            view.dispatch(view.state.tr.insert(pos, view.state.schema.nodes.image.create({ src })));
          } catch (err) {
            toast(`Couldn't add image: ${err}`);
          }
        });
        return true;
      },
    },
  });

  // Keep the editor in sync when switching to a different day's note.
  useEffect(() => {
    if (!editor) return;
    if (content !== lastExternalContent.current) {
      editor.commands.setContent(content || "", { emitUpdate: false });
      lastExternalContent.current = content;
    }
  }, [editor, content]);

  if (!editor) return null;

  function openLinkInput() {
    setLinkValue((editor!.getAttributes("link").href as string) ?? "");
    setLinkInputOpen(true);
  }

  function applyLink() {
    const raw = linkValue.trim();
    if (raw) {
      const url = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
      editor!.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    } else {
      editor!.chain().focus().extendMarkRange("link").unsetLink().run();
    }
    setLinkInputOpen(false);
  }

  async function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again later
    if (!file) return;
    try {
      const src = await saveNoteImage(file);
      editor!.chain().focus().setImage({ src }).run();
    } catch (err) {
      toast(`Couldn't add image: ${err}`);
    }
  }

  return (
    <div className="arc-notes flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-border pb-2">
        <ToolbarButton active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} title="Bold">
          <Bold className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} title="Italic">
          <Italic className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()} title="Strikethrough">
          <Strikethrough className="h-3.5 w-3.5" />
        </ToolbarButton>
        <Divider />
        <ToolbarButton
          active={editor.isActive("heading", { level: 1 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          title="Heading 1"
        >
          <Heading1 className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          active={editor.isActive("heading", { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          title="Heading 2"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </ToolbarButton>
        <Divider />
        <ToolbarButton active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Bullet list">
          <List className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="Numbered list"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Quote">
          <Quote className="h-3.5 w-3.5" />
        </ToolbarButton>
        <Divider />
        <ToolbarButton active={editor.isActive("link") || linkInputOpen} onClick={openLinkInput} title="Link">
          <LinkIcon className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton onClick={() => fileInputRef.current?.click()} title="Insert image (browse files, or paste/drop one)">
          <ImageIcon className="h-3.5 w-3.5" />
        </ToolbarButton>
        <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleFileSelected} />
        <Divider />
        <ToolbarButton onClick={() => editor.chain().focus().undo().run()} title="Undo">
          <Undo2 className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().redo().run()} title="Redo">
          <Redo2 className="h-3.5 w-3.5" />
        </ToolbarButton>
      </div>

      {linkInputOpen && (
        <div className="flex items-center gap-1.5 border-b border-border py-2">
          <Input
            autoFocus
            placeholder="https://…"
            value={linkValue}
            onChange={(e) => setLinkValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") applyLink();
              if (e.key === "Escape") setLinkInputOpen(false);
            }}
            className="h-7 flex-1 text-[13px]"
          />
          <ToolbarButton onClick={applyLink} title="Apply link">
            <Check className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton onClick={() => setLinkInputOpen(false)} title="Cancel">
            <X className="h-3.5 w-3.5" />
          </ToolbarButton>
        </div>
      )}

      <div className="mt-2 min-h-0 flex-1 overflow-y-auto pr-1">
        <EditorContent editor={editor} className="h-full" />
      </div>
    </div>
  );
}

function ToolbarButton({
  children,
  onClick,
  active,
  title,
}: {
  children: ReactNode;
  onClick?: () => void;
  active?: boolean;
  title: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
        active && "bg-accent text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <div className="mx-1 h-4 w-px bg-border" />;
}
