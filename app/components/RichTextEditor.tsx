"use client";

import React, { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Image from "@tiptap/extension-image";
import { useUploadThing } from "@/lib/uploadthing";
import { compressImages } from "@/lib/image-compression";
import { sanitizeRichHtml } from "@/lib/html-utils";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Optionele beschrijving of bijzonderheden...",
  minHeight = 140,
}: RichTextEditorProps) {
  const [sourceMode, setSourceMode] = useState(false);
  const [linkPanelOpen, setLinkPanelOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("https://");
  const [imagePanelOpen, setImagePanelOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastEmittedRef = useRef<string>(value || "");

  const { startUpload } = useUploadThing("tyreImages");

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [3, 4] },
      }),
      Placeholder.configure({
        placeholder,
      }),
      Image.configure({
        inline: false,
        allowBase64: false,
      }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class: "rte-content tiptap",
        style: `min-height: ${minHeight}px; padding: 12px 14px; color: #fff; font-size: 0.9rem; line-height: 1.6; outline: none;`,
      },
    },
    onUpdate: ({ editor: ed }) => {
      const rawHtml = ed.getHTML();
      const hasImage = /<img\b/i.test(rawHtml);
      const html = ed.isEmpty && !hasImage ? "" : sanitizeRichHtml(rawHtml);
      lastEmittedRef.current = html;
      onChange(html);
    },
  });

  // Sync external value changes (e.g. switching between tyres in edit modal)
  useEffect(() => {
    if (!editor || sourceMode) return;
    if (value !== lastEmittedRef.current) {
      editor.commands.setContent(value || "", { emitUpdate: false });
      lastEmittedRef.current = value || "";
    }
  }, [value, editor, sourceMode]);

  function openLinkPanel() {
    if (!editor || sourceMode) return;
    setImagePanelOpen(false);
    setUploadError("");
    const prevUrl = editor.getAttributes("link").href || "https://";
    setLinkUrl(prevUrl);
    setLinkPanelOpen((open) => !open);
  }

  function applyLink() {
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setLinkPanelOpen(false);
      return;
    }
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://") && !trimmed.startsWith("/") && !trimmed.startsWith("mailto:")) {
      setUploadError("Gebruik een geldige URL (bijv. https://...)");
      return;
    }
    setUploadError("");
    editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
    setLinkPanelOpen(false);
  }

  function removeLink() {
    if (!editor) return;
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkPanelOpen(false);
  }

  function openImagePanel() {
    if (!editor || sourceMode) return;
    setLinkPanelOpen(false);
    setUploadError("");
    setImageUrl("");
    setImageAlt("");
    setImagePanelOpen((open) => !open);
  }

  function insertImageFromUrl() {
    if (!editor) return;
    const trimmed = imageUrl.trim();
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://") && !trimmed.startsWith("/")) {
      setUploadError("Gebruik een geldige foto-URL (begint met https:// of /)");
      return;
    }
    setUploadError("");
    editor
      .chain()
      .focus()
      .setImage({ src: trimmed, alt: imageAlt.trim() || undefined })
      .run();
    setImageUrl("");
    setImageAlt("");
    setImagePanelOpen(false);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editor) return;

    setUploadingImage(true);
    setUploadError("");
    try {
      const compressed = await compressImages([file]);
      const uploaded = await startUpload(compressed.files);
      const first = uploaded?.[0];
      const url = first?.ufsUrl || first?.url;
      if (!url) {
        throw new Error("Upload mislukt");
      }
      editor
        .chain()
        .focus()
        .setImage({ src: url, alt: imageAlt.trim() || file.name.replace(/\.[^.]+$/, "") })
        .run();
      setImageUrl("");
      setImageAlt("");
      setImagePanelOpen(false);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Foto uploaden mislukt.");
    } finally {
      setUploadingImage(false);
    }
  }

  function toggleSourceMode() {
    setLinkPanelOpen(false);
    setImagePanelOpen(false);
    setUploadError("");
    if (!sourceMode) {
      setSourceMode(true);
    } else {
      setSourceMode(false);
      if (editor) {
        editor.commands.setContent(value || "", { emitUpdate: false });
        lastEmittedRef.current = value || "";
      }
    }
  }

  const getBtnStyle = (active = false): React.CSSProperties => ({
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 28,
    height: 28,
    padding: "0 7px",
    borderRadius: 6,
    border: active ? "1px solid rgba(56, 189, 248, 0.5)" : "1px solid rgba(255,255,255,0.1)",
    background: active ? "rgba(56, 189, 248, 0.18)" : "rgba(255,255,255,0.04)",
    color: active ? "#38bdf8" : "rgba(255,255,255,0.88)",
    fontSize: "0.78rem",
    fontWeight: 600,
    cursor: "pointer",
  });

  return (
    <div
      style={{
        border: "1px solid rgba(255,255,255,0.12)",
        borderRadius: 10,
        background: "rgba(255,255,255,0.03)",
        overflow: "hidden",
      }}
    >
      {/* Toolbar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 5,
          padding: "8px 10px",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          background: "rgba(255,255,255,0.03)",
        }}
      >
        <button
          type="button"
          title="Vetgedrukt (Ctrl+B)"
          onClick={() => editor?.chain().focus().toggleBold().run()}
          style={{ ...getBtnStyle(editor?.isActive("bold")), fontWeight: 800 }}
          disabled={sourceMode || !editor}
        >
          B
        </button>
        <button
          type="button"
          title="Cursief (Ctrl+I)"
          onClick={() => editor?.chain().focus().toggleItalic().run()}
          style={{ ...getBtnStyle(editor?.isActive("italic")), fontStyle: "italic" }}
          disabled={sourceMode || !editor}
        >
          I
        </button>
        <button
          type="button"
          title="Onderstreept (Ctrl+U)"
          onClick={() => editor?.chain().focus().toggleUnderline().run()}
          style={{ ...getBtnStyle(editor?.isActive("underline")), textDecoration: "underline" }}
          disabled={sourceMode || !editor}
        >
          U
        </button>
        <button
          type="button"
          title="Doorhalen"
          onClick={() => editor?.chain().focus().toggleStrike().run()}
          style={{ ...getBtnStyle(editor?.isActive("strike")), textDecoration: "line-through" }}
          disabled={sourceMode || !editor}
        >
          S
        </button>

        <span style={{ width: 1, height: 18, background: "rgba(255,255,255,0.12)", margin: "0 2px" }} />

        <button
          type="button"
          title="Normale tekst"
          onClick={() => editor?.chain().focus().setParagraph().run()}
          style={getBtnStyle(editor?.isActive("paragraph"))}
          disabled={sourceMode || !editor}
        >
          P
        </button>
        <button
          type="button"
          title="Koptekst"
          onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
          style={getBtnStyle(editor?.isActive("heading", { level: 3 }))}
          disabled={sourceMode || !editor}
        >
          H3
        </button>
        <button
          type="button"
          title="Subkop"
          onClick={() => editor?.chain().focus().toggleHeading({ level: 4 }).run()}
          style={getBtnStyle(editor?.isActive("heading", { level: 4 }))}
          disabled={sourceMode || !editor}
        >
          H4
        </button>

        <span style={{ width: 1, height: 18, background: "rgba(255,255,255,0.12)", margin: "0 2px" }} />

        <button
          type="button"
          title="Opsommingstekens"
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          style={getBtnStyle(editor?.isActive("bulletList"))}
          disabled={sourceMode || !editor}
        >
          • Lijst
        </button>
        <button
          type="button"
          title="Genummerde lijst"
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          style={getBtnStyle(editor?.isActive("orderedList"))}
          disabled={sourceMode || !editor}
        >
          1. Lijst
        </button>

        <span style={{ width: 1, height: 18, background: "rgba(255,255,255,0.12)", margin: "0 2px" }} />

        <button
          type="button"
          title="Link invoegen"
          onClick={openLinkPanel}
          style={getBtnStyle(linkPanelOpen || editor?.isActive("link"))}
          disabled={sourceMode || !editor}
        >
          🔗 Link
        </button>
        <button
          type="button"
          title="Foto uploaden of URL invoegen"
          onClick={openImagePanel}
          style={getBtnStyle(imagePanelOpen)}
          disabled={sourceMode || !editor}
        >
          🖼️ Foto
        </button>
        <button
          type="button"
          title="Opmaak wissen"
          onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
          style={getBtnStyle(false)}
          disabled={sourceMode || !editor}
        >
          Wissen
        </button>

        <button
          type="button"
          title="HTML broncode tonen/verbergen"
          onClick={toggleSourceMode}
          style={{ ...getBtnStyle(sourceMode), marginLeft: "auto" }}
        >
          &lt;/&gt; HTML
        </button>
      </div>

      {/* Inline Link Panel */}
      {linkPanelOpen && !sourceMode && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
            padding: "8px 10px",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            background: "rgba(56, 189, 248, 0.06)",
          }}
        >
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://voorbeeld.be/..."
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
            }}
            style={{
              flex: "1 1 200px",
              padding: "6px 10px",
              borderRadius: 6,
              border: "1px solid rgba(255,255,255,0.15)",
              background: "rgba(0,0,0,0.25)",
              color: "#fff",
              fontSize: "0.82rem",
            }}
          />
          <button type="button" onClick={applyLink} style={getBtnStyle(true)}>
            Toepassen
          </button>
          {editor?.isActive("link") && (
            <button type="button" onClick={removeLink} style={getBtnStyle(false)}>
              Verwijderen
            </button>
          )}
          <button type="button" onClick={() => setLinkPanelOpen(false)} style={getBtnStyle(false)}>
            Sluiten
          </button>
        </div>
      )}

      {/* Inline Photo Upload / URL Panel */}
      {imagePanelOpen && !sourceMode && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            padding: "10px 12px",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            background: "rgba(16, 185, 129, 0.06)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              style={{ display: "none" }}
            />
            <button
              type="button"
              disabled={uploadingImage}
              onClick={() => fileInputRef.current?.click()}
              style={{
                ...getBtnStyle(true),
                padding: "0 12px",
                background: "rgba(16, 185, 129, 0.2)",
                borderColor: "rgba(16, 185, 129, 0.45)",
                color: "#34d399",
              }}
            >
              {uploadingImage ? "Uploaden..." : "📤 Foto uploaden vanaf apparaat"}
            </button>
            <span style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.5)" }}>of plak een foto-URL:</span>
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://.../foto.jpg"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  insertImageFromUrl();
                }
              }}
              style={{
                flex: "1 1 180px",
                padding: "6px 10px",
                borderRadius: 6,
                border: "1px solid rgba(255,255,255,0.15)",
                background: "rgba(0,0,0,0.25)",
                color: "#fff",
                fontSize: "0.82rem",
              }}
            />
            <input
              type="text"
              value={imageAlt}
              onChange={(e) => setImageAlt(e.target.value)}
              placeholder="Alt-tekst (optioneel)"
              style={{
                flex: "0 1 150px",
                padding: "6px 10px",
                borderRadius: 6,
                border: "1px solid rgba(255,255,255,0.15)",
                background: "rgba(0,0,0,0.25)",
                color: "#fff",
                fontSize: "0.82rem",
              }}
            />
            <button type="button" onClick={insertImageFromUrl} style={getBtnStyle(true)}>
              Invoegen
            </button>
            <button type="button" onClick={() => setImagePanelOpen(false)} style={getBtnStyle(false)}>
              Sluiten
            </button>
          </div>
          {uploadError && (
            <div style={{ fontSize: "0.78rem", color: "#f87171" }}>{uploadError}</div>
          )}
        </div>
      )}

      {uploadError && !imagePanelOpen && (
        <div style={{ padding: "6px 12px", fontSize: "0.78rem", color: "#f87171", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          {uploadError}
        </div>
      )}

      {/* Editor body */}
      {sourceMode ? (
        <textarea
          className="admin-textarea"
          value={value}
          onChange={(e) => {
            lastEmittedRef.current = e.target.value;
            onChange(e.target.value);
          }}
          placeholder={placeholder}
          style={{
            width: "100%",
            minHeight,
            border: "none",
            borderRadius: 0,
            background: "transparent",
            fontFamily: "monospace",
            fontSize: "0.82rem",
            padding: "12px 14px",
            resize: "vertical",
          }}
        />
      ) : (
        <EditorContent editor={editor} />
      )}
    </div>
  );
}
