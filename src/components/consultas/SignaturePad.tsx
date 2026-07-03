import { useRef, useEffect, useState, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { Eraser, Check, PenTool, Type, Upload, Info } from "lucide-react";
import { format } from "date-fns";

interface SignaturePadProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (signatureData: string, signatureType: string) => void;
  signerName?: string;
  signerDocument?: string;
  title?: string;
}

const FONTS = [
  { label: "Cursive 1", value: "cursive", css: "'Segoe Script', 'Bradley Hand', cursive" },
  { label: "Cursive 2", value: "fantasy", css: "'Brush Script MT', 'Lucida Handwriting', cursive" },
  { label: "Itálico", value: "serif-italic", css: "'Georgia', 'Times New Roman', serif" },
];

const SignaturePad = ({
  open,
  onOpenChange,
  onSave,
  signerName = "",
  signerDocument,
  title = "Assinatura Digital",
}: SignaturePadProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<string>("draw");
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawContent, setHasDrawContent] = useState(false);

  // Type mode
  const [typedName, setTypedName] = useState(signerName);
  const [selectedFont, setSelectedFont] = useState(FONTS[0].value);

  // Upload mode
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);

  // Legal
  const [accepted, setAccepted] = useState(false);

  const width = 500;
  const height = 200;

  const getCtx = () => canvasRef.current?.getContext("2d");

  const initCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "hsl(224, 40%, 10%)";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  useEffect(() => {
    if (open && mode === "draw") {
      setTimeout(initCanvas, 100);
    }
  }, [open, mode, initCanvas]);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ("touches" in e) {
      const touch = e.touches[0];
      return { x: (touch.clientX - rect.left) * scaleX, y: (touch.clientY - rect.top) * scaleY };
    }
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const ctx = getCtx();
    if (!ctx) return;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setIsDrawing(true);
    setHasDrawContent(true);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    if (!isDrawing) return;
    const ctx = getCtx();
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const endDraw = () => setIsDrawing(false);

  const clearCanvas = () => {
    initCanvas();
    setHasDrawContent(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert("Arquivo deve ter no máximo 2MB");
      return;
    }
    if (!file.type.startsWith("image/")) {
      alert("Apenas imagens PNG ou JPG");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setUploadedImage(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const getSignatureData = (): string | null => {
    if (mode === "draw") {
      if (!hasDrawContent) return null;
      return canvasRef.current?.toDataURL("image/png") || null;
    }
    if (mode === "type") {
      if (!typedName.trim()) return null;
      // Render typed name to canvas
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      const fontObj = FONTS.find((f) => f.value === selectedFont) || FONTS[0];
      ctx.font = `italic 36px ${fontObj.css}`;
      ctx.fillStyle = "#1a1a2e";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(typedName, width / 2, height / 2);
      return canvas.toDataURL("image/png");
    }
    if (mode === "upload") {
      return uploadedImage;
    }
    return null;
  };

  const canConfirm =
    accepted &&
    ((mode === "draw" && hasDrawContent) ||
      (mode === "type" && typedName.trim().length > 0) ||
      (mode === "upload" && !!uploadedImage));

  const handleConfirm = () => {
    const data = getSignatureData();
    if (!data) return;
    onSave(data, mode);
    onOpenChange(false);
    // Reset
    setHasDrawContent(false);
    setTypedName(signerName);
    setUploadedImage(null);
    setAccepted(false);
    setMode("draw");
  };

  const now = new Date();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PenTool className="h-5 w-5" />
            {title}
          </DialogTitle>
        </DialogHeader>

        <Tabs value={mode} onValueChange={setMode}>
          <TabsList className="w-full">
            <TabsTrigger value="draw" className="gap-1.5 flex-1">
              <PenTool className="h-3.5 w-3.5" />
              Desenhar
            </TabsTrigger>
            <TabsTrigger value="type" className="gap-1.5 flex-1">
              <Type className="h-3.5 w-3.5" />
              Digitar
            </TabsTrigger>
            <TabsTrigger value="upload" className="gap-1.5 flex-1">
              <Upload className="h-3.5 w-3.5" />
              Upload
            </TabsTrigger>
          </TabsList>

          {/* Draw */}
          <TabsContent value="draw" className="space-y-3">
            <p className="text-sm text-muted-foreground">Desenhe sua assinatura abaixo:</p>
            <div className="rounded-lg border-2 border-dashed border-border bg-white overflow-hidden">
              <canvas
                ref={canvasRef}
                width={width}
                height={height}
                className="w-full cursor-crosshair touch-none"
                onMouseDown={startDraw}
                onMouseMove={draw}
                onMouseUp={endDraw}
                onMouseLeave={endDraw}
                onTouchStart={startDraw}
                onTouchMove={draw}
                onTouchEnd={endDraw}
              />
            </div>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={clearCanvas}>
              <Eraser className="h-3.5 w-3.5" />
              Limpar
            </Button>
          </TabsContent>

          {/* Type */}
          <TabsContent value="type" className="space-y-3">
            <div className="space-y-2">
              <Label className="text-sm">Digite seu nome:</Label>
              <Input value={typedName} onChange={(e) => setTypedName(e.target.value)} placeholder="Seu nome completo" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm">Fonte:</Label>
              <div className="flex gap-2">
                {FONTS.map((f) => (
                  <Button
                    key={f.value}
                    variant={selectedFont === f.value ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedFont(f.value)}
                  >
                    {f.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="rounded-lg border-2 border-dashed border-border bg-white p-6 text-center">
              <p
                className="text-3xl italic"
                style={{
                  fontFamily: FONTS.find((f) => f.value === selectedFont)?.css || "cursive",
                  color: "#1a1a2e",
                }}
              >
                {typedName || "Preview"}
              </p>
            </div>
          </TabsContent>

          {/* Upload */}
          <TabsContent value="upload" className="space-y-3">
            <p className="text-sm text-muted-foreground">Envie uma imagem da sua assinatura (PNG, JPG, máx 2MB):</p>
            <div className="rounded-lg border-2 border-dashed border-border bg-muted/30 p-6 text-center">
              {uploadedImage ? (
                <div className="space-y-3">
                  <img src={uploadedImage} alt="Assinatura" className="max-h-28 mx-auto rounded" />
                  <Button variant="outline" size="sm" onClick={() => setUploadedImage(null)}>
                    Remover
                  </Button>
                </div>
              ) : (
                <label className="cursor-pointer space-y-2 block">
                  <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Clique para fazer upload</p>
                  <input type="file" className="hidden" accept="image/png,image/jpeg" onChange={handleFileUpload} />
                </label>
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Legal info */}
        <Card className="bg-muted/30">
          <CardContent className="p-3 space-y-2 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Info className="h-4 w-4 shrink-0" />
              <span className="font-medium">Informações da Assinatura</span>
            </div>
            <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
              {signerName && <p>Nome: {signerName}</p>}
              {signerDocument && <p>Documento: {signerDocument}</p>}
              <p>Data/Hora: {format(now, "dd/MM/yyyy HH:mm:ss")}</p>
              <p>Dispositivo: {navigator.userAgent.includes("Mobile") ? "Mobile" : "Desktop"}</p>
            </div>
            <div className="flex items-start gap-2 pt-1">
              <Checkbox
                id="legal-accept"
                checked={accepted}
                onCheckedChange={(v) => setAccepted(!!v)}
              />
              <Label htmlFor="legal-accept" className="text-xs font-normal leading-snug cursor-pointer">
                Declaro que esta é minha assinatura e possui validade legal
              </Label>
            </div>
          </CardContent>
        </Card>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button className="gap-1.5" onClick={handleConfirm} disabled={!canConfirm}>
            <Check className="h-4 w-4" />
            Confirmar Assinatura
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SignaturePad;
