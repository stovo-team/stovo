import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Crop as CropIcon, Eraser, Pencil, RotateCw, Sliders, Trash2, Undo2 } from "lucide-react";
import type { PendingLocalAttachment } from "../features/chats/shared/types";
import { DESIGN_COLOR_VALUES } from "../design-system/palette";
import { buildPhotoFilter, PHOTO_EDITOR_FEATURES } from "./PhotoEditor";
import { useStrings } from "../i18n/LanguageContext";
import { PopupBackdrop, PopupCloseButton } from "./ui/Popup";

interface Stroke {
  color: string;
  width: number;
  points: { x: number; y: number }[]; // normalized [0..1]
  isEraser?: boolean;
}

function pointToSegmentDistance(point: { x: number; y: number }, start: { x: number; y: number }, end: { x: number; y: number }) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
}

function segmentsIntersect(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }) {
  const cross = (p: { x: number; y: number }, q: { x: number; y: number }, r: { x: number; y: number }) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  const onSegment = (p: { x: number; y: number }, q: { x: number; y: number }, r: { x: number; y: number }) =>
    q.x >= Math.min(p.x, r.x) && q.x <= Math.max(p.x, r.x)
    && q.y >= Math.min(p.y, r.y) && q.y <= Math.max(p.y, r.y);
  if (abC === 0 && onSegment(a, c, b)) return true;
  if (abD === 0 && onSegment(a, d, b)) return true;
  if (cdA === 0 && onSegment(c, a, d)) return true;
  if (cdB === 0 && onSegment(c, b, d)) return true;
  return ((abC < 0 && abD > 0) || (abC > 0 && abD < 0))
    && ((cdA < 0 && cdB > 0) || (cdA > 0 && cdB < 0));
}

function eraserTouchesStroke(eraser: Stroke, stroke: Stroke, width: number, height: number) {
  const eraserPoints = eraser.points.map(({ x, y }) => ({ x: x * width, y: y * height }));
  const strokePoints = stroke.points.map(({ x, y }) => ({ x: x * width, y: y * height }));
  const radius = ((eraser.width + stroke.width) / 100) * width / 2;

  for (let eraserIndex = 0; eraserIndex < eraserPoints.length; eraserIndex++) {
    const eraserStart = eraserPoints[eraserIndex];
    const eraserEnd = eraserPoints[eraserIndex + 1] ?? eraserStart;
    for (let strokeIndex = 0; strokeIndex < strokePoints.length; strokeIndex++) {
      const strokeStart = strokePoints[strokeIndex];
      const strokeEnd = strokePoints[strokeIndex + 1] ?? strokeStart;
      if (segmentsIntersect(eraserStart, eraserEnd, strokeStart, strokeEnd)
        || pointToSegmentDistance(eraserStart, strokeStart, strokeEnd) <= radius
        || pointToSegmentDistance(eraserEnd, strokeStart, strokeEnd) <= radius
        || pointToSegmentDistance(strokeStart, eraserStart, eraserEnd) <= radius
        || pointToSegmentDistance(strokeEnd, eraserStart, eraserEnd) <= radius) return true;
    }
  }
  return false;
}

interface CropRect {
  x: number; // 0..100 percentage
  y: number; // 0..100 percentage
  width: number; // 0..100 percentage
  height: number; // 0..100 percentage
}

interface ImageEditorModalProps {
  pending: PendingLocalAttachment;
  onSave: (updatedFile: File) => void;
  onClose: () => void;
  isSelected?: boolean;
  onToggleSelect?: () => void;
}

