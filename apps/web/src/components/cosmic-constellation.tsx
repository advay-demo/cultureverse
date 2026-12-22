"use client";

import { useEffect, useRef } from "react";
import type { GraphEdge, GraphNode } from "@cultureverse/types";

interface SimNode extends GraphNode {
  x: number;
  y: number;
  radius: number;
  hue: "cyan" | "amber" | "white";
}

interface StarMote {
  x: number;
  y: number;
  size: number;
  alpha: number;
  tint: "cyan" | "amber" | "white";
}

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function nodeHue(node: GraphNode): "cyan" | "amber" | "white" {
  if (node.isRoot) return "white";
  if (node.kind === "ALBUM" || node.kind === "TRACK" || node.kind === "ORGANIZATION") return "amber";
  if (node.kind === "MOVIE" || node.kind === "TV_SHOW" || node.kind === "MOVEMENT") return "cyan";
  return "white";
}

export function buildConstellationLayout(nodes: GraphNode[]): SimNode[] {
  const byDepth = new Map<number, GraphNode[]>();
  for (const node of nodes) {
    const bucket = byDepth.get(node.depth) ?? [];
    bucket.push(node);
    byDepth.set(node.depth, bucket);
  }

  const placed: SimNode[] = [];
  for (const [depth, list] of byDepth.entries()) {
    if (depth === 0) {
      for (const node of list) {
        placed.push({ ...node, x: 0, y: 0, radius: 13, hue: "white" });
      }
      continue;
    }
    const baseRadius = depth === 1 ? 185 : depth === 2 ? 335 : 465;
    list.forEach((node, idx) => {
      const rand = seededRand(hashString(node.slug));
      const angle = (idx / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2 + (rand() - 0.5) * 0.28;
      const jitter = (rand() - 0.5) * 65;
      const r = baseRadius + jitter;
      placed.push({
        ...node,
        x: Math.cos(angle) * r,
        y: Math.sin(angle) * r * 0.78, // slightly elliptical like Image 2 galaxy horizon
        radius: depth === 1 ? 9.5 : depth === 2 ? 7 : 5.5,
        hue: nodeHue(node),
      });
    });
  }

  // Light collision-avoidance pass so floating labels stay crisp & readable
  for (let iter = 0; iter < 12; iter++) {
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.1;
        const minDist = 112;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.25;
          const nx = dx / dist;
          const ny = dy / dist;
          if (!a.isRoot) {
            a.x -= nx * push;
            a.y -= ny * push * 0.75;
          }
          if (!b.isRoot) {
            b.x += nx * push;
            b.y += ny * push * 0.75;
          }
        }
      }
    }
  }

  return placed;
}

export interface CosmicConstellationProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onExpandNode?: (slug: string) => void;
  onSelectEdge?: (edgeId: string) => void;
  zoomCommand?: { token: number; action: "in" | "out" | "reset" };
  height?: string;
}

