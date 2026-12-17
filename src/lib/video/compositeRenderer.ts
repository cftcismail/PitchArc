import type { JourneyPlaybackSample } from "@/lib/geo/arcBuilder";
import { formatDistanceKm, formatFeeEur, formatFeeExact } from "@/lib/geo/formatters";
import type { AspectRatio, ClubNode, ExportQuality, PlayerJourney } from "@/types/studio";

export interface ExportDimensions {
  width: number;
  height: number;
}

export function getExportDimensions(
  aspectRatio: AspectRatio,
  quality: ExportQuality
): ExportDimensions {
  if (aspectRatio === "9:16") {
    return quality === "1080p"
      ? { width: 1080, height: 1920 }
      : { width: 720, height: 1280 };
  }
  return quality === "1080p"
    ? { width: 1920, height: 1080 }
    : { width: 1280, height: 720 };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCircularImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  radius: number,
  contain: boolean = false
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (contain) {
    const pad = radius * 0.22;
    const box = radius * 2 - pad * 2;
    const ratio = img.width / (img.height || 1);
    const dw = ratio >= 1 ? box : box * ratio;
    const dh = ratio >= 1 ? box / ratio : box;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    const size = radius * 2;
    const ratio = img.width / (img.height || 1);
    const dw = ratio >= 1 ? size * ratio : size;
    const dh = ratio >= 1 ? size : size / ratio;
    ctx.drawImage(img, cx - dw / 2, cy - radius, dw, dh);
  }
  ctx.restore();
}

export interface CompositeFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  mapCanvas: HTMLCanvasElement;
  journey: PlayerJourney;
  sample: JourneyPlaybackSample;
  progress: number;
  aspectRatio: AspectRatio;
  showWatermark: boolean;
  showFeeBadges: boolean;
  storyHook?: string;
  accentColor?: string;
  playerPhoto?: HTMLImageElement | null;
  clubLogos?: Map<string, HTMLImageElement>;
  projectLngLat?: (lng: number, lat: number) => { x: number; y: number } | null;
  mapViewportWidth?: number;
  mapViewportHeight?: number;
}

/**
 * Renders one broadcast-grade composite frame (MapLibre WebGL + projected Club Crests/Cities +
 * Player Portrait + Night Stadium HUD + Achievement Pop-up + pitcharc.io watermark)
 * onto the hidden 2D recording canvas.
 */
