import { useCallback, useMemo } from "react";
import type { FacialProtocolPoint, FaceViewType, AestheticProduct } from "@/types/aesthetic";
import { PRODUCT_TYPES } from "@/types/aesthetic";

interface Props {
  faceView: FaceViewType;
  points: FacialProtocolPoint[];
  products: AestheticProduct[];
  selectedPointId: string | null;
  onMapClick: (x: number, y: number) => void;
  onPointClick: (pointId: string) => void;
}

const VIEWBOX = { width: 300, height: 400 };

// Facial zones as semi-transparent overlay polygons
const ZONES_FRONT = [
  { id: "frontalis", label: "Testa", path: "M 95,50 Q 150,20 205,50 L 205,95 Q 150,80 95,95 Z", center: { x: 150, y: 65 } },
  { id: "glabela", label: "Glabela", path: "M 125,95 L 175,95 L 175,120 L 125,120 Z", center: { x: 150, y: 107 } },
  { id: "periorbital", label: "Periorbital", path: "M 95,95 Q 120,105 125,120 L 95,130 Z M 205,95 Q 180,105 175,120 L 205,130 Z", center: { x: 150, y: 112 } },
  { id: "temporal", label: "Temporal", path: "M 75,60 L 95,50 L 95,120 L 75,110 Z M 225,60 L 205,50 L 205,120 L 225,110 Z", center: { x: 75, y: 85 } },
  { id: "nariz", label: "Nariz", path: "M 135,120 L 165,120 L 170,175 L 130,175 Z", center: { x: 150, y: 148 } },
  { id: "malar", label: "Malar", path: "M 75,130 L 125,125 L 120,175 L 80,170 Z M 225,130 L 175,125 L 180,175 L 220,170 Z", center: { x: 95, y: 150 } },
  { id: "nasolabial", label: "Nasolabial", path: "M 120,175 L 130,175 L 128,210 L 118,210 Z M 180,175 L 170,175 L 172,210 L 182,210 Z", center: { x: 125, y: 193 } },
  { id: "labio_superior", label: "Labio Sup.", path: "M 118,210 Q 150,200 182,210 L 180,225 Q 150,220 120,225 Z", center: { x: 150, y: 215 } },
  { id: "labio_inferior", label: "Labio Inf.", path: "M 120,225 Q 150,220 180,225 L 178,245 Q 150,250 122,245 Z", center: { x: 150, y: 237 } },
  { id: "comissura", label: "Comissura", path: "M 110,210 L 120,210 L 120,245 L 110,240 Z M 190,210 L 180,210 L 180,245 L 190,240 Z", center: { x: 110, y: 225 } },
  { id: "mento", label: "Mento", path: "M 122,245 Q 150,250 178,245 L 180,285 Q 150,295 120,285 Z", center: { x: 150, y: 268 } },
  { id: "mandibula", label: "Mandibula", path: "M 80,170 L 120,175 L 118,245 L 120,285 Q 90,275 75,250 Z M 220,170 L 180,175 L 182,245 L 180,285 Q 210,275 225,250 Z", center: { x: 80, y: 225 } },
  { id: "masseter", label: "Masseter", path: "M 75,170 L 95,175 Q 85,220 75,250 Z M 225,170 L 205,175 Q 215,220 225,250 Z", center: { x: 82, y: 210 } },
  { id: "papada", label: "Papada", path: "M 120,285 Q 150,295 180,285 L 175,330 Q 150,340 125,330 Z", center: { x: 150, y: 310 } },
];

// Face outline SVG path
const FACE_OUTLINE_FRONT = "M 150,30 Q 80,35 70,100 Q 60,170 75,250 Q 90,300 120,310 Q 150,320 180,310 Q 210,300 225,250 Q 240,170 230,100 Q 220,35 150,30 Z";
const EYES_FRONT = "M 105,120 Q 115,110 130,120 Q 115,128 105,120 Z M 170,120 Q 180,110 195,120 Q 180,128 170,120 Z";
const NOSE_FRONT = "M 150,130 L 140,170 Q 150,175 160,170 Z";
const MOUTH_FRONT = "M 125,220 Q 150,235 175,220";
const EYEBROWS_FRONT = "M 100,105 Q 115,95 135,105 M 165,105 Q 185,95 200,105";

// Profile outlines
const FACE_OUTLINE_PROFILE = "M 120,30 Q 80,40 70,100 Q 60,160 75,220 L 85,260 Q 100,290 130,310 L 150,300 Q 170,280 180,250 L 185,200 Q 190,160 185,120 Q 180,60 150,35 Z";
const EYE_PROFILE = "M 125,115 Q 140,108 155,115 Q 140,120 125,115 Z";
const NOSE_PROFILE = "M 155,115 Q 170,140 165,165 L 140,170 Z";
const MOUTH_PROFILE = "M 130,215 Q 150,225 155,218";
const EYEBROW_PROFILE = "M 120,100 Q 135,90 155,100";

