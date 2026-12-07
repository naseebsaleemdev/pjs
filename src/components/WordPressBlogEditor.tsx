import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Eye,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table,
  Underline,
  Undo2,
  Unlink,
  X,
} from 'lucide-react';
import { compressImageFile } from '../data/inventoryStorage';
import { uploadImageToCloudinary, type CloudinaryConfig } from '../utils/cloudinaryUpload';
import {
  countWordsFromContent,
  legacyMarkdownToHtml,
  sanitizeImageUrl,
  sanitizeLinkUrl,
  sanitizeRichHtml,
} from '../utils/richHtml';

interface WordPressBlogEditorProps {
  value: string;
  onChange: (nextHtml: string) => void;
  editorResetKey: string;
  activeCloudinaryConfig?: CloudinaryConfig | null;
}

type BlockTagOption = 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'blockquote' | 'pre';

export function WordPressBlogEditor({
  value,
  onChange,
  editorResetKey,
  activeCloudinaryConfig,
}: WordPressBlogEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastEmittedRef = useRef<string>('');

  const [mode, setMode] = useState<'visual' | 'html'>('visual');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Active formatting toolbar indicators
  const [activeBlock, setActiveBlock] = useState<BlockTagOption>('p');
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [isStrike, setIsStrike] = useState(false);
  const [isUnorderedList, setIsUnorderedList] = useState(false);
  const [isOrderedList, setIsOrderedList] = useState(false);

  // Inline popovers (Link & Media — zero window.prompt)
  const [showLinkPopover, setShowLinkPopover] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('https://');
  const [linkTextInput, setLinkTextInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const [showImagePopover, setShowImagePopover] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageAltInput, setImageAltInput] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const normalizedInitial = useMemo(() => legacyMarkdownToHtml(value), [value]);

  // Sync editor DOM only on external post switch/reset or switching back to Visual mode
  useEffect(() => {
    const el = editorRef.current;
    if (!el || mode !== 'visual') return;
    if (lastEmittedRef.current === value && el.innerHTML.trim() !== '') {
      return;
    }
    el.innerHTML = normalizedInitial || '<p><br></p>';
    lastEmittedRef.current = value;
  }, [editorResetKey, mode, normalizedInitial, value]);

  const emitChangeFromDom = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = sanitizeRichHtml(el.innerHTML);
    lastEmittedRef.current = sanitized;
    onChange(sanitized);
  }, [onChange]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const refreshToolbarState = useCallback(() => {
    if (mode !== 'visual' || !editorRef.current) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    if (!editorRef.current.contains(sel.anchorNode)) return;
    try {
      setIsBold(document.queryCommandState('bold'));
      setIsItalic(document.queryCommandState('italic'));
      setIsUnderline(document.queryCommandState('underline'));
      setIsStrike(document.queryCommandState('strikeThrough'));
      setIsUnorderedList(document.queryCommandState('insertUnorderedList'));
      setIsOrderedList(document.queryCommandState('insertOrderedList'));
      const rawBlock = String(document.queryCommandValue('formatBlock') || 'p')
        .toLowerCase()
        .replace(/[<>]/g, '');
      if (
        rawBlock === 'p' ||
        rawBlock === 'h1' ||
        rawBlock === 'h2' ||
        rawBlock === 'h3' ||
        rawBlock === 'h4' ||
        rawBlock === 'blockquote' ||
        rawBlock === 'pre'
      ) {
        setActiveBlock(rawBlock);
      } else {
        setActiveBlock('p');
      }
    } catch {
      // Ignore queryCommandState errors in edge browsers
    }
  }, [mode]);

  useEffect(() => {
    const handler = () => refreshToolbarState();
    document.addEventListener('selectionchange', handler);
    return () => document.removeEventListener('selectionchange', handler);
  }, [refreshToolbarState]);

  const runExec = (command: string, arg?: string) => {
    if (mode !== 'visual') return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, arg);
    emitChangeFromDom();
    refreshToolbarState();
  };

  const handleBlockChange = (tag: BlockTagOption) => {
    setActiveBlock(tag);
    runExec('formatBlock', tag);
  };

  const handleOpenLinkPopover = () => {
    if (mode !== 'visual') return;
    saveSelection();
    const sel = window.getSelection();
    const selectedText = sel ? sel.toString() : '';
    setLinkTextInput(selectedText);
    setLinkUrlInput('https://');
    setLinkError(null);
    setShowImagePopover(false);
    setShowLinkPopover((prev) => !prev);
  };

  const handleApplyLink = () => {
    const safe = sanitizeLinkUrl(linkUrlInput);
    if (!safe) {
      setLinkError('Enter a valid https://, http://, or /path URL.');
      return;
    }
    restoreSelection();
    const sel = window.getSelection();
    const label = linkTextInput.trim() || safe;
    const escapedUrl = safe.replace(/"/g, '&quot;');
    const escapedLabel = label
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    if (sel && sel.toString().trim()) {
      document.execCommand(
        'insertHTML',
        false,
        `<a href="${escapedUrl}" target="_blank" rel="noopener noreferrer">${escapedLabel}</a>`
      );
    } else {
      document.execCommand(
        'insertHTML',
        false,
        `<a href="${escapedUrl}" target="_blank" rel="noopener noreferrer">${escapedLabel}</a>&nbsp;`
      );
    }
    emitChangeFromDom();
    setShowLinkPopover(false);
    setLinkError(null);
  };

  const handleOpenImagePopover = () => {
    if (mode !== 'visual') return;
    saveSelection();
    setImageUrlInput('');
    setImageAltInput('');
    setImageError(null);
    setShowLinkPopover(false);
    setShowImagePopover((prev) => !prev);
  };

  const insertImageIntoEditor = (srcUrl: string, altText: string) => {
    const safeSrc = sanitizeImageUrl(srcUrl);
    if (!safeSrc) {
      setImageError('Invalid image URL. Use https://, http://, or upload an image file.');
      return;
    }
    restoreSelection();
    const safeAlt = (altText.trim() || 'Article image')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    const safeAttrSrc = safeSrc.replace(/"/g, '&quot;');
    document.execCommand(
      'insertHTML',
      false,
      `<p><img src="${safeAttrSrc}" alt="${safeAlt}"></p><p><br></p>`
    );
    emitChangeFromDom();
    setShowImagePopover(false);
    setImageError(null);
  };

  const handleImageFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setImageError(null);
    setImageUploading(true);
    try {
      let finalUrl = '';
      if (activeCloudinaryConfig) {
        finalUrl = await uploadImageToCloudinary(file, activeCloudinaryConfig);
      } else {
        finalUrl = await compressImageFile(file, 1100, 0.8);
      }
      insertImageIntoEditor(finalUrl, imageAltInput || file.name.replace(/\.[^.]+$/, ''));
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Could not process selected image.'
      );
    } finally {
      setImageUploading(false);
    }
  };

  const handleInsertTable = () => {
    if (mode !== 'visual') return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const tableHtml = `
      <table>
        <thead>
          <tr>
            <th>Inspection Item</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Auction Grade</td>
            <td>4.5 / Exterior A · Interior A</td>
          </tr>
          <tr>
            <td>Shipping Method</td>
            <td>Ro-Ro Vessel / 20ft Container</td>
          </tr>
        </tbody>
      </table>
      <p><br></p>
    `;
    document.execCommand('insertHTML', false, tableHtml);
    emitChangeFromDom();
  };

  const wordCount = useMemo(() => countWordsFromContent(value), [value]);
  const estMinutes = Math.max(1, Math.ceil(wordCount / 200));

  const toolbarBtnClass = (active = false) =>
    `inline-flex items-center justify-center h-8 min-w-[30px] px-1.5 rounded border text-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
      active
        ? 'bg-slate-900 text-white border-slate-900'
        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-950'
    }`;

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-white flex flex-col'
          : 'border border-slate-300 rounded-lg overflow-hidden bg-white'
      }
    >
      {/* Top Classic WordPress Header + Visual/HTML Mode Switch */}
      <div className="bg-[#F1F5F9] border-b border-slate-300 px-2.5 py-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Format Dropdown (Paragraph / H1..H4 / Quote / Pre) */}
            <select
              aria-label="Text block format"
              disabled={mode !== 'visual'}
              value={activeBlock}
              onChange={(e) => handleBlockChange(e.target.value as BlockTagOption)}
              className="h-8 px-2.5 text-xs font-semibold bg-white border border-slate-300 rounded text-slate-800 focus:outline-none focus:border-[#B91C1C] disabled:opacity-50"
            >
              <option value="p">Paragraph</option>
              <option value="h1">Heading 1</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
              <option value="h4">Heading 4</option>
              <option value="blockquote">Blockquote</option>
              <option value="pre">Preformatted</option>
            </select>

            <span className="h-5 w-px bg-slate-300 mx-0.5" aria-hidden="true" />

            {/* Inline Text Formatting */}
            <button
              type="button"
              title="Bold (Ctrl+B)"
              aria-label="Bold"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('bold')}
              className={toolbarBtnClass(isBold)}
            >
              <Bold className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Italic (Ctrl+I)"
              aria-label="Italic"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('italic')}
              className={toolbarBtnClass(isItalic)}
            >
              <Italic className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Underline (Ctrl+U)"
              aria-label="Underline"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('underline')}
              className={toolbarBtnClass(isUnderline)}
            >
              <Underline className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Strikethrough"
              aria-label="Strikethrough"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('strikeThrough')}
              className={toolbarBtnClass(isStrike)}
            >
              <Strikethrough className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <span className="h-5 w-px bg-slate-300 mx-0.5" aria-hidden="true" />

            {/* Lists & Quote */}
            <button
              type="button"
              title="Bulleted list"
              aria-label="Bulleted list"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('insertUnorderedList')}
              className={toolbarBtnClass(isUnorderedList)}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Numbered list"
              aria-label="Numbered list"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('insertOrderedList')}
              className={toolbarBtnClass(isOrderedList)}
            >
              <ListOrdered className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Blockquote"
              aria-label="Blockquote"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('formatBlock', 'blockquote')}
              className={toolbarBtnClass(activeBlock === 'blockquote')}
            >
              <Quote className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <span className="h-5 w-px bg-slate-300 mx-0.5" aria-hidden="true" />

            {/* Text Alignment */}
            <button
              type="button"
              title="Align left"
              aria-label="Align left"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('justifyLeft')}
              className={toolbarBtnClass(false)}
            >
              <AlignLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Align center"
              aria-label="Align center"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('justifyCenter')}
              className={toolbarBtnClass(false)}
            >
              <AlignCenter className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Align right"
              aria-label="Align right"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('justifyRight')}
              className={toolbarBtnClass(false)}
            >
              <AlignRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <span className="h-5 w-px bg-slate-300 mx-0.5" aria-hidden="true" />

            {/* Links, Horizontal Rule, Media, Table */}
            <button
              type="button"
              title="Insert / edit link"
              aria-label="Insert link"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleOpenLinkPopover}
              className={toolbarBtnClass(showLinkPopover)}
            >
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Remove link"
              aria-label="Remove link"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('unlink')}
              className={toolbarBtnClass(false)}
            >
              <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Add image / media"
              aria-label="Insert image"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleOpenImagePopover}
              className={toolbarBtnClass(showImagePopover)}
            >
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Insert horizontal divider"
              aria-label="Insert divider"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('insertHorizontalRule')}
              className={toolbarBtnClass(false)}
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Insert table"
              aria-label="Insert table"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleInsertTable}
              className={toolbarBtnClass(false)}
            >
              <Table className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <span className="h-5 w-px bg-slate-300 mx-0.5" aria-hidden="true" />

            {/* Undo / Redo / Clear formatting */}
            <button
              type="button"
              title="Undo"
              aria-label="Undo"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('undo')}
              className={toolbarBtnClass(false)}
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Redo"
              aria-label="Redo"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('redo')}
              className={toolbarBtnClass(false)}
            >
              <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Clear formatting"
              aria-label="Clear formatting"
              disabled={mode !== 'visual'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runExec('removeFormat')}
              className={toolbarBtnClass(false)}
            >
              <RemoveFormatting className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Right Side: Visual / HTML Tabs & Fullscreen Toggle (WordPress Classic layout) */}
          <div className="flex items-center gap-1.5 ml-auto">
            <div className="inline-flex items-center bg-slate-200/80 p-0.5 rounded border border-slate-300 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMode('visual')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                  mode === 'visual'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <Eye className="w-3 h-3" aria-hidden="true" />
                <span>Visual</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('html')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                  mode === 'html'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <Code2 className="w-3 h-3" aria-hidden="true" />
                <span>HTML</span>
              </button>
            </div>
            <button
              type="button"
              title={isFullscreen ? 'Exit distraction-free view' : 'Expand full editor'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Expand fullscreen'}
              onClick={() => setIsFullscreen((prev) => !prev)}
              className={toolbarBtnClass(isFullscreen)}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Inline Insert Link Bar */}
        {showLinkPopover && mode === 'visual' && (
          <div className="p-2.5 bg-white border border-slate-300 rounded-md flex flex-wrap items-end gap-2 text-xs">
            <div className="flex-1 min-w-[180px]">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Destination URL
              </label>
              <input
                type="url"
                value={linkUrlInput}
                onChange={(e) => setLinkUrlInput(e.target.value)}
                placeholder="https://example.com/vehicle-guide"
                className="w-full px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:border-[#B91C1C]"
              />
            </div>
            <div className="flex-1 min-w-[160px]">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Link Text (optional)
              </label>
              <input
                type="text"
                value={linkTextInput}
                onChange={(e) => setLinkTextInput(e.target.value)}
                placeholder="e.g. Check Japan Port Stock"
                className="w-full px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:border-[#B91C1C]"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleApplyLink}
                className="px-3 py-1.5 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded cursor-pointer"
              >
                Add Link
              </button>
              <button
                type="button"
                onClick={() => setShowLinkPopover(false)}
                aria-label="Close link box"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {linkError && (
              <p className="w-full text-[11px] font-semibold text-[#B91C1C]">{linkError}</p>
            )}
          </div>
        )}

        {/* Inline Insert Image / Media Bar */}
        {showImagePopover && mode === 'visual' && (
          <div className="p-2.5 bg-white border border-slate-300 rounded-md space-y-2 text-xs">
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[180px]">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Image URL
                </label>
                <input
                  type="text"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="https://... or upload below"
                  className="w-full px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:border-[#B91C1C]"
                />
              </div>
              <div className="flex-1 min-w-[140px]">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Alt Description
                </label>
                <input
                  type="text"
                  value={imageAltInput}
                  onChange={(e) => setImageAltInput(e.target.value)}
                  placeholder="e.g. Yokohama Port Ro-Ro loading"
                  className="w-full px-2.5 py-1.5 bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:border-[#B91C1C]"
                />
              </div>
              <button
                type="button"
                onClick={() => insertImageIntoEditor(imageUrlInput, imageAltInput)}
                className="px-3 py-1.5 font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded cursor-pointer"
              >
                Insert URL
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{imageUploading ? 'Uploading...' : 'Upload Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={imageUploading}
                  onChange={handleImageFileUpload}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowImagePopover(false)}
                aria-label="Close media box"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {imageError && (
              <p className="text-[11px] font-semibold text-[#B91C1C]">{imageError}</p>
            )}
          </div>
        )}
      </div>

      {/* Editor Surface */}
      {mode === 'visual' ? (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Article Body Visual Editor"
          onInput={emitChangeFromDom}
          onBlur={emitChangeFromDom}
          onKeyUp={refreshToolbarState}
          onMouseUp={refreshToolbarState}
          onPaste={(e) => {
            const html = e.clipboardData?.getData('text/html');
            const text = e.clipboardData?.getData('text/plain') || '';
            if (html) {
              e.preventDefault();
              const clean = sanitizeRichHtml(html);
              document.execCommand('insertHTML', false, clean);
              emitChangeFromDom();
            } else if (text) {
              e.preventDefault();
              document.execCommand('insertText', false, text);
              emitChangeFromDom();
            }
          }}
          className={`w-full px-5 py-4 bg-white text-slate-800 text-[15px] leading-relaxed focus:outline-none overflow-y-auto ${
            isFullscreen ? 'flex-1 min-h-0' : 'min-h-[340px] max-h-[600px]'
          } [&_h1]:font-display [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-slate-950 [&_h1]:mt-4 [&_h1]:mb-2 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-slate-950 [&_h2]:mt-4 [&_h2]:mb-2 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-slate-900 [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h4]:font-display [&_h4]:text-base [&_h4]:font-bold [&_h4]:text-slate-900 [&_h4]:mt-2.5 [&_h4]:mb-1 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-3 [&_li]:mb-1 [&_blockquote]:p-3.5 [&_blockquote]:my-3 [&_blockquote]:bg-[#F8F9FA] [&_blockquote]:border [&_blockquote]:border-slate-200 [&_blockquote]:rounded-lg [&_blockquote]:text-slate-700 [&_a]:text-[#B91C1C] [&_a]:underline [&_hr]:my-4 [&_hr]:border-slate-200 [&_pre]:p-3 [&_pre]:my-3 [&_pre]:bg-slate-900 [&_pre]:text-slate-100 [&_pre]:rounded-lg [&_pre]:font-mono [&_pre]:text-xs [&_img]:max-w-full [&_img]:rounded-lg [&_img]:my-3 [&_table]:w-full [&_table]:border-collapse [&_table]:my-3 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-xs [&_th]:font-bold [&_td]:border [&_td]:border-slate-300 [&_td]:px-3 [&_td]:py-2 [&_td]:text-xs`}
        />
      ) : (
        <textarea
          aria-label="Article Body HTML Source"
          value={value}
          onChange={(e) => {
            lastEmittedRef.current = e.target.value;
            onChange(e.target.value);
          }}
          className={`w-full px-4 py-3 font-mono text-xs bg-[#F8F9FA] text-slate-900 focus:outline-none leading-relaxed ${
            isFullscreen ? 'flex-1 min-h-0' : 'min-h-[340px]'
          }`}
          placeholder="<p>Write clean HTML content...</p>"
        />
      )}

      {/* Bottom WordPress Footer Bar */}
      <div className="px-3.5 py-2 bg-[#F1F5F9] border-t border-slate-300 flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
        <span>Word count: {wordCount}</span>
        <span>~{estMinutes} min read</span>
      </div>
    </div>
  );
}