export function drawCompositeFrame({
  ctx,
  width,
  height,
  mapCanvas,
  journey,
  sample,
  progress,
  aspectRatio,
  showWatermark,
  showFeeBadges,
  storyHook,
  accentColor = "#C8FF00",
  playerPhoto,
  clubLogos,
  projectLngLat,
  mapViewportWidth,
  mapViewportHeight,
}: CompositeFrameParams): void {
  const isVertical = aspectRatio === "9:16";
  const scale = isVertical ? width / 1080 : width / 1920;

  // 1. Background fill (Midnight Pitch)
  ctx.fillStyle = "#070B14";
  ctx.fillRect(0, 0, width, height);

  // 2. Draw MapLibre WebGL canvas with center-crop ("cover") so aspect ratio is never distorted
  const srcW = mapCanvas.width || 1;
  const srcH = mapCanvas.height || 1;
  const srcRatio = srcW / srcH;
  const dstRatio = width / height;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcRatio > dstRatio) {
    sw = srcH * dstRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / dstRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.drawImage(mapCanvas, sx, sy, sw, sh, 0, 0, width, height);

  // 2b. Project & draw Club Crests + City/Stadium Labels directly onto the composite frame
  if (projectLngLat && mapViewportWidth && mapViewportHeight) {
    const dprX = srcW / mapViewportWidth;
    const dprY = srcH / mapViewportHeight;
    const seenClubs = new Map<string, ClubNode>();
    for (const t of journey.transfers) {
      if (!seenClubs.has(t.fromClub.id)) seenClubs.set(t.fromClub.id, t.fromClub);
      if (!seenClubs.has(t.toClub.id)) seenClubs.set(t.toClub.id, t.toClub);
    }

    const activeClubId = sample.activeLeg.toClub.id;

    for (const club of seenClubs.values()) {
      const pt = projectLngLat(club.longitude, club.latitude);
      if (!pt) continue;

      const canvasSrcX = pt.x * dprX;
      const canvasSrcY = pt.y * dprY;
      const dstX = ((canvasSrcX - sx) / sw) * width;
      const dstY = ((canvasSrcY - sy) / sh) * height;

      if (dstX < -80 * scale || dstX > width + 80 * scale || dstY < -80 * scale || dstY > height + 80 * scale) {
        continue;
      }

      const isActive = club.id === activeClubId;
      const radius = (isActive ? 28 : 21) * scale;

      ctx.save();
      if (isActive) {
        ctx.shadowColor = "rgba(200, 255, 0, 0.7)";
        ctx.shadowBlur = 18 * scale;
      }

      // Badge circle
      ctx.beginPath();
      ctx.arc(dstX, dstY, radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(7, 11, 20, 0.92)";
      ctx.fill();
      ctx.lineWidth = (isActive ? 3.2 : 2) * scale;
      ctx.strokeStyle = isActive ? "#C8FF00" : "rgba(248, 250, 252, 0.65)";
      ctx.stroke();
      ctx.shadowBlur = 0;

      const crestImg = clubLogos?.get(club.id);
      if (crestImg) {
        drawCircularImage(ctx, crestImg, dstX, dstY, radius - 2 * scale, true);
      } else {
        ctx.font = `700 ${Math.round((isActive ? 14 : 11) * scale)}px "Space Grotesk", sans-serif`;
        ctx.fillStyle = "#F8FAFC";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(club.shortCode, dstX, dstY);
      }

      // City pill label below crest
      ctx.font = `600 ${Math.round(14 * scale)}px "Space Grotesk", sans-serif`;
      const cityMetrics = ctx.measureText(club.city);
      const pillW = Math.max(64 * scale, cityMetrics.width + 20 * scale);
      const pillH = (isActive && club.stadium ? 38 : 24) * scale;
      const pillX = dstX - pillW / 2;
      const pillY = dstY + radius + 6 * scale;

      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 7 * scale);
      ctx.fillStyle = "rgba(7, 11, 20, 0.82)";
      ctx.fill();
      ctx.lineWidth = 1 * scale;
      ctx.strokeStyle = isActive ? "rgba(200, 255, 0, 0.55)" : "rgba(255, 255, 255, 0.14)";
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(club.city, dstX, pillY + 4 * scale);

      if (isActive && club.stadium) {
        ctx.font = `500 ${Math.round(10 * scale)}px "Inter", sans-serif`;
        ctx.fillStyle = "#94A3B8";
        ctx.fillText(club.stadium, dstX, pillY + 21 * scale);
      }

      ctx.restore();
    }

    // 2c. Draw kicking footballer at origin club during kick-off (0..0.28)
    if (sample.phase === "flight" && sample.legFlightProgress <= 0.28) {
      const originPt = projectLngLat(
        sample.activeLeg.fromClub.longitude,
        sample.activeLeg.fromClub.latitude
      );
      if (originPt) {
        const fx = ((originPt.x * dprX - sx) / sw) * width;
        const fy = ((originPt.y * dprY - sy) / sh) * height;
        const fr = 24 * scale;
        ctx.save();
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(7, 11, 20, 0.9)";
        ctx.fill();
        ctx.lineWidth = 2.5 * scale;
        ctx.strokeStyle = "#00E5FF";
        ctx.stroke();

        // Footballer kicking pose
        ctx.fillStyle = "#F8FAFC";
        ctx.beginPath();
        ctx.arc(fx - 4 * scale, fy - 11 * scale, 3.2 * scale, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#F8FAFC";
        ctx.lineWidth = 2.6 * scale;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(fx - 4 * scale, fy - 7 * scale);
        ctx.lineTo(fx - 7 * scale, fy + 2 * scale);
        ctx.lineTo(fx - 10 * scale, fy + 12 * scale);
        ctx.stroke();

        ctx.strokeStyle = accentColor;
        ctx.beginPath();
        ctx.moveTo(fx - 6 * scale, fy + 2 * scale);
        ctx.lineTo(fx + 7 * scale, fy + 6 * scale);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2d. Draw gliding/spinning soccer ball along active arc
    if (sample.planePosition) {
      const projectedBall = projectLngLat(sample.planePosition[0], sample.planePosition[1]);
      if (projectedBall) {
        const bx = ((projectedBall.x * dprX - sx) / sw) * width;
        const by = ((projectedBall.y * dprY - sy) / sh) * height;
        const loft = 1 + Math.sin(sample.legFlightProgress * Math.PI) * 0.35;
        const br = 12 * scale * loft;

        ctx.save();
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 14 * scale;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fillStyle = "#F8FAFC";
        ctx.fill();
        ctx.lineWidth = 2 * scale;
        ctx.strokeStyle = accentColor;
        ctx.stroke();

        // Inner pentagon pattern (rotates with flight progress)
        ctx.translate(bx, by);
        ctx.rotate(sample.legFlightProgress * Math.PI * 4);
        ctx.fillStyle = "#070B14";
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const ang = (i * 2 * Math.PI) / 5 - Math.PI / 2;
          const px = Math.cos(ang) * (br * 0.45);
          const py = Math.sin(ang) * (br * 0.45);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // 3. Subtle top & bottom broadcast gradients for legibility
  const topGrad = ctx.createLinearGradient(0, 0, 0, 280 * scale);
  topGrad.addColorStop(0, "rgba(7, 11, 20, 0.88)");
  topGrad.addColorStop(1, "rgba(7, 11, 20, 0)");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, 280 * scale);

  const botGrad = ctx.createLinearGradient(0, height - 420 * scale, 0, height);
  botGrad.addColorStop(0, "rgba(7, 11, 20, 0)");
  botGrad.addColorStop(1, "rgba(7, 11, 20, 0.92)");
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, height - 420 * scale, width, 420 * scale);

  // 4. Watermark in top-right safe-zone (top: 48px, right: 24px at 1080p scale, 40% opacity)
  if (showWatermark) {
    ctx.save();
    ctx.font = `700 ${Math.round(28 * scale)}px "Space Grotesk", sans-serif`;
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(248, 250, 252, 0.40)";
    ctx.fillText("pitcharc.io", width - 24 * scale, 48 * scale);
    ctx.restore();
  }

  // 5. Top-left Player Portrait + Header & Live Counters
  const cleanHook = storyHook?.trim() || "";
  const padX = Math.round((isVertical ? 48 : 64) * scale);
  const topY = Math.round((isVertical ? (cleanHook ? 126 : 110) : cleanHook ? 72 : 54) * scale);

  if (cleanHook) {
    ctx.save();
    ctx.font = `800 ${Math.round(16 * scale)}px "Space Grotesk", sans-serif`;
    const hookText = cleanHook.toUpperCase().slice(0, 48);
    const hookW = Math.min(width - padX * 2, ctx.measureText(hookText).width + 28 * scale);
    const hookH = 30 * scale;
    const hookY = topY - 40 * scale;

    drawRoundedRect(ctx, padX, hookY, hookW, hookH, 8 * scale);
    ctx.fillStyle = "rgba(17, 24, 39, 0.88)";
    ctx.fill();
    ctx.lineWidth = 1.5 * scale;
    ctx.strokeStyle = accentColor;
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(hookText, padX + 14 * scale, hookY + hookH / 2 + 1 * scale, hookW - 24 * scale);
    ctx.restore();
  }
  const hasPhoto = Boolean(playerPhoto);
  const avatarR = Math.round(38 * scale);
  const textStartX = hasPhoto ? padX + avatarR * 2 + 20 * scale : padX + 20 * scale;

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  if (playerPhoto) {
    const cx = padX + avatarR;
    const cy = topY + avatarR;
    ctx.beginPath();
    ctx.arc(cx, cy, avatarR + 2 * scale, 0, Math.PI * 2);
    ctx.fillStyle = "#111827";
    ctx.fill();
    ctx.lineWidth = 3 * scale;
    ctx.strokeStyle = accentColor;
    ctx.stroke();
    drawCircularImage(ctx, playerPhoto, cx, cy, avatarR, false);
  } else {
    // Accent bar
    ctx.fillStyle = accentColor;
    ctx.fillRect(padX, topY + 4 * scale, 6 * scale, 62 * scale);
  }

  ctx.font = `700 ${Math.round((isVertical ? 46 : 42) * scale)}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = "#F8FAFC";
  ctx.fillText(journey.fullName, textStartX, topY + 2 * scale);

  const subtitle = [journey.position, journey.nationality]
    .filter(Boolean)
    .join(" • ") || "Career Transfer Journey";
  ctx.font = `500 ${Math.round(22 * scale)}px "Inter", sans-serif`;
  ctx.fillStyle = "#94A3B8";
  ctx.fillText(subtitle, textStartX, topY + 52 * scale);

  // Live Distance & Total Fees pill row
  const statY = topY + 98 * scale;
  const distText = formatDistanceKm(sample.cumulativeDistanceKm);
  const feeText = formatFeeEur(sample.cumulativeFeesEur);

  drawRoundedRect(ctx, padX, statY, 220 * scale, 48 * scale, 12 * scale);
  ctx.fillStyle = "rgba(17, 24, 39, 0.80)";
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 229, 255, 0.35)";
  ctx.lineWidth = 1.5 * scale;
  ctx.stroke();

  ctx.font = `700 ${Math.round(22 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = "#00E5FF";
  ctx.fillText(distText, padX + 18 * scale, statY + 12 * scale);

  drawRoundedRect(ctx, padX + 236 * scale, statY, 210 * scale, 48 * scale, 12 * scale);
  ctx.fillStyle = "rgba(17, 24, 39, 0.80)";
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.fillText(feeText, padX + 254 * scale, statY + 12 * scale);
  ctx.restore();

  // 5b. Kinetic Achievement Highlight Pop-Up Banner when landing at a club with standout records
  const achievement =
    (sample.phase === "dwell" || sample.legFlightProgress >= 0.65)
      ? sample.activeLeg.achievements?.[0]
      : undefined;

  if (achievement) {
    const achW = isVertical ? width - padX * 2 : Math.round(620 * scale);
    const achH = Math.round(92 * scale);
    const achX = padX;
    const achY = statY + 68 * scale;

    ctx.save();
    drawRoundedRect(ctx, achX, achY, achW, achH, 16 * scale);
    ctx.fillStyle = "rgba(17, 24, 39, 0.88)";
    ctx.fill();
    ctx.strokeStyle = "#FFB020";
    ctx.lineWidth = 2 * scale;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = `700 ${Math.round(16 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = "#FFB020";
    ctx.fillText(
      `★ ${achievement.badgeType}${achievement.year ? ` • ${achievement.year}` : ""}`,
      achX + 20 * scale,
      achY + 14 * scale
    );

    ctx.font = `700 ${Math.round(24 * scale)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = "#F8FAFC";
    ctx.fillText(achievement.title, achX + 20 * scale, achY + 38 * scale);

    ctx.font = `500 ${Math.round(17 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = "#C8FF00";
    ctx.fillText(achievement.metricLabel, achX + 20 * scale, achY + 66 * scale);
    ctx.restore();
  }

  // 6. Bottom Active Transfer Milestone Glass Card
  const cardW = isVertical ? width - padX * 2 : Math.round(760 * scale);
  const cardH = Math.round((isVertical ? 230 : 196) * scale);
  const cardX = padX;
  const cardY = height - cardH - Math.round((isVertical ? 140 : 64) * scale);

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20 * scale);
  ctx.fillStyle = "rgba(11, 17, 30, 0.86)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 2 * scale;
  ctx.stroke();

  const innerX = cardX + 28 * scale;
  const innerY = cardY + 24 * scale;
  const leg = sample.activeLeg;
  const isHighFee = (leg.feeEur ?? 0) >= 50_000_000;

  // Milestone Label
  ctx.font = `700 ${Math.round(20 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = "#C8FF00";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`TRANSFER MILESTONE • ${leg.displayDate.toUpperCase()}`, innerX, innerY);

  // Fee badge on right side of card
  if (showFeeBadges) {
    const badgeLabel = formatFeeEur(leg.feeEur, leg.transferType);
    const badgeW = 148 * scale;
    const badgeH = 38 * scale;
    const badgeX = cardX + cardW - badgeW - 28 * scale;
    const badgeY = innerY - 4 * scale;

    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 999);
    ctx.fillStyle = isHighFee ? "rgba(255, 176, 32, 0.2)" : "rgba(255, 255, 255, 0.1)";
    ctx.fill();
    ctx.strokeStyle = isHighFee ? "#FFB020" : "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = 1.5 * scale;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = isHighFee ? "#FFB020" : "#F8FAFC";
    ctx.font = `700 ${Math.round(20 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(badgeLabel, badgeX + badgeW / 2, badgeY + 8 * scale);
  }

  // From Club -> To Club Title
  ctx.textAlign = "left";
  ctx.font = `700 ${Math.round(34 * scale)}px "Space Grotesk", sans-serif`;
  ctx.fillStyle = "#F8FAFC";
  ctx.fillText(`${leg.fromClub.name}  →  ${leg.toClub.name}`, innerX, innerY + 42 * scale);

  // Details line
  ctx.font = `500 ${Math.round(22 * scale)}px "Inter", sans-serif`;
  ctx.fillStyle = "#94A3B8";
  const details = `${formatFeeExact(leg.feeEur, leg.transferType)}  •  ${leg.fromClub.shortCode} → ${leg.toClub.shortCode}  •  +${formatDistanceKm(leg.distanceKm)}`;
  ctx.fillText(details, innerX, innerY + 94 * scale);

  if (leg.statsNote) {
    ctx.font = `500 ${Math.round(20 * scale)}px "Inter", sans-serif`;
    ctx.fillStyle = "rgba(248, 250, 252, 0.8)";
    ctx.fillText(leg.statsNote, innerX, innerY + 132 * scale);
  }

  // Progress bar inside bottom of card
  const barY = cardY + cardH - 18 * scale;
  const barW = cardW - 56 * scale;
  drawRoundedRect(ctx, innerX, barY, barW, 6 * scale, 4 * scale);
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.fill();

  drawRoundedRect(ctx, innerX, barY, Math.max(8 * scale, barW * progress), 6 * scale, 4 * scale);
  ctx.fillStyle = "#C8FF00";
  ctx.fill();

  ctx.restore();
}
