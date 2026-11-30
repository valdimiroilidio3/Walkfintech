import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  WALK_BRAND_EMBLEM_PATH,
  WALK_BRAND_MINT_HEX,
} from "@/components/brand/WalkBrandMark";

const ROOT = process.cwd();
const PNG_SIGNATURE = "89504e470d0a1a0a";

function readPngHeader(relPath: string) {
  const buf = readFileSync(join(ROOT, relPath));
  return {
    buf,
    isPng: buf.subarray(0, 8).toString("hex") === PNG_SIGNATURE,
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25], // 2 = opaque RGB (ideal for iOS Home Screen icons)
  };
}

function readIcoSizes(relPath: string): string[] {
  const buf = readFileSync(join(ROOT, relPath));
  expect(buf.readUInt16LE(0)).toBe(0); // reserved
  expect(buf.readUInt16LE(2)).toBe(1); // type 1 = ICO
  const count = buf.readUInt16LE(4);
  const sizes: string[] = [];
  for (let i = 0; i < count; i++) {
    const off = 6 + i * 16;
    const w = buf[off] || 256;
    const h = buf[off + 1] || 256;
    sizes.push(`${w}x${h}`);
  }
  return sizes;
}

describe("WALK Fintech — Custom iOS Home Screen Icon & PWA Branding", () => {
  it("provides opaque, artifact-free PNG icons at exact iOS and PWA dimensions", () => {
    const expectedPngs: Array<{ path: string; width: number; height: number }> = [
      { path: "public/apple-touch-icon.png", width: 180, height: 180 },
      { path: "src/app/apple-icon.png", width: 180, height: 180 },
      { path: "public/icon-192.png", width: 192, height: 192 },
      { path: "public/icon-512.png", width: 512, height: 512 },
      { path: "src/app/icon.png", width: 512, height: 512 },
      { path: "public/icon-maskable-192.png", width: 192, height: 192 },
      { path: "public/icon-maskable-512.png", width: 512, height: 512 },
    ];

    for (const item of expectedPngs) {
      const info = readPngHeader(item.path);
      expect(info.isPng, `${item.path} must be a valid PNG`).toBe(true);
      expect(info.width, `${item.path} width`).toBe(item.width);
      expect(info.height, `${item.path} height`).toBe(item.height);
      // Opaque RGB (no transparent corners that degrade iOS Home Screen rendering)
      expect(info.colorType, `${item.path} must be opaque RGB (colorType 2)`).toBe(2);
    }

    // Keep Next.js App Router file-convention icons strictly synchronized with public/
    expect(
      readFileSync(join(ROOT, "src/app/apple-icon.png")).equals(
        readFileSync(join(ROOT, "public/apple-touch-icon.png"))
      )
    ).toBe(true);
    expect(
      readFileSync(join(ROOT, "src/app/icon.png")).equals(
        readFileSync(join(ROOT, "public/icon-512.png"))
      )
    ).toBe(true);
  });

  it("provides a valid multi-size favicon.ico and official WALK vector favicon.svg", () => {
    const publicIcoSizes = readIcoSizes("public/favicon.ico");
    const appIcoSizes = readIcoSizes("src/app/favicon.ico");
    expect(publicIcoSizes).toEqual(expect.arrayContaining(["16x16", "32x32", "48x48"]));
    expect(appIcoSizes).toEqual(publicIcoSizes);
    expect(
      readFileSync(join(ROOT, "src/app/favicon.ico")).equals(
        readFileSync(join(ROOT, "public/favicon.ico"))
      )
    ).toBe(true);

    for (const svgPath of ["public/favicon.svg", "public/walk-icon.svg"]) {
      const svg = readFileSync(join(ROOT, svgPath), "utf8");
      expect(svg).toContain('fill="#050706"');
      expect(svg).toContain(`fill="${WALK_BRAND_MINT_HEX}"`);
      expect(svg).toContain(WALK_BRAND_EMBLEM_PATH);
      expect(svg).not.toContain("<text");
    }
  });

  it("ships a valid Web App Manifest with separate any and maskable icons and WALK Fintech branding", () => {
    const manifest = JSON.parse(
      readFileSync(join(ROOT, "public/manifest.webmanifest"), "utf8")
    ) as {
      name: string;
      short_name: string;
      start_url: string;
      display: string;
      background_color: string;
      theme_color: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
    };

    expect(manifest.name).toBe("WALK Fintech");
    expect(manifest.short_name).toBe("WALK");
    expect(manifest.start_url).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.background_color).toBe("#050706");
    expect(manifest.theme_color).toBe("#050706");

    // Never combine "any maskable" on a single icon entry
    for (const icon of manifest.icons) {
      expect(icon.purpose).not.toBe("any maskable");
      expect(icon.purpose).not.toBe("maskable any");
      const assetOnDisk = join(ROOT, "public", icon.src.replace(/^\//, ""));
      expect(existsSync(assetOnDisk), `Manifest icon ${icon.src} must exist in public/`).toBe(
        true
      );
    }

    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          src: "/icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        }),
        expect.objectContaining({
          src: "/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        }),
        expect.objectContaining({
          src: "/icon-maskable-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "maskable",
        }),
        expect.objectContaining({
          src: "/icon-maskable-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        }),
      ])
    );
  });

  it("declares clean iOS appleWebApp and non-duplicative icon metadata in RootLayout", () => {
    const layout = readFileSync(join(ROOT, "src/app/layout.tsx"), "utf8");

    expect(layout).toContain('manifest: "/manifest.webmanifest"');
    expect(layout).toContain("appleWebApp:");
    expect(layout).toContain("capable: true");
    expect(layout).toContain('title: "WALK"');
    expect(layout).toContain('url: "/apple-touch-icon.png", sizes: "180x180"');
    expect(layout).toContain('url: "/favicon.svg", type: "image/svg+xml"');
  });
});