export function CosmicConstellation({
  nodes,
  edges,
  selectedNodeId,
  selectedEdgeId,
  onSelectNode,
  onExpandNode,
  onSelectEdge,
  zoomCommand,
  height = "100%",
}: CosmicConstellationProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SimNode[]>([]);
  const cameraRef = useRef({ x: 0, y: 0, zoom: 1 });
  const hoverIdRef = useRef<string | null>(null);
  const dragRef = useRef<{
    mode: "none" | "pan" | "node";
    nodeId: string | null;
    startX: number;
    startY: number;
    origCamX: number;
    origCamY: number;
    moved: boolean;
  }>({
    mode: "none",
    nodeId: null,
    startX: 0,
    startY: 0,
    origCamX: 0,
    origCamY: 0,
    moved: false,
  });
  const starsRef = useRef<StarMote[]>([]);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  // Initialize deterministic nebula star field once
  useEffect(() => {
    const rand = seededRand(19982000);
    const stars: StarMote[] = [];
    for (let i = 0; i < 420; i++) {
      const r = rand();
      stars.push({
        x: (rand() - 0.5) * 2200,
        y: (rand() - 0.5) * 1400,
        size: r > 0.94 ? 2.2 : r > 0.72 ? 1.4 : 0.85,
        alpha: 0.14 + rand() * 0.58,
        tint: r > 0.62 ? "cyan" : r > 0.34 ? "amber" : "white",
      });
    }
    starsRef.current = stars;
  }, []);

  // Re-layout & auto-fit camera whenever the graph dataset changes
  useEffect(() => {
    simRef.current = buildConstellationLayout(nodes);

    // Preload real artwork thumbnails for glowing hovered/selected/root orbs
    for (const n of nodes) {
      if (!n.artworkUrl || imageCacheRef.current.has(n.artworkUrl)) continue;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.referrerPolicy = "no-referrer";
      img.src = n.artworkUrl;
      imageCacheRef.current.set(n.artworkUrl, img);
    }

    const canvas = canvasRef.current;
    if (!canvas || simRef.current.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    let maxDistX = 240;
    let maxDistY = 200;
    for (const n of simRef.current) {
      maxDistX = Math.max(maxDistX, Math.abs(n.x) + 115);
      maxDistY = Math.max(maxDistY, Math.abs(n.y) + 95);
    }
    const fitX = (rect.width || 900) / (maxDistX * 2);
    const fitY = (rect.height || 580) / (maxDistY * 2);
    cameraRef.current = {
      x: 0,
      y: 0,
      zoom: Math.max(0.45, Math.min(1.18, Math.min(fitX, fitY))),
    };
  }, [nodes]);

  // Handle external zoom buttons
  useEffect(() => {
    if (!zoomCommand) return;
    if (zoomCommand.action === "in") {
      cameraRef.current.zoom = Math.min(2.6, cameraRef.current.zoom * 1.25);
    } else if (zoomCommand.action === "out") {
      cameraRef.current.zoom = Math.max(0.32, cameraRef.current.zoom / 1.25);
    } else {
      cameraRef.current = { x: 0, y: 0, zoom: 0.92 };
    }
  }, [zoomCommand]);

  // Main render loop (smooth glowing nebulae, filaments, crisp labels)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;

    const render = (time: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Deep cosmic obsidian background
      ctx.fillStyle = "#03060a";
      ctx.fillRect(0, 0, w, h);

      // 2. Layered cyan & amber nebula clouds (evoking Image 2)
      const cam = cameraRef.current;
      const cx = w / 2 + cam.x;
      const cy = h / 2 + cam.y;

      const drawNebula = (ox: number, oy: number, rad: number, inner: string, outer: string) => {
        const g = ctx.createRadialGradient(ox, oy, 10, ox, oy, rad);
        g.addColorStop(0, inner);
        g.addColorStop(0.55, outer);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, rad, 0, Math.PI * 2);
        ctx.fill();
      };

      drawNebula(
        cx - 190 * cam.zoom,
        cy - 60 * cam.zoom,
        Math.max(w, h) * 0.56,
        "rgba(20, 184, 166, 0.24)",
        "rgba(14, 116, 144, 0.08)",
      );
      drawNebula(
        cx + 150 * cam.zoom,
        cy - 110 * cam.zoom,
        Math.max(w, h) * 0.46,
        "rgba(245, 158, 11, 0.19)",
        "rgba(180, 83, 9, 0.06)",
      );
      drawNebula(
        cx - 40 * cam.zoom,
        cy + 140 * cam.zoom,
        Math.max(w, h) * 0.42,
        "rgba(56, 189, 248, 0.18)",
        "rgba(12, 74, 110, 0.06)",
      );

      // 3. Ambient star dust
      const t = time * 0.001;
      for (let i = 0; i < starsRef.current.length; i++) {
        const s = starsRef.current[i];
        const sx = cx + s.x * cam.zoom * 0.65;
        const sy = cy + s.y * cam.zoom * 0.65;
        if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;
        const twinkle = 0.72 + Math.sin(t * 1.1 + i * 1.7) * 0.28;
        ctx.fillStyle =
          s.tint === "cyan"
            ? `rgba(103, 232, 249, ${s.alpha * twinkle})`
            : s.tint === "amber"
              ? `rgba(251, 191, 36, ${s.alpha * twinkle})`
              : `rgba(244, 243, 239, ${s.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
        ctx.fill();
      }

      const simNodes = simRef.current;
      const byId = new Map(simNodes.map((n) => [n.id, n]));
      const activeId = hoverIdRef.current ?? selectedNodeId;

      // Neighbor lookup for spotlighting
      const neighbors = new Set<string>();
      if (activeId) {
        neighbors.add(activeId);
        for (const edge of edges) {
          if (edge.source === activeId) neighbors.add(edge.target);
          if (edge.target === activeId) neighbors.add(edge.source);
        }
      }

      // 4. Soft background constellation dust-web connecting nodes of similar hue
      ctx.save();
      for (let i = 0; i < simNodes.length; i++) {
        for (let j = i + 1; j < simNodes.length; j++) {
          const a = simNodes[i];
          const b = simNodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 230 && a.hue === b.hue) {
            ctx.strokeStyle =
              a.hue === "amber"
                ? "rgba(251, 191, 36, 0.08)"
                : "rgba(56, 189, 248, 0.08)";
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(cx + a.x * cam.zoom, cy + a.y * cam.zoom);
            ctx.lineTo(cx + b.x * cam.zoom, cy + b.y * cam.zoom);
            ctx.stroke();
          }
        }
      }
      ctx.restore();

      // 5. Real graph edges (luminous solid cyan = factual; dashed amber = inferred)
      for (const edge of edges) {
        const a = byId.get(edge.source);
        const b = byId.get(edge.target);
        if (!a || !b) continue;

        const x1 = cx + a.x * cam.zoom;
        const y1 = cy + a.y * cam.zoom;
        const x2 = cx + b.x * cam.zoom;
        const y2 = cy + b.y * cam.zoom;

        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const curveOffset = ((hashString(edge.id) % 40) - 20) * cam.zoom;
        const cpx = mx + curveOffset;
        const cpy = my - curveOffset * 0.7;

        const isConnected =
          !activeId || edge.source === activeId || edge.target === activeId || edge.id === selectedEdgeId;

        ctx.save();
        if (edge.isFactual) {
          ctx.strokeStyle = isConnected
            ? edge.id === selectedEdgeId
              ? "rgba(255, 255, 255, 0.96)"
              : "rgba(56, 189, 248, 0.68)"
            : "rgba(56, 189, 248, 0.14)";
          ctx.shadowColor = isConnected ? "rgba(56, 189, 248, 0.6)" : "transparent";
          ctx.shadowBlur = isConnected ? 9 : 0;
          ctx.lineWidth = edge.id === selectedEdgeId ? 2.6 : isConnected ? 1.55 : 0.7;
        } else {
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = isConnected
            ? edge.id === selectedEdgeId
              ? "rgba(255, 255, 255, 0.96)"
              : "rgba(245, 158, 11, 0.78)"
            : "rgba(245, 158, 11, 0.14)";
          ctx.shadowColor = isConnected ? "rgba(245, 158, 11, 0.55)" : "transparent";
          ctx.shadowBlur = isConnected ? 8 : 0;
          ctx.lineWidth = edge.id === selectedEdgeId ? 2.4 : isConnected ? 1.4 : 0.7;
        }

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(cpx, cpy, x2, y2);
        ctx.stroke();

        // Edge label on hovered/selected connections
        if (isConnected && (edge.id === selectedEdgeId || (activeId && cam.zoom >= 0.72))) {
          ctx.shadowBlur = 0;
          ctx.setLineDash([]);
          ctx.font = `500 9px "IBM Plex Mono", monospace`;
          ctx.fillStyle = edge.isFactual ? "rgba(186,230,253,0.9)" : "rgba(253,230,138,0.92)";
          ctx.textAlign = "center";
          ctx.fillText(edge.label.toUpperCase(), (x1 + 2 * cpx + x2) / 4, (y1 + 2 * cpy + y2) / 4 - 4);
        }
        ctx.restore();
      }

      // 6. Glowing node orbs, circular poster previews, and sharp floating labels
      for (const node of simNodes) {
        const nx = cx + node.x * cam.zoom;
        const ny = cy + node.y * cam.zoom;
        const isHighlighted = !activeId || neighbors.has(node.id);
        const isSelected = node.id === selectedNodeId || node.id === hoverIdRef.current;
        const r = Math.max(4, node.radius * Math.min(1.4, Math.max(0.75, cam.zoom))) * (isSelected ? 1.6 : 1);

        const glowColor =
          node.hue === "amber"
            ? "rgba(245, 158, 11, 0.9)"
            : node.hue === "cyan"
              ? "rgba(56, 189, 248, 0.95)"
              : "rgba(244, 243, 239, 0.95)";

        ctx.save();
        ctx.globalAlpha = isHighlighted ? 1 : 0.28;

        // Outer cosmic halo
        const halo = ctx.createRadialGradient(nx, ny, r * 0.2, nx, ny, r * 3.4);
        halo.addColorStop(0, glowColor.replace("0.9", "0.45").replace("0.95", "0.45"));
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(nx, ny, r * 3.4, 0, Math.PI * 2);
        ctx.fill();

        // Draw circular artwork inside root, selected, hovered, or zoomed-in nodes
        const cachedImg = node.artworkUrl ? imageCacheRef.current.get(node.artworkUrl) : null;
        const showArt =
          cachedImg &&
          cachedImg.complete &&
          cachedImg.naturalWidth > 0 &&
          (node.isRoot || isSelected || cam.zoom > 0.86);

        if (showArt) {
          const artR = Math.max(14, r * 1.45);
          ctx.save();
          ctx.beginPath();
          ctx.arc(nx, ny, artR, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(cachedImg, nx - artR, ny - artR, artR * 2, artR * 2);
          ctx.restore();
          ctx.strokeStyle = isSelected ? "#e51923" : glowColor;
          ctx.lineWidth = isSelected ? 2.4 : 1.5;
          ctx.beginPath();
          ctx.arc(nx, ny, artR, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = glowColor;
          ctx.beginPath();
          ctx.arc(nx, ny, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Sharp floating label (like Image 2 Music-Map pills)
        const label = node.title;
        ctx.font = node.isRoot || isSelected
          ? `700 ${Math.round(12)}px "Space Grotesk", sans-serif`
          : `500 ${Math.round(11)}px "Space Grotesk", sans-serif`;
        const metrics = ctx.measureText(label);
        const padX = 6;
        const boxW = metrics.width + padX * 2;
        const boxH = 18;
        const offsetY = showArt ? Math.max(18, r * 1.5) + 14 : r + 14;
        const lx = nx - boxW / 2;
        const ly = ny + offsetY - boxH / 2;

        ctx.fillStyle = isSelected ? "rgba(229, 25, 35, 0.92)" : "rgba(3, 6, 10, 0.78)";
        ctx.fillRect(lx, ly, boxW, boxH);
        ctx.strokeStyle = isSelected
          ? "#fff"
          : node.hue === "amber"
            ? "rgba(245,158,11,0.45)"
            : "rgba(56,189,248,0.38)";
        ctx.lineWidth = 0.75;
        ctx.strokeRect(lx, ly, boxW, boxH);

        ctx.fillStyle = "#f4f3ef";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, nx, ny + offsetY);

        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [edges, selectedNodeId, selectedEdgeId]);

  const hitTestNode = (clientX: number, clientY: number): SimNode | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const cam = cameraRef.current;
    const cx = rect.width / 2 + cam.x;
    const cy = rect.height / 2 + cam.y;

    for (let i = simRef.current.length - 1; i >= 0; i--) {
      const n = simRef.current[i];
      const nx = cx + n.x * cam.zoom;
      const ny = cy + n.y * cam.zoom;
      const dist = Math.hypot(x - nx, y - ny);
      if (dist <= 30) return n;
    }
    return null;
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ width: "100%", height, display: "block" }}
      aria-label="Interactive cosmic constellation graph showing cultural connections"
      onPointerDown={(e) => {
        const hit = hitTestNode(e.clientX, e.clientY);
        e.currentTarget.setPointerCapture(e.pointerId);
        if (hit) {
          dragRef.current = {
            mode: "node",
            nodeId: hit.id,
            startX: e.clientX,
            startY: e.clientY,
            origCamX: hit.x,
            origCamY: hit.y,
            moved: false,
          };
        } else {
          dragRef.current = {
            mode: "pan",
            nodeId: null,
            startX: e.clientX,
            startY: e.clientY,
            origCamX: cameraRef.current.x,
            origCamY: cameraRef.current.y,
            moved: false,
          };
        }
      }}
      onPointerMove={(e) => {
        const d = dragRef.current;
        if (d.mode === "pan") {
          const dx = e.clientX - d.startX;
          const dy = e.clientY - d.startY;
          if (Math.hypot(dx, dy) > 3) d.moved = true;
          cameraRef.current.x = d.origCamX + dx;
          cameraRef.current.y = d.origCamY + dy;
          return;
        }
        if (d.mode === "node" && d.nodeId) {
          const dx = (e.clientX - d.startX) / cameraRef.current.zoom;
          const dy = (e.clientY - d.startY) / cameraRef.current.zoom;
          if (Math.hypot(dx, dy) > 3) d.moved = true;
          const target = simRef.current.find((n) => n.id === d.nodeId);
          if (target) {
            target.x = d.origCamX + dx;
            target.y = d.origCamY + dy;
          }
          return;
        }
        const hovered = hitTestNode(e.clientX, e.clientY);
        hoverIdRef.current = hovered?.id ?? null;
        e.currentTarget.style.cursor = hovered ? "pointer" : "grab";
      }}
      onPointerUp={() => {
        const d = dragRef.current;
        if (!d.moved && d.mode === "node" && d.nodeId) {
          onSelectNode(d.nodeId);
        } else if (!d.moved && d.mode === "pan" && onSelectEdge) {
          onSelectEdge("");
        }
        dragRef.current = {
          mode: "none",
          nodeId: null,
          startX: 0,
          startY: 0,
          origCamX: 0,
          origCamY: 0,
          moved: false,
        };
      }}
      onDoubleClick={(e) => {
        const hit = hitTestNode(e.clientX, e.clientY);
        if (hit && onExpandNode) onExpandNode(hit.slug);
      }}
      onWheel={(e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        cameraRef.current.zoom = Math.max(0.32, Math.min(2.6, cameraRef.current.zoom * factor));
      }}
    />
  );
}
