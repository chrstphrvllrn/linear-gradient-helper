/** Ready-made gradients, one per platform size. Applying one opens (or creates) the stage of that size. */
export interface Preset {
  name: string;
  w: number;
  h: number;
  css: string;
}

export const PRESETS: Preset[] = [
  {
    name: 'meta-1080x1920',
    w: 1080,
    h: 1920,
    css: `#backgroundContainer {
  --image-overlay: 0.96;
}

#backgroundContainer::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(
    to top,
    rgb(0 0 0 / 0) 20.6%,
    rgb(0 0 0 / calc(var(--image-overlay) * 0.27)) 25.9%,
    rgb(0 0 0 / 0) 33%
  );
  -webkit-mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  pointer-events: none;
}

#backgroundContainer::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 2;
  background: linear-gradient(
    to bottom,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.01)) 10.7%,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.21)) 19.9%,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.22)) 24.7%,
    rgb(254 253 249 / 0) 34%
  );
  -webkit-mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  pointer-events: none;
}`,
  },
  {
    name: 'meta-1080x1350',
    w: 1080,
    h: 1350,
    css: `#backgroundContainer {
  --image-overlay: 0.96;
}

#backgroundContainer::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(
    to top,
    rgb(0 0 0 / 0) 0%,
    rgb(0 0 0 / calc(var(--image-overlay) * 0.27)) 5.3%,
    rgb(0 0 0 / 0) 17%
  );
  -webkit-mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  pointer-events: none;
}

#backgroundContainer::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 2;
  background: linear-gradient(
    to bottom,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.01)) 0%,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.21)) 11.5%,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.22)) 19.3%,
    rgb(254 253 249 / 0) 33.2%
  );
  -webkit-mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  pointer-events: none;
}`,
  },
  {
    name: 'meta-1080x1080',
    w: 1080,
    h: 1080,
    css: `#backgroundContainer {
  --image-overlay: 0.96;
}

#backgroundContainer::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(
    to top,
    rgb(0 0 0 / 0) 0%,
    rgb(0 0 0 / calc(var(--image-overlay) * 0.27)) 7.3%,
    rgb(0 0 0 / 0) 17%
  );
  -webkit-mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  pointer-events: none;
}

#backgroundContainer::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 2;
  background: linear-gradient(
    to bottom,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.01)) 0%,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.21)) 11.5%,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.22)) 19.3%,
    rgb(254 253 249 / 0) 33.2%
  );
  -webkit-mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  pointer-events: none;
}`,
  },
  {
    name: 'tiktok-1080x1920',
    w: 1080,
    h: 1920,
    css: `#backgroundContainer {
  --image-overlay: 0.96;
}

#backgroundContainer::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(
    to top,
    rgb(0 0 0 / 0) 33%,
    rgb(0 0 0 / calc(var(--image-overlay) * 0.51)) 38.3%,
    rgb(0 0 0 / 0) 50%
  );
  -webkit-mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  pointer-events: none;
}

#backgroundContainer::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 2;
  background: linear-gradient(
    to bottom,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.01)) 0%,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.21)) 11.5%,
    rgb(254 253 249 / calc(var(--image-overlay) * 0.22)) 19.3%,
    rgb(254 253 249 / 0) 33.2%
  );
  -webkit-mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 15%, #000 85%, transparent);
  pointer-events: none;
}`,
  },
];
