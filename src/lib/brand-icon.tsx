import { ImageResponse } from "next/og";

interface BrandIconOptions {
  size: number;
  rounded: boolean;
}

/**
 * Generates the EduCRM academy/building brand icon as a PNG ImageResponse.
 */
export function createBrandIconResponse({ size, rounded }: BrandIconOptions) {
  const outerRadius = rounded ? Math.round(size * 0.22) : 0;
  const badgeSize = Math.round(size * 0.64);
  const badgeRadius = Math.round(size * 0.16);
  const borderWidth = Math.max(2, Math.round(size * 0.012));
  const iconSize = Math.round(size * 0.38);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(135deg, #0B2545 0%, #0E2E56 55%, #071931 100%)",
          borderRadius: outerRadius,
        }}
      >
        <div
          style={{
            width: badgeSize,
            height: badgeSize,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: badgeRadius,
            backgroundColor: "rgba(245, 184, 0, 0.14)",
            border: `${borderWidth}px solid rgba(245, 184, 0, 0.45)`,
          }}
        >
          <svg
            width={iconSize}
            height={iconSize}
            viewBox="0 0 24 24"
            fill="none"
            stroke="#F5B800"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
            <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
            <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />
            <path d="M10 6h4" />
            <path d="M10 10h4" />
            <path d="M10 14h4" />
            <path d="M10 18h4" />
          </svg>
        </div>
      </div>
    ),
    {
      width: size,
      height: size,
    }
  );
}
