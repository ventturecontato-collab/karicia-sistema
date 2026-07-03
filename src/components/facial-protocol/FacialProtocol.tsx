import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Syringe } from "lucide-react";
import FaceMapSVG from "./FaceMapSVG";
import ProductPalette from "./ProductPalette";
import PointDetailPanel from "./PointDetailPanel";
import ProductCatalogDialog from "./ProductCatalogDialog";
import {
  useFacialProtocols,
  useCreateFacialProtocol,
  useAddProtocolPoint,
  useUpdateProtocolPoint,
  useRemoveProtocolPoint,
} from "@/hooks/useFacialProtocol";
import { useAestheticProducts, useSeedDefaultProducts } from "@/hooks/useAestheticProducts";
import type { FaceViewType, AestheticProduct, FacialProtocolPoint } from "@/types/aesthetic";
import { PRODUCT_TYPES } from "@/types/aesthetic";

interface Props {
  patientId: string;
}

export default function FacialProtocol({ patientId }: Props) {
  const [faceView, setFaceView] = useState<FaceViewType>("front");
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<AestheticProduct | null>(null);
  const [dosage, setDosage] = useState(4);
  const [catalogOpen, setCatalogOpen] = useState(false);

  const { data: protocols = [], isLoading } = useFacialProtocols(patientId);
  const createProtocol = useCreateFacialProtocol();
  const addPoint = useAddProtocolPoint();
  const updatePoint = useUpdateProtocolPoint();
  const removePoint = useRemoveProtocolPoint();
  const { data: products = [] } = useAestheticProducts();
  const seedDefaults = useSeedDefaultProducts();

  // Use the most recent protocol, or null
  const protocol = protocols[0] || null;
  const points = protocol?.facial_protocol_points || [];
  const selectedPoint = points.find((p) => p.id === selectedPointId) || null;

  const handleMapClick = useCallback(
    (x: number, y: number) => {
      if (!protocol || !selectedProduct) return;

      addPoint.mutate({
        protocolId: protocol.id,
        xPosition: x,
        yPosition: y,
        faceView,
        productId: selectedProduct.id,
        productName: selectedProduct.name,
        dosage,
        unit: selectedProduct.default_unit,
      });
    },
    [protocol, selectedProduct, dosage, faceView, addPoint]
  );

  const handlePointClick = useCallback((pointId: string) => {
    setSelectedPointId((prev) => (prev === pointId ? null : pointId));
  }, []);

  const handleUpdatePoint = useCallback(
    (updates: Partial<FacialProtocolPoint>) => {
      if (!selectedPoint || !protocol) return;
      updatePoint.mutate({ id: selectedPoint.id, protocolId: protocol.id, ...updates });
    },
    [selectedPoint, protocol, updatePoint]
  );

  const handleRemovePoint = useCallback(() => {
    if (!selectedPoint || !protocol) return;
    removePoint.mutate(
      {
        id: selectedPoint.id,
        protocolId: protocol.id,
        pointData: selectedPoint as unknown as Record<string, unknown>,
      },
      { onSuccess: () => setSelectedPointId(null) }
    );
  }, [selectedPoint, protocol, removePoint]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!protocol) {
    return (
      <div className="text-center py-12 space-y-3">
        <Syringe className="h-8 w-8 mx-auto text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Nenhum protocolo facial encontrado para este paciente.</p>
        <Button
          onClick={() => {
            createProtocol.mutate({ patientId });
            // Seed products if empty
            if (products.length === 0) seedDefaults.mutate();
          }}
          disabled={createProtocol.isPending}
        >
          {createProtocol.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Criar Protocolo Facial
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border bg-card">
        <div className="flex items-center gap-3">
          {/* View switcher */}
          <Tabs value={faceView} onValueChange={(v) => { setFaceView(v as FaceViewType); setSelectedPointId(null); }}>
            <TabsList className="h-8">
              <TabsTrigger value="front" className="text-xs h-6 px-2">Frontal</TabsTrigger>
              <TabsTrigger value="left_profile" className="text-xs h-6 px-2">Perfil E</TabsTrigger>
              <TabsTrigger value="right_profile" className="text-xs h-6 px-2">Perfil D</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Totals */}
        <div className="flex items-center gap-2">
          {protocol.total_units > 0 && (
            <Badge variant="secondary" className="text-xs gap-1">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: PRODUCT_TYPES.toxina.color }} />
              {protocol.total_units}U toxina
            </Badge>
          )}
          {protocol.total_ml > 0 && (
            <Badge variant="secondary" className="text-xs gap-1">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: PRODUCT_TYPES.preenchedor.color }} />
              {protocol.total_ml.toFixed(1)}mL
            </Badge>
          )}
          <Badge variant="outline" className="text-xs">
            {points.length} ponto{points.length !== 1 ? "s" : ""}
          </Badge>
        </div>
      </div>

      {/* Hint if no product selected */}
      {!selectedProduct && products.length > 0 && (
        <div className="px-3 py-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg">
          <p className="text-xs text-amber-700 dark:text-amber-300">
            Selecione um produto na paleta a direita antes de clicar no mapa facial.
          </p>
        </div>
      )}

      {/* Main layout */}
      <div className="grid gap-4 lg:grid-cols-[1fr_200px]">
        <div className="space-y-4">
          {/* Face map */}
          <div className="rounded-lg border bg-card p-4">
            <FaceMapSVG
              faceView={faceView}
              points={points}
              products={products}
              selectedPointId={selectedPointId}
              onMapClick={handleMapClick}
              onPointClick={handlePointClick}
            />
          </div>

          {/* Point detail panel */}
          <PointDetailPanel
            point={selectedPoint}
            products={products}
            onUpdate={handleUpdatePoint}
            onRemove={handleRemovePoint}
          />
        </div>

        {/* Product palette - desktop */}
        <div className="rounded-lg border bg-card p-3 h-fit max-h-[70vh] overflow-y-auto hidden lg:block">
          <ProductPalette
            products={products}
            selectedProductId={selectedProduct?.id || null}
            dosage={dosage}
            onProductSelect={setSelectedProduct}
            onDosageChange={setDosage}
            onManageProducts={() => setCatalogOpen(true)}
          />
        </div>
      </div>

      {/* Product palette - mobile */}
      <div className="lg:hidden rounded-lg border bg-card p-3">
        <ProductPalette
          products={products}
          selectedProductId={selectedProduct?.id || null}
          dosage={dosage}
          onProductSelect={setSelectedProduct}
          onDosageChange={setDosage}
          onManageProducts={() => setCatalogOpen(true)}
        />
      </div>

      {/* Product catalog dialog */}
      <ProductCatalogDialog
        open={catalogOpen}
        onOpenChange={setCatalogOpen}
        products={products}
      />
    </div>
  );
}
