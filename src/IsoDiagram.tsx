import React from "react";

type Face = "U" | "D" | "F" | "B" | "L" | "R" | "M" | "E" | "S";
type Dir = 1 | -1;

interface Props {
  face: Face;
  dir: Dir;
}

function lerp2(
  a: [number, number],
  b: [number, number],
  t: number
): [number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function bilerp(
  tl: [number, number],
  tr: [number, number],
  bl: [number, number],
  br: [number, number],
  u: number,
  v: number
): [number, number] {
  var top = lerp2(tl, tr, u);
  var bot = lerp2(bl, br, u);
  return lerp2(top, bot, v);
}

var HIGHLIGHT = "rgba(200,200,200,0.7)";
var FRONT_FILL = "#ffffff";
var TOP_FILL = "#d0d0d0";
var RIGHT_FILL = "#a0a0a0";
var ARROW_COLOR = "#222222";
var ARROW_WIDTH = 4;

export default function IsoDiagram({ face, dir }: Props) {
  var S = 34;
  var cx = 56;
  var cy = 68;

  var FTL: [number, number] = [cx - S, cy - S];
  var FTR: [number, number] = [cx + S, cy - S];
  var FBL: [number, number] = [cx - S, cy + S];
  var FBR: [number, number] = [cx + S, cy + S];

  var dx = S * 0.7;
  var dy = S * 0.42;

  var BTL: [number, number] = [FTL[0] + dx, FTL[1] - dy];
  var BTR: [number, number] = [FTR[0] + dx, FTR[1] - dy];
  var BBR: [number, number] = [FBR[0] + dx, FBR[1] - dy];

  var frontCorners: [number, number][] = [FTL, FTR, FBL, FBR];
  var topCorners: [number, number][] = [BTL, BTR, FTL, FTR];
  var rightCorners: [number, number][] = [BTR, BBR, FTR, FBR];

  function isFrontHl(row: number, col: number): boolean {
    if (face === "F" || face === "S") return true;
    if (face === "L" && col === 0) return true;
    if (face === "R" && col === 2) return true;
    if (face === "U" && row === 0) return true;
    if (face === "D" && row === 2) return true;
    if (face === "M" && col === 1) return true;
    if (face === "E" && row === 1) return true;
    return false;
  }

  function isTopHl(row: number): boolean {
    if (face === "U") return true;
    if (face === "B" && row === 0) return true;
    if (face === "F" && row === 2) return true;
    return false;
  }

  function isRightHl(row: number): boolean {
    if (face === "R") return true;
    if (face === "B" && row === 0) return true;
    return false;
  }

  function renderFace(
    corners: [number, number][],
    baseFill: string,
    hlFn: (row: number, col: number) => boolean,
    keyPrefix: string
  ): React.ReactElement[] {
    var cells: React.ReactElement[] = [];
    var tl = corners[0];
    var tr = corners[1];
    var bl = corners[2];
    var br = corners[3];

    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 3; c++) {
        var u0 = c / 3;
        var u1 = (c + 1) / 3;
        var v0 = r / 3;
        var v1 = (r + 1) / 3;

        var p0 = bilerp(tl, tr, bl, br, u0, v0);
        var p1 = bilerp(tl, tr, bl, br, u1, v0);
        var p2 = bilerp(tl, tr, bl, br, u1, v1);
        var p3 = bilerp(tl, tr, bl, br, u0, v1);

        var pts =
          p0[0] + "," + p0[1] + " " +
          p1[0] + "," + p1[1] + " " +
          p2[0] + "," + p2[1] + " " +
          p3[0] + "," + p3[1];

        var fill = hlFn(r, c) ? HIGHLIGHT : baseFill;

        cells.push(
          <polygon
            key={keyPrefix + "-" + r + "-" + c}
            points={pts}
            fill={fill}
            stroke="#999"
            strokeWidth={0.7}
          />
        );
      }
    }
    return cells;
  }

  function renderLineArrow(
    from: [number, number],
    to: [number, number]
  ): React.ReactElement {
    var angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
    var headLen = 8;
    var a1 = angle + Math.PI * 0.8;
    var a2 = angle - Math.PI * 0.8;

    var hx1 = to[0] + headLen * Math.cos(a1);
    var hy1 = to[1] + headLen * Math.sin(a1);
    var hx2 = to[0] + headLen * Math.cos(a2);
    var hy2 = to[1] + headLen * Math.sin(a2);

    var headPts =
      to[0] + "," + to[1] + " " +
      hx1 + "," + hy1 + " " +
      hx2 + "," + hy2;

    return (
      <g>
        <line
          x1={from[0]}
          y1={from[1]}
          x2={to[0]}
          y2={to[1]}
          stroke={ARROW_COLOR}
          strokeWidth={ARROW_WIDTH}
          strokeLinecap="round"
        />
        <polygon points={headPts} fill={ARROW_COLOR} />
      </g>
    );
  }

  function renderArcArrow(cw: boolean): React.ReactElement {
    var r = S * 0.55;
    var gapAngle = 0.5;
    var topAngle = -Math.PI / 2;

    var startAng: number;
    var endAng: number;
    var sweep: number;

    if (cw) {
      startAng = topAngle + gapAngle / 2;
      endAng = topAngle - gapAngle / 2;
      sweep = 1;
    } else {
      startAng = topAngle - gapAngle / 2;
      endAng = topAngle + gapAngle / 2;
      sweep = 0;
    }

    var sx = cx + r * Math.cos(startAng);
    var sy = cy + r * Math.sin(startAng);
    var ex = cx + r * Math.cos(endAng);
    var ey = cy + r * Math.sin(endAng);

    var d =
      "M " + sx + " " + sy +
      " A " + r + " " + r + " 0 1 " + sweep + " " + ex + " " + ey;

    var tx: number;
    var ty: number;
    if (cw) {
      tx = -Math.sin(endAng);
      ty = Math.cos(endAng);
    } else {
      tx = Math.sin(endAng);
      ty = -Math.cos(endAng);
    }

    var tangent = Math.atan2(ty, tx);
    var headLen = 8;
    var a1 = tangent + Math.PI * 0.8;
    var a2 = tangent - Math.PI * 0.8;
    var hx1 = ex + headLen * Math.cos(a1);
    var hy1 = ey + headLen * Math.sin(a1);
    var hx2 = ex + headLen * Math.cos(a2);
    var hy2 = ey + headLen * Math.sin(a2);

    var headPts =
      ex + "," + ey + " " +
      hx1 + "," + hy1 + " " +
      hx2 + "," + hy2;

    return (
      <g>
        <path
          d={d}
          fill="none"
          stroke={ARROW_COLOR}
          strokeWidth={ARROW_WIDTH}
          strokeLinecap="round"
        />
        <polygon points={headPts} fill={ARROW_COLOR} />
      </g>
    );
  }

  function renderArrow(): React.ReactElement | null {
    var tl = frontCorners[0];
    var tr = frontCorners[1];
    var bl = frontCorners[2];
    var br = frontCorners[3];

    if (face === "R" || face === "L" || face === "M") {
      var u = face === "L" ? 1 / 6 : face === "M" ? 0.5 : 5 / 6;
      var goUp =
        (face === "R" && dir === 1) || (face === "L" && dir === -1);

      var from = bilerp(tl, tr, bl, br, u, 0.9);
      var to = bilerp(tl, tr, bl, br, u, 0.1);

      if (!goUp) {
        var tmp = from;
        from = to;
        to = tmp;
      }

      return renderLineArrow(from, to);
    }

    if (face === "U" || face === "D" || face === "E") {
      var v = face === "U" ? 1 / 6 : face === "E" ? 0.5 : 5 / 6;
      var goRight =
        (face === "D" && dir === 1) || (face === "U" && dir === -1);

      var fromH = bilerp(tl, tr, bl, br, 0.1, v);
      var toH = bilerp(tl, tr, bl, br, 0.9, v);

      if (!goRight) {
        var tmpH = fromH;
        fromH = toH;
        toH = tmpH;
      }

      return renderLineArrow(fromH, toH);
    }

    if (face === "F" || face === "B" || face === "S") {
      var cw =
        (face === "F" && dir === 1) ||
        (face === "B" && dir === -1) ||
        (face === "S" && dir === 1);
      return renderArcArrow(cw);
    }

    return null;
  }

  var frontOutline =
    FTL[0] + "," + FTL[1] + " " +
    FTR[0] + "," + FTR[1] + " " +
    FBR[0] + "," + FBR[1] + " " +
    FBL[0] + "," + FBL[1];

  var topOutline =
    BTL[0] + "," + BTL[1] + " " +
    BTR[0] + "," + BTR[1] + " " +
    FTR[0] + "," + FTR[1] + " " +
    FTL[0] + "," + FTL[1];

  var rightOutline =
    BTR[0] + "," + BTR[1] + " " +
    BBR[0] + "," + BBR[1] + " " +
    FBR[0] + "," + FBR[1] + " " +
    FTR[0] + "," + FTR[1];

  var label = face + (dir === -1 ? "'" : "");

  return (
    <svg viewBox="0 0 130 130" width={100} height={100}>
      <rect x={0} y={0} width={130} height={130} fill="#ffffff" rx={8} />

      {renderFace(frontCorners, FRONT_FILL, isFrontHl, "front")}
      {renderFace(topCorners, TOP_FILL, function (r) { return isTopHl(r); }, "top")}
      {renderFace(rightCorners, RIGHT_FILL, function (r) { return isRightHl(r); }, "right")}

      <polygon points={frontOutline} fill="none" stroke="#333" strokeWidth={1.2} />
      <polygon points={topOutline} fill="none" stroke="#333" strokeWidth={1.2} />
      <polygon points={rightOutline} fill="none" stroke="#333" strokeWidth={1.2} />

      {renderArrow()}

      <text
        x={65}
        y={125}
        textAnchor="middle"
        fill="#111"
        fontSize={13}
        fontWeight="bold"
        fontFamily="monospace"
      >
        {label}
      </text>
    </svg>
  );
}