const COLOR_PRESETS = DESIGN_COLOR_VALUES.imageEditor.presetColors;
export function ImageEditorModal({ pending, onSave, onClose, isSelected, onToggleSelect }: ImageEditorModalProps) {
  const strings = useStrings();
  const copy = strings.imageEditor;
  const penSizes = [
    { label: copy.fine, width: 2 },
    { label: copy.medium, width: 4 },
    { label: copy.bold, width: 8 }
  ];
  const editorFeatures = PHOTO_EDITOR_FEATURES.media;
  const [activeTab, setActiveTab] = useState<"adjust" | "crop" | "draw" | null>(null);

  // Adjustments
  const [brightness, setBrightness] = useState<number>(100); // 50 - 150
  const [contrast, setContrast] = useState<number>(100); // 50 - 150
  const [gamma, setGamma] = useState<number>(1.0); // 0.2 - 2.2

  // Crop
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, width: 100, height: 100 });
  const [previewUrl, setPreviewUrl] = useState(pending.previewUrl);
  const [dirty, setDirty] = useState(false);
  const cropDragRef = useRef<{ x: number; y: number; crop: CropRect; corner: string } | null>(null);
  const [selectedRatio, setSelectedRatio] = useState<string>("free");

  // Drawing
  const [drawTool, setDrawTool] = useState<"pen" | "eraser">("pen");
  const [drawColor, setDrawColor] = useState<string>(DESIGN_COLOR_VALUES.imageEditor.defaultStroke);
  const [drawWidth, setDrawWidth] = useState<number>(4);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const currentStrokeRef = useRef<Stroke | null>(null);

  // Image reference & state
  const [imgElement, setImgElement] = useState<HTMLImageElement | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Load image element
  useEffect(() => {
    if (!previewUrl) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setImgElement(img);
    img.src = previewUrl;
  }, [previewUrl]);

  const rotateImage = () => {
    if (!imgElement) return;
    const canvas = document.createElement("canvas");
    canvas.width = imgElement.naturalHeight || imgElement.height;
    canvas.height = imgElement.naturalWidth || imgElement.width;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.translate(canvas.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(imgElement, 0, 0);
    setPreviewUrl(canvas.toDataURL("image/png"));
    setCrop({ x: 100 - crop.y - crop.height, y: crop.x, width: crop.height, height: crop.width });
    setStrokes((items) => items.map((stroke) => ({ ...stroke, points: stroke.points.map(({ x, y }) => ({ x: 1 - y, y: x })) })));
    setSelectedRatio("free");
    setDirty(true);
  };

  const moveCrop = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = cropDragRef.current;
    const bounds = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!drag || !bounds || !bounds.width || !bounds.height) return;
    const dx = (event.clientX - drag.x) / bounds.width * 100;
    const dy = (event.clientY - drag.y) / bounds.height * 100;
    const { crop: initial, corner } = drag;
    if (corner === "move") {
      setCrop({ ...initial, x: Math.max(0, Math.min(100 - initial.width, initial.x + dx)), y: Math.max(0, Math.min(100 - initial.height, initial.y + dy)) });
    } else {
      const left = corner.includes("l") ? Math.max(0, Math.min(initial.x + initial.width - 10, initial.x + dx)) : initial.x;
      const right = corner.includes("r") ? Math.min(100, Math.max(initial.x + 10, initial.x + initial.width + dx)) : initial.x + initial.width;
      const top = corner.includes("t") ? Math.max(0, Math.min(initial.y + initial.height - 10, initial.y + dy)) : initial.y;
      const bottom = corner.includes("b") ? Math.min(100, Math.max(initial.y + 10, initial.y + initial.height + dy)) : initial.y + initial.height;
      setCrop({ x: left, y: top, width: right - left, height: bottom - top });
      setSelectedRatio("free");
    }
    setDirty(true);
  };

  // Aspect ratio handlers
  const applyAspectRatio = (ratio: string) => {
    setSelectedRatio(ratio);
    setDirty(true);
    if (ratio === "free") {
      setCrop({ x: 0, y: 0, width: 100, height: 100 });
      return;
    }

    if (!imgElement) return;
    const imgAspect = imgElement.width / imgElement.height;
    let targetAspect = 1.0;
    if (ratio === "1:1") targetAspect = 1.0;
    else if (ratio === "4:3") targetAspect = 4 / 3;
    else if (ratio === "16:9") targetAspect = 16 / 9;
    else if (ratio === "3:4") targetAspect = 3 / 4;
    else if (ratio === "9:16") targetAspect = 9 / 16;

    let newWidth = 100;
    let newHeight = 100;

    if (imgAspect > targetAspect) {
      // Image is wider than target ratio
      newWidth = (targetAspect / imgAspect) * 100;
    } else {
      // Image is taller than target ratio
      newHeight = (imgAspect / targetAspect) * 100;
    }

    const x = (100 - newWidth) / 2;
    const y = (100 - newHeight) / 2;
    setCrop({ x, y, width: newWidth, height: newHeight });
  };

  // Drawing mouse/touch handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTab !== "draw" || !drawCanvasRef.current) return;
    e.preventDefault();
    const rect = drawCanvasRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));

    setDirty(true);
    setIsDrawing(true);
    const newStroke: Stroke = {
      color: drawTool === "eraser" ? "transparent" : drawColor,
      width: drawWidth,
      points: [{ x, y }],
      isEraser: drawTool === "eraser"
    };
    currentStrokeRef.current = newStroke;
    if (!newStroke.isEraser) setStrokes((prev) => [...prev, newStroke]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || activeTab !== "draw" || !drawCanvasRef.current || !currentStrokeRef.current) return;
    e.preventDefault();
    const rect = drawCanvasRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));

    const currentStroke = currentStrokeRef.current;
    currentStroke.points.push({ x, y });
    if (currentStroke.isEraser) return;
    const strokeSnapshot: Stroke = { ...currentStroke, points: [...currentStroke.points] };
    // Trigger re-render of canvas
    setStrokes((prev) => [...prev.slice(0, -1), strokeSnapshot]);
  };

  const handlePointerUp = () => {
    const eraserStroke = currentStrokeRef.current;
    if (eraserStroke?.isEraser && drawCanvasRef.current) {
      const { width, height } = drawCanvasRef.current;
      setStrokes((items) => items.filter((stroke) => !eraserTouchesStroke(eraserStroke, stroke, width, height)));
      setDirty(true);
    }
    setIsDrawing(false);
    currentStrokeRef.current = null;
  };

  // Render drawing canvas overlay
  useEffect(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    strokes.forEach((stroke) => {
      if (!stroke?.points?.length) return;
      ctx.save();
      if (stroke.isEraser) {
        ctx.globalCompositeOperation = "destination-out";
        ctx.strokeStyle = DESIGN_COLOR_VALUES.imageEditor.eraserStroke;
      } else {
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = stroke.color;
      }
      ctx.beginPath();
      ctx.lineWidth = (stroke.width / 100) * canvas.width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const p0 = stroke.points[0];
      ctx.moveTo(p0.x * canvas.width, p0.y * canvas.height);

      for (let i = 1; i < stroke.points.length; i++) {
        const p = stroke.points[i];
        ctx.lineTo(p.x * canvas.width, p.y * canvas.height);
      }
      ctx.stroke();
      ctx.restore();
    });
  }, [strokes, imgElement]);

  // Save changes & process canvas export
  const handleSave = useCallback(async () => {
    if (!imgElement || isProcessing) return;
    setIsProcessing(true);

    try {
      // Source image dimensions
      const origW = imgElement.naturalWidth || imgElement.height;
      const origH = imgElement.naturalHeight || imgElement.height;

      // Calculate crop rect in pixels
      const cropX = Math.round((crop.x / 100) * origW);
      const cropY = Math.round((crop.y / 100) * origH);
      const cropW = Math.max(1, Math.round((crop.width / 100) * origW));
      const cropH = Math.max(1, Math.round((crop.height / 100) * origH));

      // Offscreen canvas for processing
      const canvas = document.createElement("canvas");
      canvas.width = cropW;
      canvas.height = cropH;
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        throw new Error("Could not get 2d context");
      }

      // Step 1: Draw base image (cropped area) with Brightness and Contrast
      ctx.filter = buildPhotoFilter({ brightness, contrast, gamma });
      ctx.drawImage(imgElement, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
      ctx.filter = "none";

      // Step 2: Apply Gamma Correction if gamma !== 1.0
      if (Math.abs(gamma - 1.0) > 0.01) {
        const imgData = ctx.getImageData(0, 0, cropW, cropH);
        const data = imgData.data;
        const gammaCorrection = 1 / gamma;
        for (let i = 0; i < data.length; i += 4) {
          data[i] = Math.min(255, Math.max(0, Math.round(Math.pow(data[i] / 255, gammaCorrection) * 255)));
          data[i + 1] = Math.min(255, Math.max(0, Math.round(Math.pow(data[i + 1] / 255, gammaCorrection) * 255)));
          data[i + 2] = Math.min(255, Math.max(0, Math.round(Math.pow(data[i + 2] / 255, gammaCorrection) * 255)));
        }
        ctx.putImageData(imgData, 0, 0);
      }

      // Step 3: Draw annotation strokes onto transparent canvas, then composite onto base image
      const strokeCanvas = document.createElement("canvas");
      strokeCanvas.width = cropW;
      strokeCanvas.height = cropH;
      const strokeCtx = strokeCanvas.getContext("2d");
      if (strokeCtx) {
        strokes.forEach((stroke) => {
          if (!stroke?.points?.length) return;
          strokeCtx.save();
          if (stroke.isEraser) {
            strokeCtx.globalCompositeOperation = "destination-out";
            strokeCtx.strokeStyle = DESIGN_COLOR_VALUES.imageEditor.eraserStroke;
          } else {
            strokeCtx.globalCompositeOperation = "source-over";
            strokeCtx.strokeStyle = stroke.color;
          }
          strokeCtx.beginPath();
          // Stroke width relative to uncropped canvas width
          strokeCtx.lineWidth = (stroke.width / 100) * origW;
          strokeCtx.lineCap = "round";
          strokeCtx.lineJoin = "round";

          const mapPoint = (pt: { x: number; y: number }) => {
            const px = pt.x * origW;
            const py = pt.y * origH;
            return {
              x: px - cropX,
              y: py - cropY
            };
          };

          const p0 = mapPoint(stroke.points[0]);
          strokeCtx.moveTo(p0.x, p0.y);

          for (let i = 1; i < stroke.points.length; i++) {
            const p = mapPoint(stroke.points[i]);
            strokeCtx.lineTo(p.x, p.y);
          }
          strokeCtx.stroke();
          strokeCtx.restore();
        });
        ctx.drawImage(strokeCanvas, 0, 0);
      }

      // Step 4: Export blob & create File
      const mimeType = pending.file.type || "image/png";
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), mimeType, 0.92)
      );

      if (blob) {
        const editedFile = new File([blob], pending.file.name, {
          type: mimeType,
          lastModified: Date.now()
        });
        onSave(editedFile);
      }
    } catch (err) {
      console.error("Failed to edit image", err);
    } finally {
      setIsProcessing(false);
    }
  }, [brightness, contrast, crop, gamma, imgElement, isProcessing, onSave, pending.file, strokes]);

  return createPortal(
    <PopupBackdrop className="image-editor-backdrop">
      <div className="image-editor-modal" role="dialog" aria-modal="true" aria-label={copy.editImage}>
        {/* Header */}
        <header className="image-editor-header">
          {onToggleSelect ? (
            <button
              type="button"
              className={`media-tile-checkbox image-editor-select-btn ${isSelected ? "checked" : ""}`}
              onClick={onToggleSelect}
              aria-label={isSelected ? (strings.attachments.picker?.deselectItem?.(pending.file.name) ?? `Deselect ${pending.file.name}`) : (strings.attachments.picker?.selectItem?.(pending.file.name) ?? `Select ${pending.file.name}`)}
              aria-pressed={isSelected}
            >
              {isSelected && <Check size={14} strokeWidth={3} />}
            </button>
          ) : (
            <div className="image-editor-title">
              <span className="ms-icon" aria-hidden="true">edit</span>
              <h3>{copy.title}</h3>
            </div>
          )}
          <div className="image-editor-header-actions">
            <PopupCloseButton
              className="image-editor-close-btn"
              onClick={() => { if (dirty) void handleSave(); else onClose(); }}
              ariaLabel={copy.close}
            />
          </div>
        </header>

        {/* Stage / Preview */}
        <div className={`image-editor-stage${activeTab === "crop" ? " is-cropping" : ""}`} ref={previewContainerRef}>
          {previewUrl ? (
            <div className="image-editor-preview-wrapper">
              <img
                src={previewUrl}
                alt={copy.preview}
                className="image-editor-base-img"
                style={{
                  filter: buildPhotoFilter({ brightness, contrast, gamma }),
                  clipPath: activeTab === "crop" ? undefined : `inset(${crop.y}% ${100 - (crop.x + crop.width)}% ${100 - (crop.y + crop.height)}% ${crop.x}%)`
                }}
              />
              {/* Drawing canvas overlay */}
              <canvas
                ref={drawCanvasRef}
                width={imgElement?.naturalWidth || 800}
                height={imgElement?.naturalHeight || 600}
                className={`image-editor-draw-canvas${activeTab === "draw" ? " is-active" : ""}`}
                style={{
                  clipPath: activeTab === "crop" ? undefined : `inset(${crop.y}% ${100 - (crop.x + crop.width)}% ${100 - (crop.y + crop.height)}% ${crop.x}%)`
                }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
              />
              {/* Crop guide overlay when crop tab is active */}
              {activeTab === "crop" && (
                <div
                  className="image-editor-crop-overlay"
                  onPointerDown={(event) => {
                    cropDragRef.current = { x: event.clientX, y: event.clientY, crop, corner: (event.target as HTMLElement).dataset.corner || "move" };
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={moveCrop}
                  onPointerUp={() => { cropDragRef.current = null; }}
                  onPointerCancel={() => { cropDragRef.current = null; }}
                  style={{
                    left: `${crop.x}%`,
                    top: `${crop.y}%`,
                    width: `${crop.width}%`,
                    height: `${crop.height}%`
                  }}
                >
                  <div className="crop-corner crop-corner--tl" data-corner="tl" />
                  <div className="crop-corner crop-corner--tr" data-corner="tr" />
                  <div className="crop-corner crop-corner--bl" data-corner="bl" />
                  <div className="crop-corner crop-corner--br" data-corner="br" />
                </div>
              )}
            </div>
          ) : (
            <div className="image-editor-empty">{copy.noPreview}</div>
          )}
        </div>

        {/* Navigation Tabs */}
        <nav className="image-editor-tabs">
          <button
            type="button"
            className={`image-editor-tab${activeTab === "adjust" ? " is-active" : ""}`}
            aria-label={copy.adjust}
            onClick={() => setActiveTab((tab) => tab === "adjust" ? null : "adjust")}
          >
            <Sliders size={18} />
          </button>
          <button
            type="button"
            className={`image-editor-tab${activeTab === "crop" ? " is-active" : ""}`}
            aria-label={copy.crop}
            onClick={() => setActiveTab((tab) => tab === "crop" ? null : "crop")}
          >
            <CropIcon size={18} />
          </button>
          {editorFeatures.drawing && <button
            type="button"
            className={`image-editor-tab${activeTab === "draw" ? " is-active" : ""}`}
            aria-label={copy.draw}
            onClick={() => setActiveTab((tab) => tab === "draw" ? null : "draw")}
          >
            <Pencil size={18} />
          </button>}
        </nav>

        {/* Tab Controls Panel */}
        {activeTab && <div className="image-editor-controls">
          {activeTab === "adjust" && (
            <div className="image-editor-controls-grid">
              <div className="image-editor-control-item">
                <div className="control-label">
                  <span>{copy.brightness}</span>
                  <strong>{brightness}%</strong>
                </div>
                <input
                  type="range"
                  min="50"
                  max="150"
                  value={brightness}
                  onChange={(e) => { setDirty(true); setBrightness(Number(e.target.value)); }}
                />
              </div>

              <div className="image-editor-control-item">
                <div className="control-label">
                  <span>{copy.contrast}</span>
                  <strong>{contrast}%</strong>
                </div>
                <input
                  type="range"
                  min="50"
                  max="150"
                  value={contrast}
                  onChange={(e) => { setDirty(true); setContrast(Number(e.target.value)); }}
                />
              </div>

              <div className="image-editor-control-item">
                <div className="control-label">
                  <span>{copy.gamma}</span>
                  <strong>{gamma.toFixed(2)}</strong>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="2.2"
                  step="0.05"
                  value={gamma}
                  onChange={(e) => { setDirty(true); setGamma(Number(e.target.value)); }}
                />
              </div>
            </div>
          )}

          {activeTab === "crop" && (
            <div className="image-editor-crop-controls">
              <div className="crop-ratios">
                <span className="control-section-label">{copy.aspectRatio}</span>
                {["free", "1:1", "4:3", "3:4", "16:9", "9:16"].map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`crop-ratio-btn${selectedRatio === r ? " is-active" : ""}`}
                    onClick={() => applyAspectRatio(r)}
                  >
                    {r.toUpperCase()}
                  </button>
                ))}
              </div>

              <button type="button" className="image-editor-tab image-editor-rotate" onClick={rotateImage} aria-label={strings.avatarEditor.rotate} title={strings.avatarEditor.rotate}>
                <RotateCw size={18} />
              </button>
            </div>
          )}

          {editorFeatures.drawing && activeTab === "draw" && (
            <div className="image-editor-draw-controls">
              <div className="draw-tool-selector" role="group" aria-label={copy.mode}>
                <button
                  type="button"
                  className={`draw-tool-option${drawTool === "pen" ? " is-active" : ""}`}
                  onClick={() => setDrawTool("pen")}
                  aria-pressed={drawTool === "pen"}
                >
                  <Pencil size={15} />
                  <span>{copy.penMode}</span>
                </button>
                <button
                  type="button"
                  className={`draw-tool-option${drawTool === "eraser" ? " is-active" : ""}`}
                  onClick={() => setDrawTool("eraser")}
                  aria-pressed={drawTool === "eraser"}
                >
                  <Eraser size={15} />
                  <span>{copy.eraser}</span>
                </button>
              </div>

              {drawTool === "pen" && (
                <div className="draw-colors">
                  <span className="control-section-label">{copy.color}</span>
                  <div className="color-palette">
                    {COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`color-swatch${drawColor === hex ? " is-active" : ""}`}
                        style={{ backgroundColor: hex }}
                        onClick={() => setDrawColor(hex)}
                        aria-label={copy.selectColor(hex)}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="draw-settings">
                <div className="draw-pen-selector" role="group" aria-label={copy.penSize}>
                  <span className="control-section-label">{drawTool === "eraser" ? copy.eraser : copy.pen}</span>
                  {penSizes.map((pen) => (
                    <button
                      key={pen.label}
                      type="button"
                      className={`draw-pen-option${drawWidth === pen.width ? " is-active" : ""}`}
                      onClick={() => setDrawWidth(pen.width)}
                      aria-pressed={drawWidth === pen.width}
                    >
                      <span className="draw-pen-sample" style={{ height: pen.width }} aria-hidden="true" />
                      {pen.label}
                    </button>
                  ))}
                </div>
                <div className="image-editor-control-item">
                  <div className="control-label">
                    <span>{copy.brushSize}</span>
                    <strong>{drawWidth}px</strong>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="20"
                    value={drawWidth}
                    onChange={(e) => setDrawWidth(Number(e.target.value))}
                  />
                </div>

                <div className="draw-actions">
                  <button
                    type="button"
                    className="image-editor-btn-secondary draw-undo-btn"
                    disabled={strokes.length === 0}
                    onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                  >
                    <Undo2 size={16} />
                    <span>{copy.undoStroke}</span>
                  </button>
                  <button
                    type="button"
                    className="image-editor-btn-secondary draw-clear-btn"
                    disabled={strokes.length === 0}
                    onClick={() => { setStrokes([]); setDirty(true); }}
                    aria-label={copy.clearDrawing}
                    title={copy.clearDrawing}
                  >
                    <Trash2 size={16} />
                    <span>{copy.clearDrawing}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>}


      </div>
    </PopupBackdrop>,
    document.body
  );
}