export default function FaceMapSVG({ faceView, points, products, selectedPointId, onMapClick, onPointClick }: Props) {
  const isProfile = faceView !== "front";
  const isMirrored = faceView === "right_profile";

  const filteredPoints = useMemo(() => points.filter((p) => p.face_view === faceView), [points, faceView]);

  const handleClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      const svg = e.currentTarget;
      const rect = svg.getBoundingClientRect();
      let x = ((e.clientX - rect.left) / rect.width) * VIEWBOX.width;
      const y = ((e.clientY - rect.top) / rect.height) * VIEWBOX.height;
      // Mirror x coordinate for right profile so points align with the mirrored face
      if (isMirrored) x = VIEWBOX.width - x;
      onMapClick(x, y);
    },
    [onMapClick, isMirrored]
  );

  return (
    <svg
      viewBox={`0 0 ${VIEWBOX.width} ${VIEWBOX.height}`}
      className="w-full max-w-[340px] mx-auto cursor-crosshair select-none"
      style={{ aspectRatio: `${VIEWBOX.width}/${VIEWBOX.height}` }}
      onClick={handleClick}
    >
      {/* Background */}
      <rect width={VIEWBOX.width} height={VIEWBOX.height} fill="#fafafa" rx="8" />

      <g transform={isMirrored ? `translate(${VIEWBOX.width}, 0) scale(-1, 1)` : ""}>
        {/* Facial zones (hover highlights) */}
        {!isProfile &&
          ZONES_FRONT.map((zone) => (
            <g key={zone.id}>
              <path
                d={zone.path}
                fill="transparent"
                stroke="transparent"
                className="hover:fill-primary/10 hover:stroke-primary/30 transition-colors"
                strokeWidth="1"
              />
            </g>
          ))}

        {/* Face outline */}
        <path
          d={isProfile ? FACE_OUTLINE_PROFILE : FACE_OUTLINE_FRONT}
          fill="none"
          stroke="#d4d4d8"
          strokeWidth="1.5"
        />

        {/* Facial features */}
        {!isProfile ? (
          <>
            <path d={EYES_FRONT} fill="#d4d4d8" stroke="#a1a1aa" strokeWidth="0.5" />
            <path d={NOSE_FRONT} fill="none" stroke="#d4d4d8" strokeWidth="1" />
            <path d={MOUTH_FRONT} fill="none" stroke="#d4d4d8" strokeWidth="1.5" />
            <path d={EYEBROWS_FRONT} fill="none" stroke="#a1a1aa" strokeWidth="1.5" />
          </>
        ) : (
          <>
            <path d={EYE_PROFILE} fill="#d4d4d8" stroke="#a1a1aa" strokeWidth="0.5" />
            <path d={NOSE_PROFILE} fill="none" stroke="#d4d4d8" strokeWidth="1" />
            <path d={MOUTH_PROFILE} fill="none" stroke="#d4d4d8" strokeWidth="1.5" />
            <path d={EYEBROW_PROFILE} fill="none" stroke="#a1a1aa" strokeWidth="1.5" />
          </>
        )}

        {/* Midline reference */}
        {!isProfile && (
          <line x1="150" y1="30" x2="150" y2="330" stroke="#e5e5e5" strokeWidth="0.5" strokeDasharray="4 4" />
        )}
      </g>

      {/* Injection points */}
      {filteredPoints.map((point) => {
        // Find product color from products prop or fallback by unit
        const product = products.find((p) => p.id === point.product_id);
        const pType = product?.type as keyof typeof PRODUCT_TYPES | undefined;
        const color = pType && PRODUCT_TYPES[pType] ? PRODUCT_TYPES[pType].color : "#6B7280";
        const isSelected = point.id === selectedPointId;
        // Mirror point x for right profile display
        const displayX = isMirrored ? VIEWBOX.width - point.x_position : point.x_position;
        const displayY = point.y_position;

        return (
          <g
            key={point.id}
            onClick={(e) => {
              e.stopPropagation();
              onPointClick(point.id);
            }}
            className="cursor-pointer"
          >
            {/* Outer ring for selected */}
            {isSelected && (
              <circle cx={displayX} cy={displayY} r="12" fill="none" stroke={color} strokeWidth="2" strokeDasharray="3 2" className="animate-pulse" />
            )}
            {/* Point dot */}
            <circle cx={displayX} cy={displayY} r="7" fill={color} stroke="white" strokeWidth="2" opacity="0.9" />
            {/* Dosage label */}
            <text
              x={displayX}
              y={displayY + 1}
              textAnchor="middle"
              dominantBaseline="central"
              fill="white"
              fontSize="7"
              fontWeight="bold"
              className="pointer-events-none"
            >
              {point.dosage}
            </text>
            {/* Product name tooltip */}
            <title>{`${point.product_name}: ${point.dosage}${point.unit}${point.zone ? ` (${point.zone})` : ""}`}</title>
          </g>
        );
      })}

      {/* View label */}
      <text x="150" y="385" textAnchor="middle" fill="#a1a1aa" fontSize="11">
        {faceView === "front" ? "Vista Frontal" : faceView === "left_profile" ? "Perfil Esquerdo" : "Perfil Direito"}
      </text>
    </svg>
  );
}
