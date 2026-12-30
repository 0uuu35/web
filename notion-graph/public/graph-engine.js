/**
 * ConstellationGraph — Zero-dependency 60fps HTML5 Canvas Force-Directed Graph Engine
 * Ultra-customizable (DIY) edition for Notion Relationship Networks & Knowledge Graphs.
 */

const FONT_STACKS = {
  sans: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif',
  serif: '"Songti SC", "Noto Serif SC", "STSong", Georgia, "Times New Roman", serif',
  rounded: '"Yuanti SC", "Hiragino Maru Gothic ProN", "PingFang SC", "Nunito", "Quicksand", "Microsoft YaHei", sans-serif',
  mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
};

const VALID_SHAPES = ['circle', 'rounded', 'hexagon', 'diamond', 'star', 'heart'];
const VALID_LAYOUTS = ['force', 'cluster', 'radial', 'tree', 'circle'];
const VALID_DECORS = ['stars', 'dots', 'grid', 'petals', 'fireflies', 'none'];
const VALID_BG_TYPES = ['nebula', 'solid', 'gradient', 'image'];

const DEFAULT_CUSTOM_STYLE = {
  bg: '#0B0E17',
  bg2: '#161D35',
  bgType: 'nebula',
  bgImage: '',
  bgBlur: 0,
  bgDim: 0.25,
  decor: 'stars',
  accent: '#7C9CFF',
  labelColor: '#E6EAF8',
  labelShadow: 'rgba(7, 10, 18, 0.9)',
  fontFamily: 'sans',
  fontSizeScale: 1,
  nodeShape: 'circle',
  nodeSizeScale: 1,
  glowStrength: 1,
  nodeStroke: 'rgba(255, 255, 255, 0.32)',
  nodeSelectedStroke: '#FFFFFF',
  edgeCurve: 1,
  edgeWidth: 1,
  edgeColors: {
    default: 'rgba(176, 192, 240, 0.22)',
    relation: 'rgba(154, 178, 255, 0.42)',
    hierarchy: 'rgba(148, 163, 184, 0.28)',
    mention: 'rgba(100, 223, 223, 0.36)',
    tag: 'rgba(196, 167, 255, 0.26)',
    highlight: '#A5B8FF',
  },
  edgeLabelBg: 'rgba(16, 21, 37, 0.86)',
  edgeLabelBorder: 'rgba(165, 184, 255, 0.28)',
  edgeLabelText: '#D6E0FF',
  showWatermark: false,
  watermarkText: '',
  // Optional subtle nebula accents
  bgGlow1: 'rgba(116, 136, 255, 0.12)',
  bgGlow2: 'rgba(244, 143, 177, 0.08)',
  tagFill: 'rgba(27, 33, 56, 0.92)',
  orbitRing: 'rgba(148, 163, 210, 0.14)',
  groupHalo: 0.06,
};

const THEMES = {
  nebula: {
    bg: '#0B0E17',
    bg2: '#161D35',
    bgType: 'nebula',
    decor: 'stars',
    accent: '#7C9CFF',
    bgGlow1: 'rgba(116, 136, 255, 0.11)',
    bgGlow2: 'rgba(244, 143, 177, 0.08)',
    edgeColors: {
      default: 'rgba(176, 192, 240, 0.22)',
      relation: 'rgba(154, 178, 255, 0.42)',
      hierarchy: 'rgba(148, 163, 184, 0.26)',
      mention: 'rgba(100, 223, 223, 0.36)',
      tag: 'rgba(196, 167, 255, 0.24)',
      highlight: '#A5B8FF',
    },
    labelColor: '#E6EAF8',
    labelShadow: 'rgba(7, 10, 18, 0.9)',
    edgeLabelBg: 'rgba(16, 21, 37, 0.86)',
    edgeLabelBorder: 'rgba(165, 184, 255, 0.28)',
    edgeLabelText: '#D6E0FF',
    nodeStroke: 'rgba(255, 255, 255, 0.32)',
    nodeSelectedStroke: '#FFFFFF',
    glowStrength: 1,
    tagFill: 'rgba(27, 33, 56, 0.92)',
    orbitRing: 'rgba(148, 163, 210, 0.12)',
    groupHalo: 0.06,
  },
  light: {
    bg: '#FFFFFF',
    bg2: '#F7F6F3',
    bgType: 'solid',
    decor: 'dots',
    accent: '#2383E2',
    bgGlow1: null,
    bgGlow2: null,
    edgeColors: {
      default: 'rgba(55, 53, 47, 0.16)',
      relation: 'rgba(55, 53, 47, 0.30)',
      hierarchy: 'rgba(55, 53, 47, 0.18)',
      mention: 'rgba(35, 131, 226, 0.32)',
      tag: 'rgba(144, 101, 176, 0.22)',
      highlight: '#2383E2',
    },
    labelColor: '#37352F',
    labelShadow: 'rgba(255, 255, 255, 0.92)',
    edgeLabelBg: 'rgba(255, 255, 255, 0.92)',
    edgeLabelBorder: 'rgba(55, 53, 47, 0.14)',
    edgeLabelText: '#5A5851',
    nodeStroke: 'rgba(255, 255, 255, 0.92)',
    nodeSelectedStroke: '#2383E2',
    glowStrength: 0.35,
    tagFill: '#F7F6F3',
    orbitRing: 'rgba(55, 53, 47, 0.09)',
    groupHalo: 0.05,
  },
  dark: {
    bg: '#191919',
    bg2: '#222222',
    bgType: 'solid',
    decor: 'dots',
    accent: '#529CCA',
    bgGlow1: null,
    bgGlow2: null,
    edgeColors: {
      default: 'rgba(255, 255, 255, 0.15)',
      relation: 'rgba(227, 227, 227, 0.32)',
      hierarchy: 'rgba(255, 255, 255, 0.18)',
      mention: 'rgba(82, 156, 202, 0.38)',
      tag: 'rgba(181, 141, 214, 0.24)',
      highlight: '#529CCA',
    },
    labelColor: '#E3E3E3',
    labelShadow: 'rgba(25, 25, 25, 0.95)',
    edgeLabelBg: 'rgba(37, 37, 37, 0.92)',
    edgeLabelBorder: 'rgba(255, 255, 255, 0.14)',
    edgeLabelText: '#CFCFCF',
    nodeStroke: 'rgba(25, 25, 25, 0.9)',
    nodeSelectedStroke: '#529CCA',
    glowStrength: 0.55,
    tagFill: '#252525',
    orbitRing: 'rgba(255, 255, 255, 0.08)',
    groupHalo: 0.05,
  },
};

function clamp(val, min, max) {
  const n = Number(val);
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function parseHex(hex) {
  if (!hex || typeof hex !== 'string') return null;
  let c = hex.trim();
  if (c.startsWith('#')) c = c.slice(1);
  if (c.length === 3) {
    c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  }
  if (c.length !== 6) return null;
  const num = parseInt(c, 16);
  if (Number.isNaN(num)) return null;
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function hexToRgba(color, alpha) {
  if (!color || typeof color !== 'string') return `rgba(124, 156, 255, ${alpha})`;
  const parsed = parseHex(color);
  if (parsed) {
    return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${alpha})`;
  }
  // If already rgb/rgba, adjust alpha cleanly
  const m = color.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (m) {
    return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${alpha})`;
  }
  return color;
}

function isColorLight(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return false;
  const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return lum > 0.62;
}

function escapeXml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

class ConstellationGraph {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;

    this.width = 800;
    this.height = 600;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.nodes = [];
    this.edges = [];
    this.nodeById = new Map();
    this.edgeById = new Map();
    this.adjacency = new Map();
    this.groupAnchors = new Map();
    this.radialTargets = new Map();
    this.radialRadii = [];
    this.treeTargets = new Map();
    this.treeLevelYs = [];
    this.circleTargets = new Map();
    this.circleRadius = 0;

    this.themeName = 'nebula';
    this.customStyle = this._buildStyle(DEFAULT_CUSTOM_STYLE);
    this.layoutMode = 'force'; // 'force' | 'cluster' | 'radial' | 'tree' | 'circle'
    this.options = {
      repulsion: 1180,
      linkDistance: 195,
      clusterStrength: 0.08,
      showLabels: true,
      showEdgeLabels: true,
      showArrows: true,
      animateParticles: true,
      highlightDepth: 1, // 1 | 2
    };

    // Camera state
    this.camera = { x: 0, y: 0, scale: 1 };
    this.targetCamera = { x: 0, y: 0, scale: 1 };
    this.isAnimatingCamera = false;
    this.worldBounds = { minX: -400, maxX: 400, minY: -300, maxY: 300, width: 800, height: 600 };

    // Interaction state
    this.hoveredNode = null;
    this.selectedNode = null;
    this.dragNode = null;
    this.isPanning = false;
    this.linkDrag = null; // { source, pointerWorld: {x, y}, target, mode: 'shift' | 'click' }
    this.pointerDownPos = { x: 0, y: 0 };
    this.lastPointerPos = { x: 0, y: 0 };
    this.didDrag = false;
    this.lastClickTime = 0;
    this.lastClickNodeId = null;
    this.activePointers = new Map();
    this.lastPinchDist = null;
    this._longPressTimer = null;
    this._longPressTriggered = false;
    this._longPressPointerId = null;
    this._lastLongPressAt = 0;
    this._resizeFitTimer = null;
    this._resizeSettleTimer = null;
    this._settledCanvasWidth = 0;
    this._settledCanvasAspect = 0;

    // Highlight & Shortest Path sets
    this.focusNeighbors = new Set();
    this.focusHop1Neighbors = new Set();
    this.focusEdgeIds = new Set();
    this.focusHop1EdgeIds = new Set();
    this.pathNodeIds = new Set();
    this.pathEdgeIds = new Set();
    this.pathNodeOrder = [];

    // Image caches
    this._avatarCache = new Map(); // url -> { img, status, tainted }
    this._bgImageCache = { url: '', img: null, status: 'idle', tainted: false };

    // Simulation & Ambient Decor state
    this.alpha = 1;
    this.time = 0;
    this.rafId = null;
    this.stars = this._generateStars(150);
    this.petals = this._generatePetals(42);
    this.fireflies = this._generateFireflies(38);

    this._onKeyDown = (e) => {
      if (e.key === 'Escape' && this.linkDrag) {
        this.cancelLinkMode();
      }
    };
    window.addEventListener('keydown', this._onKeyDown);

    this._bindEvents();
    this._setupResizeObserver();
    this._startLoop();
  }

  _buildStyle(cfg) {
    const base = {
      ...DEFAULT_CUSTOM_STYLE,
      edgeColors: { ...DEFAULT_CUSTOM_STYLE.edgeColors },
    };
    return this._mergeStyle(base, cfg || {});
  }

  _mergeStyle(current, partial) {
    const next = {
      ...current,
      ...partial,
      edgeColors: {
        ...current.edgeColors,
        ...(partial.edgeColors || {}),
      },
    };
    if (!VALID_BG_TYPES.includes(next.bgType)) next.bgType = current.bgType || 'nebula';
    if (!VALID_DECORS.includes(next.decor)) next.decor = current.decor || 'none';
    if (!VALID_SHAPES.includes(next.nodeShape)) next.nodeShape = current.nodeShape || 'circle';
    if (!FONT_STACKS[next.fontFamily]) next.fontFamily = current.fontFamily || 'sans';

    next.bgBlur = clamp(next.bgBlur, 0, 20);
    next.bgDim = clamp(next.bgDim, 0, 0.85);
    next.fontSizeScale = clamp(next.fontSizeScale, 0.75, 1.5);
    next.nodeSizeScale = clamp(next.nodeSizeScale, 0.7, 1.6);
    next.glowStrength = clamp(next.glowStrength, 0, 2);
    next.edgeCurve = clamp(next.edgeCurve, 0, 2);
    next.edgeWidth = clamp(next.edgeWidth, 0.6, 2.5);
    next.showWatermark = Boolean(next.showWatermark);
    next.watermarkText = typeof next.watermarkText === 'string' ? next.watermarkText : '';
    next.bgImage = typeof next.bgImage === 'string' ? next.bgImage.trim() : '';

    // Derive adaptive helpers when bg changes
    const lightBg = isColorLight(next.bg);
    if (!('tagFill' in partial)) {
      next.tagFill = lightBg ? 'rgba(247, 246, 243, 0.94)' : 'rgba(27, 33, 56, 0.92)';
    }
    if (!('orbitRing' in partial)) {
      next.orbitRing = lightBg ? 'rgba(55, 53, 47, 0.11)' : 'rgba(148, 163, 210, 0.14)';
    }
    if (!('groupHalo' in partial)) {
      next.groupHalo = lightBg ? 0.055 : 0.065;
    }
    if (!('bgGlow1' in partial) && next.bgType === 'nebula') {
      next.bgGlow1 = hexToRgba(next.accent || '#7488FF', lightBg ? 0.09 : 0.12);
    }
    if (!('bgGlow2' in partial) && next.bgType === 'nebula') {
      next.bgGlow2 = hexToRgba(next.bg2 || '#F48FB1', lightBg ? 0.08 : 0.09);
    }
    if (!next.edgeColors.default) {
      next.edgeColors.default = lightBg ? 'rgba(55, 53, 47, 0.16)' : 'rgba(176, 192, 240, 0.22)';
    }

    return next;
  }

  _loadBgImage(url) {
    if (!url) {
      this._bgImageCache = { url: '', img: null, status: 'idle', tainted: false };
      return;
    }
    if (this._bgImageCache.url === url && this._bgImageCache.status !== 'error') {
      return;
    }
    const entry = { url, img: null, status: 'loading', tainted: false };
    this._bgImageCache = entry;

    const loadAttempt = (useCors) => {
      const img = new Image();
      if (useCors && !url.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        if (this._bgImageCache !== entry) return;
        entry.img = img;
        entry.status = 'loaded';
        entry.tainted = !useCors && !url.startsWith('data:');
      };
      img.onerror = () => {
        if (this._bgImageCache !== entry) return;
        if (useCors && !url.startsWith('data:')) {
          loadAttempt(false);
        } else {
          entry.status = 'error';
        }
      };
      img.src = url;
    };

    loadAttempt(true);
  }

  _getAvatarEntry(url) {
    if (!url || typeof url !== 'string') return null;
    const clean = url.trim();
    if (!clean) return null;

    let entry = this._avatarCache.get(clean);
    if (entry) return entry;

    entry = { url: clean, img: null, status: 'loading', tainted: false };
    this._avatarCache.set(clean, entry);

    const loadAttempt = (useCors) => {
      const img = new Image();
      if (useCors && !clean.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        entry.img = img;
        entry.status = 'loaded';
        entry.tainted = !useCors && !clean.startsWith('data:');
      };
      img.onerror = () => {
        if (useCors && !clean.startsWith('data:')) {
          loadAttempt(false);
        } else {
          entry.status = 'error';
        }
      };
      img.src = clean;
    };

    loadAttempt(true);
    return entry;
  }

  _generateStars(count) {
    const rand = seededRandom(20261230);
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rand(),
        y: rand(),
        size: 0.5 + rand() * 1.4,
        baseAlpha: 0.14 + rand() * 0.48,
        speed: 0.4 + rand() * 1.6,
        phase: rand() * Math.PI * 2,
      });
    }
    return stars;
  }

  _generatePetals(count) {
    const rand = seededRandom(88482026);
    const palette = [
      ['rgba(255, 182, 206, 0.78)', 'rgba(255, 224, 236, 0.65)'],
      ['rgba(248, 165, 194, 0.72)', 'rgba(255, 214, 229, 0.6)'],
      ['rgba(255, 204, 221, 0.76)', 'rgba(255, 240, 245, 0.7)'],
      ['rgba(244, 143, 177, 0.65)', 'rgba(255, 208, 224, 0.58)'],
    ];
    const petals = [];
    for (let i = 0; i < count; i++) {
      const pair = palette[Math.floor(rand() * palette.length)];
      petals.push({
        x: rand(),
        y: rand(),
        size: 4.2 + rand() * 4.8,
        speedY: 0.016 + rand() * 0.024,
        driftX: 0.005 + rand() * 0.012,
        swayAmp: 14 + rand() * 24,
        swaySpeed: 0.7 + rand() * 1.1,
        rot: rand() * Math.PI * 2,
        rotSpeed: (rand() - 0.5) * 1.4,
        flipPhase: rand() * Math.PI * 2,
        flipSpeed: 1.1 + rand() * 1.5,
        phase: rand() * Math.PI * 2,
        colorA: pair[0],
        colorB: pair[1],
      });
    }
    return petals;
  }

  _generateFireflies(count) {
    const rand = seededRandom(99202611);
    const tints = ['#FFE28A', '#FFF1B8', '#8FF7E4', '#FFD280'];
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({
        baseX: rand(),
        baseY: rand(),
        ampX: 28 + rand() * 68,
        ampY: 22 + rand() * 54,
        freqX: 0.14 + rand() * 0.24,
        freqY: 0.12 + rand() * 0.22,
        phaseX: rand() * Math.PI * 2,
        phaseY: rand() * Math.PI * 2,
        pulseSpeed: 0.9 + rand() * 1.8,
        pulsePhase: rand() * Math.PI * 2,
        size: 1.8 + rand() * 2.4,
        color: tints[Math.floor(rand() * tints.length)],
      });
    }
    return list;
  }

  _setupResizeObserver() {
    let mounted = false;
    const resize = () => {
      if (!this.canvas.parentElement) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const newW = Math.max(200, rect.width);
      const newH = Math.max(200, rect.height);
      const newAspect = newW / newH;

      this.width = newW;
      this.height = newH;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;

      if (!mounted) {
        this._settledCanvasWidth = newW;
        this._settledCanvasAspect = newAspect;
        mounted = true;
        return;
      }

      const prevW = this._settledCanvasWidth;
      const prevAspect = this._settledCanvasAspect;
      const widthJump = prevW > 0 && Math.abs(newW - prevW) > 160;
      const aspectJump =
        prevAspect > 0 && Math.max(newAspect / prevAspect, prevAspect / newAspect) > 1.35;

      if ((widthJump || aspectJump) && this.nodes.length > 0) {
        clearTimeout(this._resizeSettleTimer);
        clearTimeout(this._resizeFitTimer);
        this._resizeFitTimer = setTimeout(() => {
          this._settledCanvasWidth = this.width;
          this._settledCanvasAspect = this.width / Math.max(1, this.height);
          this.fitToView(true);
        }, 180);
      } else {
        clearTimeout(this._resizeSettleTimer);
        this._resizeSettleTimer = setTimeout(() => {
          this._settledCanvasWidth = this.width;
          this._settledCanvasAspect = this.width / Math.max(1, this.height);
        }, 360);
      }
    };
    resize();
    this._resizeObserver = new ResizeObserver(resize);
    if (this.canvas.parentElement) {
      this._resizeObserver.observe(this.canvas.parentElement);
    }
  }

  setTheme(themeName) {
    if (THEMES[themeName]) {
      this.themeName = themeName;
      this.setCustomStyle(THEMES[themeName]);
    }
  }

  setCustomStyle(cfg = {}) {
    if (!cfg || typeof cfg !== 'object') return;
    const prevNodeScale = this.customStyle.nodeSizeScale;
    this.customStyle = this._mergeStyle(this.customStyle, cfg);

    if ('bgImage' in cfg) {
      this._loadBgImage(this.customStyle.bgImage);
    } else if (this.customStyle.bgType === 'image' && this.customStyle.bgImage) {
      this._loadBgImage(this.customStyle.bgImage);
    }

    if (prevNodeScale !== this.customStyle.nodeSizeScale) {
      this._recomputeNodeRadii();
    }
  }

  getCustomStyle() {
    return {
      ...this.customStyle,
      edgeColors: { ...this.customStyle.edgeColors },
    };
  }

  setOptions(partial = {}) {
    Object.assign(this.options, partial);
    if ('highlightDepth' in partial) {
      this.options.highlightDepth = partial.highlightDepth === 2 ? 2 : 1;
      this._updateFocusSets();
    }
    if ('repulsion' in partial || 'linkDistance' in partial || 'clusterStrength' in partial) {
      this.reheat(0.55);
    }
  }

  setLayout(mode) {
    if (!VALID_LAYOUTS.includes(mode)) return;
    this.layoutMode = mode;
    if (mode === 'cluster') {
      this._computeGroupAnchors();
    } else if (mode === 'radial') {
      this._computeRadialLayout();
    } else if (mode === 'tree') {
      this._computeTreeLayout();
    } else if (mode === 'circle') {
      this._computeCircleLayout();
    }
    this.reheat(0.95);
  }

  _recomputeNodeRadii() {
    const globalScale = this.customStyle.nodeSizeScale || 1;
    for (const n of this.nodes) {
      let base = 16;
      if (n.kind === 'tag') {
        base = Math.min(18, 10 + Math.sqrt(n.degree) * 2.2);
      } else if (n.kind === 'database') {
        base = Math.min(34, 21 + Math.sqrt(n.degree) * 3.1);
      } else {
        base = Math.min(30, 14 + Math.sqrt(n.degree) * 3.0);
      }
      n.baseRadius = base;
      const nodeScale = n.sizeScale != null ? clamp(n.sizeScale, 0.6, 2.2) : 1;
      n.radius = base * nodeScale * globalScale;
    }
  }

  setData(rawNodes, rawEdges, { preservePositions = true, fit = true } = {}) {
    const prevPos = new Map();
    if (preservePositions) {
      for (const n of this.nodes) {
        prevPos.set(n.id, { x: n.x, y: n.y, vx: n.vx, vy: n.vy, pinned: n.pinned });
      }
    }

    const count = rawNodes.length;
    const rand = seededRandom(42 + count * 17);

    this.nodes = rawNodes.map((n, idx) => {
      const old = prevPos.get(n.id);
      const angle = (idx / Math.max(count, 1)) * Math.PI * 2;
      const spread = Math.min(340, 80 + Math.sqrt(count) * 44);
      const pinned = typeof n.pinned === 'boolean' ? n.pinned : old ? old.pinned : false;
      const node = {
        ...n,
        x: typeof n.x === 'number' && !old ? n.x : old ? old.x : Math.cos(angle) * spread * (0.4 + rand() * 0.6),
        y: typeof n.y === 'number' && !old ? n.y : old ? old.y : Math.sin(angle) * spread * (0.4 + rand() * 0.6),
        vx: old ? old.vx : 0,
        vy: old ? old.vy : 0,
        pinned,
        degree: 0,
        baseRadius: n.kind === 'database' ? 22 : n.kind === 'tag' ? 12 : 16,
        radius: 16,
        renderAlpha: 1,
      };
      if (node.avatar) {
        this._getAvatarEntry(node.avatar);
      }
      return node;
    });

    this.nodeById = new Map(this.nodes.map((n) => [n.id, n]));
    this.adjacency = new Map(this.nodes.map((n) => [n.id, new Set()]));

    const pairCounts = new Map();
    this.edges = [];
    this.edgeById = new Map();
    for (const e of rawEdges) {
      const s = this.nodeById.get(e.source);
      const t = this.nodeById.get(e.target);
      if (!s || !t || s.id === t.id) continue;
      s.degree++;
      t.degree++;
      this.adjacency.get(s.id).add(t.id);
      this.adjacency.get(t.id).add(s.id);

      const pairKey = s.id < t.id ? `${s.id}|${t.id}` : `${t.id}|${s.id}`;
      const slot = pairCounts.get(pairKey) || 0;
      pairCounts.set(pairKey, slot + 1);

      const edgeObj = {
        ...e,
        sourceNode: s,
        targetNode: t,
        pairKey,
        pairSlot: slot,
      };
      this.edges.push(edgeObj);
      this.edgeById.set(edgeObj.id, edgeObj);
    }

    for (const e of this.edges) {
      e.pairTotal = pairCounts.get(e.pairKey) || 1;
    }

    this._recomputeNodeRadii();

    if (this.selectedNode) {
      this.selectedNode = this.nodeById.get(this.selectedNode.id) || null;
    }
    this.hoveredNode = null;

    // Clean stale highlighted path if nodes vanished
    if (this.pathNodeIds.size > 0) {
      const stillValid = Array.from(this.pathNodeIds).every((id) => this.nodeById.has(id));
      if (!stillValid) {
        this.clearHighlightPath();
      }
    }

    this._updateFocusSets();

    this._computeGroupAnchors();
    if (this.layoutMode === 'radial') {
      this._computeRadialLayout();
    } else if (this.layoutMode === 'tree') {
      this._computeTreeLayout();
    } else if (this.layoutMode === 'circle') {
      this._computeCircleLayout();
    }

    this.alpha = 1;
    const preWarmSteps = preservePositions && prevPos.size > 0 ? 18 : 130;
    for (let i = 0; i < preWarmSteps; i++) {
      this._stepPhysics(true);
    }
    this.alpha = 0.55;

    if (fit) {
      this.fitToView(false);
    }
  }

  _computeGroupAnchors() {
    const groups = Array.from(new Set(this.nodes.map((n) => n.group || '默认')));
    this.groupAnchors.clear();
    const n = groups.length;
    if (n <= 1) {
      if (n === 1) this.groupAnchors.set(groups[0], { x: 0, y: 0 });
      return;
    }
    const radius = Math.min(460, 150 + n * 38);
    groups.forEach((g, idx) => {
      const angle = (idx / n) * Math.PI * 2 - Math.PI / 2;
      this.groupAnchors.set(g, {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
      });
    });
  }

  _computeRadialLayout() {
    this.radialTargets.clear();
    this.radialRadii = [];
    if (this.nodes.length === 0) return;

    let root = this.selectedNode;
    if (!root) {
      root = this.nodes.reduce((best, cur) => (cur.degree > best.degree ? cur : best), this.nodes[0]);
    }

    const depth = new Map();
    const queue = [root.id];
    depth.set(root.id, 0);

    while (queue.length > 0) {
      const cur = queue.shift();
      const d = depth.get(cur);
      const neighbors = this.adjacency.get(cur) || new Set();
      for (const nb of neighbors) {
        if (!depth.has(nb)) {
          depth.set(nb, d + 1);
          queue.push(nb);
        }
      }
    }

    let maxD = 0;
    for (const d of depth.values()) {
      if (d > maxD) maxD = d;
    }

    const rings = new Map();
    for (const n of this.nodes) {
      const ring = depth.has(n.id) ? depth.get(n.id) : maxD + 1;
      if (!rings.has(ring)) rings.set(ring, []);
      rings.get(ring).push(n);
    }

    const ringStep = 148;
    const sortedRingKeys = Array.from(rings.keys()).sort((a, b) => a - b);
    for (const ring of sortedRingKeys) {
      const list = rings.get(ring);
      if (ring === 0) {
        this.radialTargets.set(list[0].id, { x: 0, y: 0 });
        continue;
      }
      const r = ring * ringStep + Math.max(0, (list.length - 10) * 6);
      this.radialRadii.push(r);
      list.sort((a, b) => (a.group || '').localeCompare(b.group || ''));
      list.forEach((node, idx) => {
        const angle = (idx / list.length) * Math.PI * 2 - Math.PI / 2;
        this.radialTargets.set(node.id, {
          x: Math.cos(angle) * r,
          y: Math.sin(angle) * r,
        });
      });
    }
  }

  _computeTreeLayout() {
    this.treeTargets.clear();
    this.treeLevelYs = [];
    if (this.nodes.length === 0) return;

    // Build directed hierarchy / outgoing adjacency maps
    const hierOut = new Map(this.nodes.map((n) => [n.id, []]));
    const hierInCount = new Map(this.nodes.map((n) => [n.id, 0]));
    const dirOut = new Map(this.nodes.map((n) => [n.id, []]));

    for (const e of this.edges) {
      dirOut.get(e.source).push(e.target);
      if (e.type === 'hierarchy') {
        hierOut.get(e.source).push(e.target);
        hierInCount.set(e.target, (hierInCount.get(e.target) || 0) + 1);
      }
    }

    // Choose roots:
    // 1. Nodes with outgoing hierarchy edges and 0 incoming hierarchy edges
    let roots = this.nodes.filter(
      (n) => n.kind !== 'tag' && hierOut.get(n.id).length > 0 && (hierInCount.get(n.id) || 0) === 0
    );
    // 2. Database hub nodes if no hierarchy roots
    if (roots.length === 0) {
      roots = this.nodes.filter((n) => n.kind === 'database');
    }
    // 3. Highest degree node fallback
    if (roots.length === 0) {
      const hub = this.nodes.reduce((best, cur) => (cur.degree > best.degree ? cur : best), this.nodes[0]);
      roots = [hub];
    }

    roots.sort((a, b) => b.degree - a.degree || (a.group || '').localeCompare(b.group || ''));

    const depth = new Map();
    const parents = new Map();
    const bfsFrom = (startIds) => {
      const queue = [];
      for (const id of startIds) {
        if (!depth.has(id)) {
          depth.set(id, 0);
          queue.push(id);
        }
      }
      while (queue.length > 0) {
        const cur = queue.shift();
        const d = depth.get(cur);
        // Prioritize hierarchy children, then outgoing edges, then remaining undirected neighbors
        const orderedNeighbors = [
          ...(hierOut.get(cur) || []),
          ...(dirOut.get(cur) || []),
          ...Array.from(this.adjacency.get(cur) || []),
        ];
        const seen = new Set();
        for (const nb of orderedNeighbors) {
          if (seen.has(nb)) continue;
          seen.add(nb);
          if (!depth.has(nb)) {
            depth.set(nb, d + 1);
            parents.set(nb, cur);
            queue.push(nb);
          }
        }
      }
    };

    bfsFrom(roots.map((r) => r.id));

    // Handle any disconnected components cleanly
    const unvisited = this.nodes
      .filter((n) => !depth.has(n.id))
      .sort((a, b) => b.degree - a.degree);
    for (const u of unvisited) {
      if (!depth.has(u.id)) {
        bfsFrom([u.id]);
      }
    }

    // Group by level
    const levels = new Map();
    let maxDepth = 0;
    for (const n of this.nodes) {
      const d = depth.get(n.id) || 0;
      if (d > maxDepth) maxDepth = d;
      if (!levels.has(d)) levels.set(d, []);
      levels.get(d).push(n);
    }

    const levelGap = 152;
    const totalHeight = maxDepth * levelGap;
    const assignedX = new Map();

    for (let d = 0; d <= maxDepth; d++) {
      const list = levels.get(d) || [];
      if (list.length === 0) continue;

      if (d === 0) {
        list.sort((a, b) => (a.group || '').localeCompare(b.group || '') || b.degree - a.degree);
      } else {
        // Order by parent's X to minimize edge crossings
        list.sort((a, b) => {
          const pxA = assignedX.has(parents.get(a.id)) ? assignedX.get(parents.get(a.id)) : 0;
          const pxB = assignedX.has(parents.get(b.id)) ? assignedX.get(parents.get(b.id)) : 0;
          if (pxA !== pxB) return pxA - pxB;
          return (a.group || '').localeCompare(b.group || '') || (a.label || '').localeCompare(b.label || '');
        });
      }

      const avgR = list.reduce((sum, n) => sum + n.radius, 0) / list.length;
      const nodeGap = Math.max(118, avgR * 2 + 78);
      const rowWidth = (list.length - 1) * nodeGap;
      const y = d * levelGap - totalHeight / 2;
      this.treeLevelYs.push(y);

      list.forEach((node, idx) => {
        const x = idx * nodeGap - rowWidth / 2;
        assignedX.set(node.id, x);
        this.treeTargets.set(node.id, { x, y });
      });
    }
  }

  _computeCircleLayout() {
    this.circleTargets.clear();
    const count = this.nodes.length;
    if (count === 0) {
      this.circleRadius = 0;
      return;
    }
    if (count === 1) {
      this.circleRadius = 0;
      this.circleTargets.set(this.nodes[0].id, { x: 0, y: 0 });
      return;
    }

    const sorted = [...this.nodes].sort((a, b) => {
      const g = (a.group || '默认').localeCompare(b.group || '默认');
      if (g !== 0) return g;
      if (b.degree !== a.degree) return b.degree - a.degree;
      return (a.label || '').localeCompare(b.label || '');
    });

    const avgRadius = sorted.reduce((s, n) => s + n.radius, 0) / count;
    const circumference = count * Math.max(76, avgRadius * 2 + 44);
    const R = Math.max(175, circumference / (Math.PI * 2));
    this.circleRadius = R;

    sorted.forEach((node, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      this.circleTargets.set(node.id, {
        x: Math.cos(angle) * R,
        y: Math.sin(angle) * R,
      });
    });
  }

  reheat(amount = 0.8) {
    this.alpha = Math.max(this.alpha, amount);
  }

  selectNode(nodeId, { flyTo = false } = {}) {
    const node = nodeId ? this.nodeById.get(nodeId) || null : null;
    this.selectedNode = node;
    this._updateFocusSets();
    if (this.layoutMode === 'radial' && node) {
      this._computeRadialLayout();
      this.reheat(0.8);
    }
    if (flyTo && node) {
      this.focusNode(node.id);
    }
    if (this.callbacks.onSelectNode) {
      this.callbacks.onSelectNode(node);
    }
  }

  focusNode(nodeId) {
    const node = this.nodeById.get(nodeId);
    if (!node) return;
    this.targetCamera = {
      x: -node.x,
      y: -node.y,
      scale: Math.max(this.camera.scale, 1.15),
    };
    this.isAnimatingCamera = true;
  }

  panToWorld(wx, wy, animate = false) {
    this.targetCamera = {
      x: -wx,
      y: -wy,
      scale: this.camera.scale,
    };
    if (!animate) {
      this.camera.x = -wx;
      this.camera.y = -wy;
      this.isAnimatingCamera = false;
    } else {
      this.isAnimatingCamera = true;
    }
  }

  zoomBy(factor) {
    const nextScale = Math.max(0.2, Math.min(3.5, this.targetCamera.scale * factor));
    this.targetCamera = {
      x: this.camera.x,
      y: this.camera.y,
      scale: nextScale,
    };
    this.isAnimatingCamera = true;
  }

  getWorldBounds(padding = 60) {
    if (this.nodes.length === 0) {
      const b = { minX: -300, maxX: 300, minY: -220, maxY: 220, width: 600, height: 440 };
      this.worldBounds = b;
      return b;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of this.nodes) {
      minX = Math.min(minX, n.x - n.radius - padding);
      maxX = Math.max(maxX, n.x + n.radius + padding);
      minY = Math.min(minY, n.y - n.radius - padding);
      maxY = Math.max(maxY, n.y + n.radius + padding);
    }
    const b = {
      minX,
      maxX,
      minY,
      maxY,
      width: Math.max(120, maxX - minX),
      height: Math.max(120, maxY - minY),
    };
    this.worldBounds = b;
    return b;
  }

  fitToView(animate = true) {
    if (this.nodes.length === 0) {
      this.targetCamera = { x: 0, y: 0, scale: 1 };
      if (!animate) this.camera = { ...this.targetCamera };
      this.isAnimatingCamera = animate;
      return;
    }

    const bounds = this.getWorldBounds(36);
    const spanX = Math.max(180, bounds.width);
    const spanY = Math.max(180, bounds.height);
    const padX = this.width * 0.8;
    const padY = this.height * 0.78;
    const scale = Math.max(0.25, Math.min(1.45, Math.min(padX / spanX, padY / spanY)));
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;

    this.targetCamera = { x: -cx, y: -cy, scale };
    if (!animate) {
      this.camera = { ...this.targetCamera };
      this.isAnimatingCamera = false;
    } else {
      this.isAnimatingCamera = true;
    }
  }

  // Shortest Path Finder (unweighted BFS across undirected graph)
  findShortestPath(startId, endId) {
    if (!startId || !endId) return null;
    if (!this.nodeById.has(startId) || !this.nodeById.has(endId)) return null;
    if (startId === endId) {
      return { nodeIds: [startId], edgeIds: [] };
    }

    // Build edge-preserving undirected adjacency
    const adjEdges = new Map();
    for (const n of this.nodes) adjEdges.set(n.id, []);
    for (const e of this.edges) {
      adjEdges.get(e.source).push({ next: e.target, edgeId: e.id });
      adjEdges.get(e.target).push({ next: e.source, edgeId: e.id });
    }

    const visited = new Set([startId]);
    const prev = new Map(); // nodeId -> { parentId, edgeId }
    const queue = [startId];

    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur === endId) break;
      for (const step of adjEdges.get(cur) || []) {
        if (!visited.has(step.next)) {
          visited.add(step.next);
          prev.set(step.next, { parentId: cur, edgeId: step.edgeId });
          queue.push(step.next);
        }
      }
    }

    if (!prev.has(endId)) return null;

    const nodeIds = [];
    const edgeIds = [];
    let curr = endId;
    while (curr !== startId) {
      nodeIds.push(curr);
      const step = prev.get(curr);
      edgeIds.push(step.edgeId);
      curr = step.parentId;
    }
    nodeIds.push(startId);
    nodeIds.reverse();
    edgeIds.reverse();
    return { nodeIds, edgeIds };
  }

  setHighlightPath(nodeIds, edgeIds) {
    this.pathNodeIds = new Set(Array.isArray(nodeIds) ? nodeIds : []);
    this.pathEdgeIds = new Set(Array.isArray(edgeIds) ? edgeIds : []);
    this.pathNodeOrder = Array.isArray(nodeIds) ? [...nodeIds] : [];
  }

  clearHighlightPath() {
    this.pathNodeIds.clear();
    this.pathEdgeIds.clear();
    this.pathNodeOrder = [];
  }

  // Programmatic link mode (e.g. triggered from right-click context menu)
  startLinkMode(sourceNodeId) {
    const src = this.nodeById.get(sourceNodeId);
    if (!src) return;
    this.linkDrag = {
      source: src,
      pointerWorld: { x: src.x, y: src.y },
      target: null,
      mode: 'click',
    };
    this.canvas.style.cursor = 'crosshair';
  }

  cancelLinkMode() {
    this.linkDrag = null;
    this.canvas.style.cursor = this.hoveredNode ? 'pointer' : 'grab';
  }

  _updateFocusSets() {
    this.focusNeighbors.clear();
    this.focusHop1Neighbors.clear();
    this.focusEdgeIds.clear();
    this.focusHop1EdgeIds.clear();

    const active = this.hoveredNode || this.selectedNode;
    if (!active) return;

    const maxDepth = this.options.highlightDepth === 2 ? 2 : 1;
    this.focusNeighbors.add(active.id);
    this.focusHop1Neighbors.add(active.id);

    let frontier = new Set([active.id]);
    for (let hop = 1; hop <= maxDepth; hop++) {
      const nextFrontier = new Set();
      for (const e of this.edges) {
        const sIn = frontier.has(e.source);
        const tIn = frontier.has(e.target);
        if (sIn || tIn) {
          this.focusEdgeIds.add(e.id);
          if (hop === 1) {
            this.focusHop1EdgeIds.add(e.id);
            this.focusHop1Neighbors.add(e.source);
            this.focusHop1Neighbors.add(e.target);
          }
          if (!this.focusNeighbors.has(e.source)) {
            this.focusNeighbors.add(e.source);
            nextFrontier.add(e.source);
          }
          if (!this.focusNeighbors.has(e.target)) {
            this.focusNeighbors.add(e.target);
            nextFrontier.add(e.target);
          }
        }
      }
      frontier = nextFrontier;
      if (frontier.size === 0) break;
    }
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.width / 2) / this.camera.scale - this.camera.x,
      y: (sy - this.height / 2) / this.camera.scale - this.camera.y,
    };
  }

  worldToScreen(wx, wy) {
    return {
      x: (wx + this.camera.x) * this.camera.scale + this.width / 2,
      y: (wy + this.camera.y) * this.camera.scale + this.height / 2,
    };
  }

  hitTest(sx, sy) {
    const { x, y } = this.screenToWorld(sx, sy);
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const n = this.nodes[i];
      const dx = x - n.x;
      const dy = y - n.y;
      const hitR = n.radius + 7 / Math.max(0.5, this.camera.scale);
      if (dx * dx + dy * dy <= hitR * hitR) {
        return n;
      }
    }
    return null;
  }

  _clearLongPress() {
    if (this._longPressTimer) {
      clearTimeout(this._longPressTimer);
      this._longPressTimer = null;
    }
    this._longPressPointerId = null;
  }

  _bindEvents() {
    const canvas = this.canvas;

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      // Prevent duplicate native contextmenu right after our touch long-press fired
      if (this._lastLongPressAt && performance.now() - this._lastLongPressAt < 700) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const world = this.screenToWorld(sx, sy);
      const hit = this.hitTest(sx, sy);

      if (this.linkDrag) {
        this.cancelLinkMode();
      }

      if (this.callbacks.onContextMenu) {
        this.callbacks.onContextMenu({
          type: hit ? 'node' : 'canvas',
          node: hit,
          screenX: e.clientX,
          screenY: e.clientY,
          canvasX: sx,
          canvasY: sy,
          worldX: world.x,
          worldY: world.y,
        });
      }
    });

    canvas.addEventListener('pointerdown', (e) => {
      // Ignore right-click so contextmenu handles it cleanly
      if (e.button === 2) return;

      canvas.setPointerCapture(e.pointerId);
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      // If click-based link mode is active, finish or cancel it on pointerdown
      if (this.linkDrag && this.linkDrag.mode === 'click') {
        this._clearLongPress();
        const hitTarget = this.hitTest(sx, sy);
        const source = this.linkDrag.source;
        this.linkDrag = null;
        canvas.style.cursor = hitTarget ? 'pointer' : 'grab';
        if (hitTarget && hitTarget.id !== source.id && this.callbacks.onLinkDragComplete) {
          this.callbacks.onLinkDragComplete(source, hitTarget);
        }
        return;
      }

      this.activePointers.set(e.pointerId, { x: sx, y: sy });
      this.isAnimatingCamera = false;

      if (this.activePointers.size >= 2) {
        this._clearLongPress();
        this._longPressTriggered = false;
        this.dragNode = null;
        this.isPanning = false;
        this.linkDrag = null;
        this.lastPinchDist = this._getPinchDistance();
        return;
      }

      this._clearLongPress();
      this._longPressTriggered = false;
      this.pointerDownPos = { x: sx, y: sy };
      this.lastPointerPos = { x: sx, y: sy };
      this.didDrag = false;

      const hit = this.hitTest(sx, sy);
      if (hit && e.shiftKey) {
        // Shift+Drag Visual Link Drawing
        const world = this.screenToWorld(sx, sy);
        this.linkDrag = {
          source: hit,
          pointerWorld: world,
          target: null,
          mode: 'shift',
        };
        canvas.style.cursor = 'crosshair';
        return;
      }

      // Touch / Pen Long-Press Context Menu (~480ms)
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        const lpPointerId = e.pointerId;
        const lpClientX = e.clientX;
        const lpClientY = e.clientY;
        const lpSx = sx;
        const lpSy = sy;
        this._longPressPointerId = lpPointerId;
        this._longPressTimer = setTimeout(() => {
          if (this.activePointers.size !== 1 || this._longPressPointerId !== lpPointerId) {
            return;
          }
          this._longPressTimer = null;
          this._longPressPointerId = null;
          this._longPressTriggered = true;
          this._lastLongPressAt = performance.now();
          this.dragNode = null;
          this.isPanning = false;
          this.didDrag = true;
          canvas.style.cursor = 'grab';

          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            try {
              navigator.vibrate(12);
            } catch (_err) {
              // Ignore restricted haptic environments
            }
          }

          const world = this.screenToWorld(lpSx, lpSy);
          const lpHit = this.hitTest(lpSx, lpSy);
          if (this.callbacks.onContextMenu) {
            this.callbacks.onContextMenu({
              type: lpHit ? 'node' : 'canvas',
              node: lpHit,
              screenX: lpClientX,
              screenY: lpClientY,
              canvasX: lpSx,
              canvasY: lpSy,
              worldX: world.x,
              worldY: world.y,
            });
          }
        }, 480);
      }

      if (hit) {
        this.dragNode = hit;
        canvas.style.cursor = 'grabbing';
        this.reheat(0.35);
      } else {
        this.isPanning = true;
        canvas.style.cursor = 'grabbing';
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: sx, y: sy });
      }

      // Two-finger pinch zoom
      if (this.activePointers.size === 2) {
        this._clearLongPress();
        const dist = this._getPinchDistance();
        if (this.lastPinchDist && dist > 10) {
          const factor = dist / this.lastPinchDist;
          this.camera.scale = Math.max(0.2, Math.min(3.5, this.camera.scale * factor));
          this.targetCamera = { ...this.camera };
        }
        this.lastPinchDist = dist;
        return;
      }

      if (this._longPressTriggered) {
        this.lastPointerPos = { x: sx, y: sy };
        return;
      }

      // Visual link targeting beam update
      if (this.linkDrag) {
        this.linkDrag.pointerWorld = this.screenToWorld(sx, sy);
        const hit = this.hitTest(sx, sy);
        this.linkDrag.target = hit && hit.id !== this.linkDrag.source.id ? hit : null;
        canvas.style.cursor = 'crosshair';
        this.lastPointerPos = { x: sx, y: sy };
        return;
      }

      const moveDist = Math.hypot(sx - this.pointerDownPos.x, sy - this.pointerDownPos.y);
      if (this._longPressTimer && e.pointerId === this._longPressPointerId) {
        if (moveDist > 8) {
          this._clearLongPress();
        } else {
          // Hold steady during tiny touch jitter before crossing long-press threshold
          this.lastPointerPos = { x: sx, y: sy };
          return;
        }
      }

      const dx = sx - this.lastPointerPos.x;
      const dy = sy - this.lastPointerPos.y;
      if (moveDist > 4) {
        this.didDrag = true;
      }

      if (this.dragNode) {
        const world = this.screenToWorld(sx, sy);
        this.dragNode.x = world.x;
        this.dragNode.y = world.y;
        this.dragNode.vx = 0;
        this.dragNode.vy = 0;
        this.reheat(0.25);
      } else if (this.isPanning) {
        this.camera.x += dx / this.camera.scale;
        this.camera.y += dy / this.camera.scale;
        this.targetCamera = { ...this.camera };
      } else {
        const hit = this.hitTest(sx, sy);
        if (hit !== this.hoveredNode) {
          this.hoveredNode = hit;
          this._updateFocusSets();
          canvas.style.cursor = hit ? 'pointer' : 'grab';
          if (this.callbacks.onHoverNode) {
            this.callbacks.onHoverNode(hit);
          }
        }
      }

      this.lastPointerPos = { x: sx, y: sy };
    });

    const endPointer = (e) => {
      if (e.button === 2) return;

      this._clearLongPress();
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.lastPinchDist = null;
      }

      if (this._longPressTriggered) {
        if (this.activePointers.size === 0) {
          this._longPressTriggered = false;
        }
        this.dragNode = null;
        this.isPanning = false;
        canvas.style.cursor = this.hoveredNode ? 'pointer' : 'grab';
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      // Finish Shift+Drag link drawing
      if (this.linkDrag && this.linkDrag.mode === 'shift') {
        const source = this.linkDrag.source;
        const hitTarget = this.hitTest(sx, sy);
        const target =
          hitTarget && hitTarget.id !== source.id ? hitTarget : this.linkDrag.target;
        this.linkDrag = null;
        canvas.style.cursor = this.hoveredNode ? 'pointer' : 'grab';
        if (target && target.id !== source.id && this.callbacks.onLinkDragComplete) {
          this.callbacks.onLinkDragComplete(source, target);
        }
        return;
      }

      if (!this.didDrag && this.activePointers.size === 0 && !this.linkDrag) {
        const hit = this.hitTest(sx, sy);
        const now = performance.now();
        if (hit && hit.id === this.lastClickNodeId && now - this.lastClickTime < 340) {
          hit.pinned = !hit.pinned;
          this.reheat(0.25);
          if (this.callbacks.onPinToggle) {
            this.callbacks.onPinToggle(hit);
          }
        } else {
          this.selectNode(hit ? hit.id : null, { flyTo: false });
        }
        this.lastClickTime = now;
        this.lastClickNodeId = hit ? hit.id : null;
      }

      this.dragNode = null;
      this.isPanning = false;
      canvas.style.cursor = this.hoveredNode ? 'pointer' : 'grab';
    };

    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('pointerleave', () => {
      if (!this.dragNode && !this.isPanning && !this.linkDrag) {
        this.hoveredNode = null;
        this._updateFocusSets();
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.isAnimatingCamera = false;
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;

        const before = this.screenToWorld(sx, sy);
        const zoomFactor = Math.exp(-e.deltaY * 0.0012);
        const newScale = Math.max(0.18, Math.min(3.8, this.camera.scale * zoomFactor));
        this.camera.scale = newScale;

        this.camera.x = (sx - this.width / 2) / newScale - before.x;
        this.camera.y = (sy - this.height / 2) / newScale - before.y;
        this.targetCamera = { ...this.camera };
      },
      { passive: false }
    );
  }

  _getPinchDistance() {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  _stepPhysics(isPreWarm = false) {
    if (this.alpha < 0.004 && !isPreWarm) return;

    const nodes = this.nodes;
    const edges = this.edges;
    const n = nodes.length;
    if (n === 0) return;

    const alpha = isPreWarm ? 0.6 : this.alpha;
    const isStructured =
      this.layoutMode === 'radial' || this.layoutMode === 'tree' || this.layoutMode === 'circle';
    const repFactor =
      this.layoutMode === 'circle'
        ? 0.12
        : this.layoutMode === 'tree'
          ? 0.25
          : this.layoutMode === 'radial'
            ? 0.45
            : 1;
    const repulsion = this.options.repulsion * repFactor;
    const linkDist = this.options.linkDistance;
    const damping = 0.82;

    // 1. Pairwise repulsion & soft collision avoidance
    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < n; j++) {
        const b = nodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let distSq = dx * dx + dy * dy;
        if (distSq < 1) {
          dx = (Math.random() - 0.5) * 2;
          dy = (Math.random() - 0.5) * 2;
          distSq = dx * dx + dy * dy;
        }
        const dist = Math.sqrt(distSq);

        if (dist < 820 && repulsion > 0) {
          const force = (repulsion * alpha) / (distSq + 180);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }

        const pad = isStructured ? 24 : 54;
        const minDist = a.radius + b.radius + pad;
        if (dist < minDist) {
          const overlap = (minDist - dist) * (isStructured ? 0.18 : 0.25) * alpha;
          const cx = (dx / dist) * overlap;
          const cy = (dy / dist) * overlap;
          a.vx -= cx;
          a.vy -= cy;
          b.vx += cx;
          b.vy += cy;
        }
      }
    }

    // 2. Spring link attraction (organic force & cluster modes)
    if (!isStructured) {
      for (const e of edges) {
        const s = e.sourceNode;
        const t = e.targetNode;
        const dx = t.x - s.x;
        const dy = t.y - s.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const targetDist =
          e.type === 'tag'
            ? linkDist * 0.78
            : e.type === 'hierarchy'
              ? linkDist * 0.9
              : linkDist * 1.15;
        const stiffness = e.type === 'relation' ? 0.048 : e.type === 'hierarchy' ? 0.042 : 0.025;
        const force = (dist - targetDist) * stiffness * alpha;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        s.vx += fx;
        s.vy += fy;
        t.vx -= fx;
        t.vy -= fy;
      }
    }

    // 3. Layout-specific guiding forces
    for (const node of nodes) {
      if (this.layoutMode === 'radial') {
        const target = this.radialTargets.get(node.id);
        if (target) {
          node.vx += (target.x - node.x) * 0.14 * alpha;
          node.vy += (target.y - node.y) * 0.14 * alpha;
        }
      } else if (this.layoutMode === 'tree') {
        const target = this.treeTargets.get(node.id);
        if (target) {
          node.vx += (target.x - node.x) * 0.16 * alpha;
          node.vy += (target.y - node.y) * 0.16 * alpha;
        }
      } else if (this.layoutMode === 'circle') {
        const target = this.circleTargets.get(node.id);
        if (target) {
          node.vx += (target.x - node.x) * 0.18 * alpha;
          node.vy += (target.y - node.y) * 0.18 * alpha;
        }
      } else if (this.layoutMode === 'cluster') {
        const anchor = this.groupAnchors.get(node.group || '默认') || { x: 0, y: 0 };
        node.vx += (anchor.x - node.x) * 0.065 * alpha;
        node.vy += (anchor.y - node.y) * 0.065 * alpha;
      } else {
        node.vx += -node.x * 0.012 * alpha;
        node.vy += -node.y * 0.012 * alpha;
        if (this.options.clusterStrength > 0) {
          const anchor = this.groupAnchors.get(node.group || '默认');
          if (anchor) {
            node.vx += (anchor.x * 0.45 - node.x) * this.options.clusterStrength * 0.12 * alpha;
            node.vy += (anchor.y * 0.45 - node.y) * this.options.clusterStrength * 0.12 * alpha;
          }
        }
      }
    }

    // 4. Integrate velocities
    for (const node of nodes) {
      if (node === this.dragNode || node.pinned) {
        node.vx = 0;
        node.vy = 0;
        continue;
      }
      node.vx *= damping;
      node.vy *= damping;

      const speed = Math.hypot(node.vx, node.vy);
      if (speed > 28) {
        node.vx = (node.vx / speed) * 28;
        node.vy = (node.vy / speed) * 28;
      }

      node.x += node.vx;
      node.y += node.vy;
    }

    if (!isPreWarm) {
      this.alpha *= 0.985;
    }
  }

  _startLoop() {
    const tick = (now) => {
      this.time = now * 0.001;

      if (this.isAnimatingCamera) {
        const ease = 0.12;
        this.camera.x += (this.targetCamera.x - this.camera.x) * ease;
        this.camera.y += (this.targetCamera.y - this.camera.y) * ease;
        this.camera.scale += (this.targetCamera.scale - this.camera.scale) * ease;
        if (
          Math.abs(this.targetCamera.x - this.camera.x) < 0.2 &&
          Math.abs(this.targetCamera.y - this.camera.y) < 0.2 &&
          Math.abs(this.targetCamera.scale - this.camera.scale) < 0.001
        ) {
          this.camera = { ...this.targetCamera };
          this.isAnimatingCamera = false;
        }
      }

      this._stepPhysics(false);
      this._render(this.ctx, this.width, this.height, this.dpr);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _getEdgeControlPoint(e) {
    const sx = e.sourceNode.x;
    const sy = e.sourceNode.y;
    const tx = e.targetNode.x;
    const ty = e.targetNode.y;
    const mx = (sx + tx) / 2;
    const my = (sy + ty) / 2;

    const curveMult = this.customStyle.edgeCurve;
    if (curveMult <= 0.001) {
      return { cx: mx, cy: my, hasCurve: false };
    }

    const dx = tx - sx;
    const dy = ty - sy;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;

    let curveOffset = 0;
    if (e.pairTotal > 1) {
      const centered = e.pairSlot - (e.pairTotal - 1) / 2;
      const sign = e.source < e.target ? 1 : -1;
      curveOffset = centered * 42 * sign;
    } else if (this.layoutMode === 'circle') {
      // Gentle inward-arcing chord for character relationship rings
      const toCenterDot = -mx * nx + -my * ny;
      const inwardSign = toCenterDot >= 0 ? 1 : -1;
      curveOffset = Math.min(34, dist * 0.1) * inwardSign;
    } else if (e.type === 'relation' || e.type === 'mention') {
      curveOffset = Math.min(22, dist * 0.08);
    } else if (curveMult > 1.05) {
      curveOffset = Math.min(16, dist * 0.05);
    }

    curveOffset *= curveMult;

    return {
      cx: mx + nx * curveOffset,
      cy: my + ny * curveOffset,
      hasCurve: Math.abs(curveOffset) > 0.5,
    };
  }

  _getFontStack() {
    return FONT_STACKS[this.customStyle.fontFamily] || FONT_STACKS.sans;
  }

  _getNodeShape(node) {
    if (node.shape && VALID_SHAPES.includes(node.shape)) return node.shape;
    if (node.kind === 'tag') return 'diamond';
    return this.customStyle.nodeShape || 'circle';
  }

  _traceNodeShape(ctx, shape, x, y, r) {
    ctx.beginPath();
    if (shape === 'rounded') {
      const w = r * 2.02;
      const h = r * 1.88;
      const rad = r * 0.44;
      const left = x - w / 2;
      const top = y - h / 2;
      ctx.moveTo(left + rad, top);
      ctx.arcTo(left + w, top, left + w, top + h, rad);
      ctx.arcTo(left + w, top + h, left, top + h, rad);
      ctx.arcTo(left, top + h, left, top, rad);
      ctx.arcTo(left, top, left + w, top, rad);
      ctx.closePath();
      return;
    }
    if (shape === 'hexagon') {
      const hr = r * 1.12;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 2;
        const px = x + Math.cos(a) * hr;
        const py = y + Math.sin(a) * hr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      return;
    }
    if (shape === 'diamond') {
      const dr = r * 1.18;
      ctx.moveTo(x, y - dr);
      ctx.lineTo(x + dr, y);
      ctx.lineTo(x, y + dr);
      ctx.lineTo(x - dr, y);
      ctx.closePath();
      return;
    }
    if (shape === 'star') {
      const outer = r * 1.24;
      const inner = r * 0.58;
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? outer : inner;
        const px = x + Math.cos(a) * rad;
        const py = y + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      return;
    }
    if (shape === 'heart') {
      const s = r * 1.14;
      ctx.moveTo(x, y - 0.34 * s);
      ctx.bezierCurveTo(
        x + 0.06 * s, y - 1.02 * s,
        x + 1.18 * s, y - 0.94 * s,
        x + 1.12 * s, y - 0.04 * s
      );
      ctx.bezierCurveTo(
        x + 1.06 * s, y + 0.48 * s,
        x + 0.45 * s, y + 0.78 * s,
        x, y + 0.98 * s
      );
      ctx.bezierCurveTo(
        x - 0.45 * s, y + 0.78 * s,
        x - 1.06 * s, y + 0.48 * s,
        x - 1.12 * s, y - 0.04 * s
      );
      ctx.bezierCurveTo(
        x - 1.18 * s, y - 0.94 * s,
        x - 0.06 * s, y - 1.02 * s,
        x, y - 0.34 * s
      );
      ctx.closePath();
      return;
    }
    // Default: circle
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }

  _getEdgeLineStyle(e) {
    if (e.lineStyle && ['solid', 'dashed', 'dotted', 'double'].includes(e.lineStyle)) {
      return e.lineStyle;
    }
    if (e.type === 'hierarchy') return 'dashed';
    if (e.type === 'mention') return 'dotted';
    return 'solid';
  }

  _resolveEdgeColor(e, isDirectlyHighlighted, isPathEdge) {
    const ec = this.customStyle.edgeColors;
    if (isPathEdge) {
      return e.color || ec.highlight || this.customStyle.accent || '#FFD166';
    }
    if (e.color) {
      return e.color;
    }
    if (isDirectlyHighlighted) {
      return e.type === 'relation'
        ? e.sourceNode.color || ec.highlight
        : ec.highlight || this.customStyle.accent;
    }
    if (e.type === 'relation') return ec.relation;
    if (e.type === 'hierarchy') return ec.hierarchy;
    if (e.type === 'mention') return ec.mention;
    if (e.type === 'tag') return ec.tag;
    return ec.default;
  }

  _renderBackground(ctx, width, height, { skipTaintedImages = false } = {}) {
    const style = this.customStyle;

    // 1. Base background fill
    if (style.bgType === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, style.bg);
      grad.addColorStop(1, style.bg2 || style.bg);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.fillStyle = style.bg;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Background Image
    if (style.bgType === 'image' && this._bgImageCache.status === 'loaded' && this._bgImageCache.img) {
      if (!skipTaintedImages || !this._bgImageCache.tainted) {
        const img = this._bgImageCache.img;
        const blur = style.bgBlur || 0;
        const bleed = 1 + blur * 0.018;
        const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight) * bleed;
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const dx = (width - dw) / 2;
        const dy = (height - dh) / 2;

        ctx.save();
        if (blur > 0) {
          ctx.filter = `blur(${blur}px)`;
        }
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.filter = 'none';
        ctx.restore();
      }
      if (style.bgDim > 0) {
        ctx.fillStyle = `rgba(0, 0, 0, ${style.bgDim})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    // 3. Nebula soft radial glows
    if (style.bgType === 'nebula') {
      const g1Color = style.bgGlow1 || hexToRgba(style.accent || '#7488FF', 0.11);
      const g2Color = style.bgGlow2 || hexToRgba(style.bg2 || '#F48FB1', 0.08);

      const g1 = ctx.createRadialGradient(
        width * 0.28,
        height * 0.3,
        10,
        width * 0.28,
        height * 0.3,
        Math.max(width, height) * 0.55
      );
      g1.addColorStop(0, g1Color);
      g1.addColorStop(1, 'transparent');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const g2 = ctx.createRadialGradient(
        width * 0.76,
        height * 0.72,
        10,
        width * 0.76,
        height * 0.72,
        Math.max(width, height) * 0.48
      );
      g2.addColorStop(0, g2Color);
      g2.addColorStop(1, 'transparent');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);
    }
  }

  _renderAmbientDecor(ctx, width, height) {
    const decor = this.customStyle.decor;
    if (!decor || decor === 'none') return;

    const lightBg = isColorLight(this.customStyle.bg) && this.customStyle.bgType !== 'image';

    if (decor === 'stars') {
      const parallaxX = (this.camera.x * 0.04) % width;
      const parallaxY = (this.camera.y * 0.04) % height;
      const starRgb = lightBg ? '140, 126, 175' : '225, 235, 255';
      for (const s of this.stars) {
        const px = ((s.x * width + parallaxX) % width + width) % width;
        const py = ((s.y * height + parallaxY) % height + height) % height;
        const twinkle = 0.65 + 0.35 * Math.sin(this.time * s.speed + s.phase);
        ctx.fillStyle = `rgba(${starRgb}, ${(s.baseAlpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (decor === 'dots') {
      const spacing = 28 * Math.max(0.5, Math.min(1.6, this.camera.scale));
      const offsetX = (((width / 2 + this.camera.x * this.camera.scale) % spacing) + spacing) % spacing;
      const offsetY = (((height / 2 + this.camera.y * this.camera.scale) % spacing) + spacing) % spacing;
      ctx.fillStyle = lightBg ? 'rgba(55, 53, 47, 0.1)' : 'rgba(255, 255, 255, 0.075)';
      for (let x = offsetX; x < width; x += spacing) {
        for (let y = offsetY; y < height; y += spacing) {
          ctx.fillRect(x, y, 1.5, 1.5);
        }
      }
      return;
    }

    if (decor === 'grid') {
      const spacing = 36 * Math.max(0.5, Math.min(1.6, this.camera.scale));
      const offsetX = (((width / 2 + this.camera.x * this.camera.scale) % spacing) + spacing) % spacing;
      const offsetY = (((height / 2 + this.camera.y * this.camera.scale) % spacing) + spacing) % spacing;
      ctx.save();
      ctx.strokeStyle = lightBg ? 'rgba(92, 74, 52, 0.075)' : 'rgba(220, 230, 255, 0.055)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = offsetX; x < width; x += spacing) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = offsetY; y < height; y += spacing) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (decor === 'petals') {
      ctx.save();
      for (const p of this.petals) {
        const yFrac = (p.y + this.time * p.speedY) % 1;
        const xFrac = (p.x + this.time * p.driftX) % 1;
        const px = xFrac * width + Math.sin(this.time * p.swaySpeed + p.phase) * p.swayAmp;
        const py = yFrac * (height + 40) - 20;
        const rot = p.rot + this.time * p.rotSpeed;
        const flip = 0.45 + 0.55 * Math.abs(Math.cos(this.time * p.flipSpeed + p.flipPhase));
        const sz = p.size;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.scale(1, flip);

        const grad = ctx.createRadialGradient(-sz * 0.2, -sz * 0.2, 0.5, 0, 0, sz * 1.4);
        grad.addColorStop(0, p.colorB);
        grad.addColorStop(1, p.colorA);
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.moveTo(0, -sz);
        ctx.bezierCurveTo(sz * 0.9, -sz * 0.65, sz * 0.85, sz * 0.55, 0, sz);
        ctx.bezierCurveTo(-sz * 0.85, sz * 0.55, -sz * 0.9, -sz * 0.65, 0, -sz);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (decor === 'fireflies') {
      ctx.save();
      for (const f of this.fireflies) {
        const fx =
          ((f.baseX * width + Math.sin(this.time * f.freqX + f.phaseX) * f.ampX) % width + width) %
          width;
        const fy =
          ((f.baseY * height + Math.cos(this.time * f.freqY + f.phaseY) * f.ampY) % height + height) %
          height;
        const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(this.time * f.pulseSpeed + f.pulsePhase));
        const glowR = f.size * (4.5 + pulse * 3.5);

        const halo = ctx.createRadialGradient(fx, fy, 0, fx, fy, glowR);
        halo.addColorStop(0, hexToRgba(f.color, 0.55 * pulse));
        halo.addColorStop(0.4, hexToRgba(f.color, 0.18 * pulse));
        halo.addColorStop(1, 'transparent');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(fx, fy, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = hexToRgba('#FFFFFF', 0.85 * pulse);
        ctx.beginPath();
        ctx.arc(fx, fy, f.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawDoubleQuadratic(ctx, s, cx, cy, t, offset) {
    // Compute approximate perpendicular normal from midpoint tangent
    const dx = t.x - s.x;
    const dy = t.y - s.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * offset;
    const ny = (dx / len) * offset;

    ctx.beginPath();
    ctx.moveTo(s.x + nx, s.y + ny);
    ctx.quadraticCurveTo(cx + nx, cy + ny, t.x + nx, t.y + ny);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(s.x - nx, s.y - ny);
    ctx.quadraticCurveTo(cx - nx, cy - ny, t.x - nx, t.y - ny);
    ctx.stroke();
  }

  _renderLinkDragBeam(ctx) {
    if (!this.linkDrag) return;
    const { source, pointerWorld, target } = this.linkDrag;
    const endX = target ? target.x : pointerWorld.x;
    const endY = target ? target.y : pointerWorld.y;
    const beamColor = this.customStyle.accent || this.customStyle.edgeColors.highlight || '#7C9CFF';

    ctx.save();
    ctx.strokeStyle = beamColor;
    ctx.lineWidth = 2.6 / Math.sqrt(this.camera.scale);
    ctx.lineCap = 'round';
    ctx.setLineDash([8 / Math.sqrt(this.camera.scale), 6 / Math.sqrt(this.camera.scale)]);
    ctx.lineDashOffset = -this.time * 42;
    ctx.shadowColor = beamColor;
    ctx.shadowBlur = 14;

    ctx.beginPath();
    ctx.moveTo(source.x, source.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Arrowhead at cursor / target
    const dx = endX - source.x;
    const dy = endY - source.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > source.radius + 8) {
      const ux = dx / dist;
      const uy = dy / dist;
      const tipX = target ? endX - ux * (target.radius + 4) : endX;
      const tipY = target ? endY - uy * (target.radius + 4) : endY;
      const arrowLen = 10;
      const arrowW = 5;
      ctx.fillStyle = beamColor;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - ux * arrowLen - uy * arrowW, tipY - uy * arrowLen + ux * arrowW);
      ctx.lineTo(tipX - ux * arrowLen + uy * arrowW, tipY - uy * arrowLen - ux * arrowW);
      ctx.closePath();
      ctx.fill();
    }

    // Glowing snap halo on hovered target node
    if (target) {
      const pulse = 1 + 0.14 * Math.sin(this.time * 8);
      ctx.strokeStyle = beamColor;
      ctx.lineWidth = 2.5 / Math.sqrt(this.camera.scale);
      ctx.beginPath();
      ctx.arc(target.x, target.y, (target.radius + 7) * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderWatermark(ctx, width, height) {
    const style = this.customStyle;
    if (!style.showWatermark || !style.watermarkText) return;

    const lightBg = isColorLight(style.bg) && style.bgType !== 'image';
    ctx.save();
    ctx.font = `500 12px ${this._getFontStack()}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = lightBg ? 'rgba(55, 53, 47, 0.42)' : 'rgba(230, 236, 255, 0.44)';
    ctx.shadowColor = style.labelShadow || 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 4;
    ctx.fillText(style.watermarkText, width - 18, height - 14);
    ctx.restore();
  }

  _render(ctx, width, height, dpr, { skipTaintedImages = false } = {}) {
    const style = this.customStyle;
    const fontStack = this._getFontStack();
    const hasPath = this.pathNodeIds.size > 0;
    const hasHoverOrSelect = Boolean(this.hoveredNode || this.selectedNode);
    const hasFocus = hasPath || hasHoverOrSelect;
    const lightBg = isColorLight(style.bg) && style.bgType !== 'image';

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Background & Ambient Decor
    this._renderBackground(ctx, width, height, { skipTaintedImages });
    this._renderAmbientDecor(ctx, width, height);

    // World transform
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(this.camera.scale, this.camera.scale);
    ctx.translate(this.camera.x, this.camera.y);

    // 2. Layout Guides (Radial Orbits / Circle Ring / Cluster Auras)
    if (this.layoutMode === 'radial' && this.radialRadii.length > 0) {
      ctx.save();
      ctx.strokeStyle = style.orbitRing;
      ctx.lineWidth = 1 / this.camera.scale;
      ctx.setLineDash([4 / this.camera.scale, 6 / this.camera.scale]);
      for (const r of this.radialRadii) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (this.layoutMode === 'circle' && this.circleRadius > 0) {
      ctx.save();
      ctx.strokeStyle = style.orbitRing;
      ctx.lineWidth = 1.1 / this.camera.scale;
      ctx.setLineDash([5 / this.camera.scale, 7 / this.camera.scale]);
      ctx.beginPath();
      ctx.arc(0, 0, this.circleRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.layoutMode === 'cluster' && this.groupAnchors.size > 1) {
      const groupColors = new Map();
      for (const node of this.nodes) {
        if (!groupColors.has(node.group)) groupColors.set(node.group, node.color);
      }
      for (const [groupName, anchor] of this.groupAnchors.entries()) {
        const col = groupColors.get(groupName) || style.accent || '#7C9CFF';
        const grad = ctx.createRadialGradient(anchor.x, anchor.y, 10, anchor.x, anchor.y, 175);
        grad.addColorStop(0, hexToRgba(col, style.groupHalo * 2.2));
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(anchor.x, anchor.y, 175, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = `600 ${Math.max(11, (13 * style.fontSizeScale) / Math.sqrt(this.camera.scale))}px ${fontStack}`;
        ctx.fillStyle = hexToRgba(col, 0.58);
        ctx.textAlign = 'center';
        ctx.fillText(groupName, anchor.x, anchor.y - 110);
      }
    }

    // 3. Render Edges
    for (const e of this.edges) {
      const isPathEdge = hasPath && this.pathEdgeIds.has(e.id);
      const isHoverFocusEdge = hasHoverOrSelect && this.focusEdgeIds.has(e.id);
      const isHop1Edge = hasHoverOrSelect && this.focusHop1EdgeIds.has(e.id);
      const isDirectlyHighlighted = isPathEdge || isHoverFocusEdge;
      const isFocused = !hasFocus || isDirectlyHighlighted;

      const s = e.sourceNode;
      const t = e.targetNode;
      const { cx, cy } = this._getEdgeControlPoint(e);
      const lineStyle = this._getEdgeLineStyle(e);
      const strokeColor = this._resolveEdgeColor(e, isDirectlyHighlighted, isPathEdge);

      ctx.save();
      let edgeAlpha = 1;
      if (!isFocused) {
        edgeAlpha = hasPath ? 0.08 : 0.1;
      } else if (isPathEdge) {
        edgeAlpha = 0.98;
      } else if (isHoverFocusEdge) {
        edgeAlpha = isHop1Edge ? 0.92 : 0.58;
      }
      ctx.globalAlpha = edgeAlpha;
      ctx.strokeStyle = strokeColor;

      const customEdgeW = typeof e.width === 'number' && e.width > 0 ? e.width : e.type === 'relation' ? 1.5 : 1.1;
      const baseWidth = customEdgeW * style.edgeWidth;
      const finalLineWidth = isPathEdge
        ? Math.max(2.8, baseWidth * 1.65) / Math.sqrt(this.camera.scale)
        : isDirectlyHighlighted
          ? Math.max(2.1, baseWidth * 1.3) / Math.sqrt(this.camera.scale)
          : baseWidth / Math.sqrt(this.camera.scale);
      ctx.lineWidth = finalLineWidth;

      if (isPathEdge) {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 12 * Math.max(0.5, style.glowStrength);
      }

      if (lineStyle === 'dashed') {
        ctx.setLineDash([6, 4]);
      } else if (lineStyle === 'dotted') {
        ctx.lineCap = 'round';
        ctx.setLineDash([2, 4.5]);
      }

      if (lineStyle === 'double') {
        ctx.lineWidth = Math.max(0.9, finalLineWidth * 0.72);
        this._drawDoubleQuadratic(ctx, s, cx, cy, t, Math.max(1.8, finalLineWidth * 1.1));
      } else {
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.quadraticCurveTo(cx, cy, t.x, t.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;

      // Arrowhead near target circumference
      if (
        this.options.showArrows &&
        e.type !== 'tag' &&
        (isDirectlyHighlighted || this.camera.scale > 0.55)
      ) {
        const txVec = t.x - cx;
        const tyVec = t.y - cy;
        const tLen = Math.hypot(txVec, tyVec) || 1;
        const ux = txVec / tLen;
        const uy = tyVec / tLen;
        const tipX = t.x - ux * (t.radius + 3.5);
        const tipY = t.y - uy * (t.radius + 3.5);
        const arrowLen = isPathEdge ? 9.5 : isDirectlyHighlighted ? 8.5 : 6.5;
        const arrowWidth = isPathEdge ? 4.8 : isDirectlyHighlighted ? 4.2 : 3.2;

        ctx.fillStyle = strokeColor;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(tipX - ux * arrowLen - uy * arrowWidth, tipY - uy * arrowLen + ux * arrowWidth);
        ctx.lineTo(tipX - ux * arrowLen + uy * arrowWidth, tipY - uy * arrowLen - ux * arrowWidth);
        ctx.closePath();
        ctx.fill();
      }

      // Animated luminous energy particles along highlighted or path edges
      if (this.options.animateParticles && (isPathEdge || isHop1Edge)) {
        const particleCount = isPathEdge ? 2 : 1;
        for (let k = 0; k < particleCount; k++) {
          const speed = isPathEdge ? 0.62 : 0.48;
          const p = (this.time * speed + e.pairSlot * 0.33 + k * 0.5) % 1;
          const inv = 1 - p;
          const px = inv * inv * s.x + 2 * inv * p * cx + p * p * t.x;
          const py = inv * inv * s.y + 2 * inv * p * cy + p * p * t.y;

          ctx.fillStyle = '#FFFFFF';
          ctx.shadowColor = strokeColor;
          ctx.shadowBlur = isPathEdge ? 14 : 10;
          ctx.beginPath();
          ctx.arc(px, py, (isPathEdge ? 3.4 : 2.7) / Math.sqrt(this.camera.scale), 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      // Edge relation pill label
      if (
        this.options.showEdgeLabels &&
        e.label &&
        e.type !== 'tag' &&
        (isPathEdge ||
          isHop1Edge ||
          (e.type === 'relation' && this.camera.scale >= 0.72) ||
          (isDirectlyHighlighted && this.camera.scale >= 0.55))
      ) {
        const lx = 0.25 * s.x + 0.5 * cx + 0.25 * t.x;
        const ly = 0.25 * s.y + 0.5 * cy + 0.25 * t.y;
        const fontSize = Math.max(
          9.5,
          Math.min(13.5, (10.5 * style.fontSizeScale) / Math.sqrt(this.camera.scale))
        );
        ctx.font = `500 ${fontSize}px ${fontStack}`;
        const textW = ctx.measureText(e.label).width;
        const padX = 6;
        const padY = 3;
        const boxW = textW + padX * 2;
        const boxH = fontSize + padY * 2;

        ctx.fillStyle = style.edgeLabelBg;
        ctx.strokeStyle = isDirectlyHighlighted ? hexToRgba(strokeColor, 0.75) : style.edgeLabelBorder;
        ctx.lineWidth = (isPathEdge ? 1.5 : 1) / this.camera.scale;
        this._roundRect(ctx, lx - boxW / 2, ly - boxH / 2, boxW, boxH, boxH / 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = style.edgeLabelText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(e.label, lx, ly + 0.5);
      }

      ctx.restore();
    }

    // 4. Visual Shift+Drag Link Drawing Beam
    this._renderLinkDragBeam(ctx);

    // 5. Render Nodes
    for (const n of this.nodes) {
      const isPathNode = hasPath && this.pathNodeIds.has(n.id);
      const isInFocus = hasHoverOrSelect && this.focusNeighbors.has(n.id);
      const isHop1 = hasHoverOrSelect && this.focusHop1Neighbors.has(n.id);
      let targetAlpha = 1;
      if (hasFocus) {
        if (isPathNode || isHop1) targetAlpha = 1;
        else if (isInFocus) targetAlpha = 0.76;
        else targetAlpha = hasPath ? 0.14 : 0.16;
      }
      n.renderAlpha += (targetAlpha - n.renderAlpha) * 0.18;

      const isSelected = this.selectedNode && this.selectedNode.id === n.id;
      const isHovered = this.hoveredNode && this.hoveredNode.id === n.id;
      const isHighlighted = isSelected || isHovered || isPathNode;
      const nodeColor = n.color || style.accent || '#7C9CFF';
      const shape = this._getNodeShape(n);
      const avatarEntry = n.avatar ? this._getAvatarEntry(n.avatar) : null;
      const hasValidAvatar = Boolean(
        avatarEntry &&
          avatarEntry.status === 'loaded' &&
          avatarEntry.img &&
          (!skipTaintedImages || !avatarEntry.tainted)
      );

      ctx.save();
      ctx.globalAlpha = n.renderAlpha;

      // Ambient outer glow
      if (style.glowStrength > 0.02 && (isHighlighted || style.glowStrength >= 0.45)) {
        const glowRadius = n.radius * (isHighlighted ? 2.5 : 1.85);
        const baseGlowAlpha = isHighlighted ? 0.42 : 0.2;
        const glowAlpha = Math.min(0.75, baseGlowAlpha * style.glowStrength);
        const halo = ctx.createRadialGradient(n.x, n.y, n.radius * 0.35, n.x, n.y, glowRadius);
        halo.addColorStop(0, hexToRgba(nodeColor, glowAlpha));
        halo.addColorStop(1, 'transparent');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(n.x, n.y, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Render Tag default style (only when tag has no custom avatar & uses default diamond)
      if (n.kind === 'tag' && !hasValidAvatar && !n.shape) {
        this._traceNodeShape(ctx, 'diamond', n.x, n.y, n.radius);
        ctx.fillStyle = style.tagFill;
        ctx.fill();
        ctx.strokeStyle = n.borderColor || hexToRgba(nodeColor, 0.85);
        ctx.lineWidth = (isHighlighted ? 2.2 : 1.4) / Math.sqrt(this.camera.scale);
        ctx.stroke();

        ctx.fillStyle = nodeColor;
        ctx.font = `600 ${Math.max(9, n.radius * 0.85)}px ${fontStack}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('#', n.x, n.y + 0.5);
      } else {
        // Subtle drop shadow on light backgrounds
        if (lightBg) {
          ctx.shadowColor = 'rgba(55, 53, 47, 0.14)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 3;
        }

        if (hasValidAvatar) {
          // Fill subtle backdrop first (for shadow + transparent PNGs)
          this._traceNodeShape(ctx, shape, n.x, n.y, n.radius);
          ctx.fillStyle = hexToRgba(nodeColor, 0.25);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;

          // Clip avatar cleanly inside the node's shape
          ctx.save();
          this._traceNodeShape(ctx, shape, n.x, n.y, n.radius);
          ctx.clip();
          const img = avatarEntry.img;
          const box = n.radius * 2.42;
          const imgScale = Math.max(box / img.naturalWidth, box / img.naturalHeight);
          const iw = img.naturalWidth * imgScale;
          const ih = img.naturalHeight * imgScale;
          ctx.drawImage(img, n.x - iw / 2, n.y - ih / 2, iw, ih);
          ctx.restore();
        } else {
          const fillGrad = ctx.createRadialGradient(
            n.x - n.radius * 0.3,
            n.y - n.radius * 0.3,
            n.radius * 0.1,
            n.x,
            n.y,
            n.radius * 1.2
          );
          fillGrad.addColorStop(0, hexToRgba(nodeColor, 0.98));
          fillGrad.addColorStop(1, hexToRgba(nodeColor, 0.78));

          this._traceNodeShape(ctx, shape, n.x, n.y, n.radius);
          ctx.fillStyle = fillGrad;
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;
        }

        // Crisp border stroke matching shape
        this._traceNodeShape(ctx, shape, n.x, n.y, n.radius);
        ctx.strokeStyle = isSelected
          ? style.nodeSelectedStroke
          : isPathNode
            ? style.edgeColors.highlight || style.nodeSelectedStroke
            : n.borderColor || style.nodeStroke;
        ctx.lineWidth =
          (isSelected ? 2.6 : isPathNode ? 2.4 : isHovered ? 2.1 : n.borderColor ? 1.8 : 1.35) /
          Math.sqrt(this.camera.scale);
        ctx.stroke();

        // Outer orbital ring for database hub nodes
        if (n.kind === 'database') {
          this._traceNodeShape(ctx, shape, n.x, n.y, n.radius + 4.5);
          ctx.strokeStyle = hexToRgba(nodeColor, 0.45);
          ctx.lineWidth = 1.2 / Math.sqrt(this.camera.scale);
          ctx.stroke();
        }

        // Animated pulse ring for selected or path-spotlight nodes
        if (isSelected || isPathNode) {
          const pulse = 1 + 0.15 * Math.sin(this.time * (isPathNode ? 5.2 : 4));
          const ringColor = isPathNode
            ? style.edgeColors.highlight || nodeColor
            : nodeColor;
          this._traceNodeShape(ctx, shape, n.x, n.y, (n.radius + 5.5) * pulse);
          ctx.strokeStyle = hexToRgba(ringColor, isPathNode ? 0.72 : 0.55);
          ctx.lineWidth = (isPathNode ? 2.0 : 1.6) / Math.sqrt(this.camera.scale);
          ctx.stroke();
        }

        // Emoji inside node (only when no avatar is drawn)
        if (!hasValidAvatar && n.emoji) {
          const emojiSize = Math.max(11, n.radius * 0.88);
          ctx.font = `${emojiSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(n.emoji, n.x, n.y + 1);
        }

        // Pin indicator
        if (n.pinned) {
          ctx.fillStyle = '#FFD166';
          ctx.strokeStyle = style.bg;
          ctx.lineWidth = 1.2 / Math.sqrt(this.camera.scale);
          ctx.beginPath();
          ctx.arc(n.x + n.radius * 0.72, n.y - n.radius * 0.72, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Node Label
      const showThisLabel =
        isHighlighted ||
        (hasFocus && (isInFocus || isPathNode)) ||
        (this.options.showLabels &&
          (this.camera.scale >= 0.46 || n.degree >= 3 || n.kind === 'database'));

      if (showThisLabel && n.label) {
        const baseFs = isHighlighted ? 13 : 11.8;
        const fontSize = Math.max(
          10,
          Math.min(19, (baseFs * style.fontSizeScale) / Math.pow(this.camera.scale, 0.25))
        );
        ctx.font = `${isHighlighted || n.kind === 'database' ? '600' : '500'} ${fontSize}px ${fontStack}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';

        const displayLabel =
          n.label.length > 18 && !isHighlighted ? `${n.label.slice(0, 17)}…` : n.label;
        const labelY = n.y + n.radius + (shape === 'star' || shape === 'diamond' ? 8.5 : 6.5);

        ctx.lineWidth = 3.5 / Math.sqrt(this.camera.scale);
        ctx.strokeStyle = style.labelShadow;
        ctx.lineJoin = 'round';
        ctx.strokeText(displayLabel, n.x, labelY);

        ctx.fillStyle = style.labelColor;
        ctx.fillText(displayLabel, n.x, labelY);
      }

      ctx.restore();
    }

    ctx.restore(); // End world transform

    // 6. Optional Canvas Watermark (screen space, bottom-right)
    this._renderWatermark(ctx, width, height);

    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  // Minimap Renderer & Coordinate Mapping
  renderMinimap(miniCanvas) {
    if (!miniCanvas) return;
    const mctx = miniCanvas.getContext('2d');
    if (!mctx) return;

    const cssW = miniCanvas.clientWidth || miniCanvas.width || 180;
    const cssH = miniCanvas.clientHeight || miniCanvas.height || 120;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (miniCanvas.width !== targetW || miniCanvas.height !== targetH) {
      miniCanvas.width = targetW;
      miniCanvas.height = targetH;
    }

    const style = this.customStyle;
    const lightBg = isColorLight(style.bg) && style.bgType !== 'image';

    // Combine graph bounds and current camera viewport bounds
    const graphBounds = this.getWorldBounds(70);
    const viewTopLeft = this.screenToWorld(0, 0);
    const viewBottomRight = this.screenToWorld(this.width, this.height);

    const minX = Math.min(graphBounds.minX, viewTopLeft.x - 40);
    const maxX = Math.max(graphBounds.maxX, viewBottomRight.x + 40);
    const minY = Math.min(graphBounds.minY, viewTopLeft.y - 40);
    const maxY = Math.max(graphBounds.maxY, viewBottomRight.y + 40);
    const spanX = Math.max(200, maxX - minX);
    const spanY = Math.max(150, maxY - minY);

    const pad = 10;
    const scale = Math.min((cssW - pad * 2) / spanX, (cssH - pad * 2) / spanY);
    const offsetX = (cssW - spanX * scale) / 2 - minX * scale;
    const offsetY = (cssH - spanY * scale) / 2 - minY * scale;

    const transform = { minX, maxX, minY, maxY, width: spanX, height: spanY, scale, offsetX, offsetY };
    miniCanvas._minimapTransform = transform;
    this.worldBounds = transform;

    mctx.save();
    mctx.scale(dpr, dpr);
    mctx.clearRect(0, 0, cssW, cssH);

    // Subtle minimap canvas backdrop
    mctx.fillStyle = lightBg ? 'rgba(248, 248, 250, 0.72)' : 'rgba(11, 14, 24, 0.76)';
    mctx.fillRect(0, 0, cssW, cssH);

    // Draw edges
    mctx.lineWidth = 0.9;
    for (const e of this.edges) {
      const isPath = this.pathEdgeIds.has(e.id);
      mctx.strokeStyle = isPath
        ? style.edgeColors.highlight || style.accent
        : lightBg
          ? 'rgba(55, 53, 47, 0.18)'
          : 'rgba(190, 205, 245, 0.22)';
      mctx.beginPath();
      mctx.moveTo(e.sourceNode.x * scale + offsetX, e.sourceNode.y * scale + offsetY);
      mctx.lineTo(e.targetNode.x * scale + offsetX, e.targetNode.y * scale + offsetY);
      mctx.stroke();
    }

    // Draw nodes
    for (const n of this.nodes) {
      const nx = n.x * scale + offsetX;
      const ny = n.y * scale + offsetY;
      const isSel = this.selectedNode && this.selectedNode.id === n.id;
      const isPath = this.pathNodeIds.has(n.id);
      const r = Math.max(2.1, Math.min(5.2, n.radius * scale * 1.15));

      mctx.fillStyle = n.color || style.accent || '#7C9CFF';
      mctx.beginPath();
      mctx.arc(nx, ny, isSel || isPath ? r + 1.2 : r, 0, Math.PI * 2);
      mctx.fill();

      if (isSel || isPath) {
        mctx.strokeStyle = style.nodeSelectedStroke || '#FFFFFF';
        mctx.lineWidth = 1.2;
        mctx.stroke();
      }
    }

    // Draw camera viewport rectangle
    const vx = viewTopLeft.x * scale + offsetX;
    const vy = viewTopLeft.y * scale + offsetY;
    const vw = (viewBottomRight.x - viewTopLeft.x) * scale;
    const vh = (viewBottomRight.y - viewTopLeft.y) * scale;
    const vpColor = style.accent || style.edgeColors.highlight || '#7C9CFF';

    mctx.fillStyle = hexToRgba(vpColor, 0.12);
    mctx.strokeStyle = hexToRgba(vpColor, 0.85);
    mctx.lineWidth = 1.4;
    mctx.fillRect(vx, vy, vw, vh);
    mctx.strokeRect(vx, vy, vw, vh);

    mctx.restore();
  }

  minimapToWorld(miniCanvas, mx, my) {
    const t = (miniCanvas && miniCanvas._minimapTransform) || this.worldBounds;
    if (!t || !t.scale) return { x: 0, y: 0 };
    return {
      x: (mx - t.offsetX) / t.scale,
      y: (my - t.offsetY) / t.scale,
    };
  }

  _getNodeShapeSvgElement(shape, x, y, r, extraAttrs = '') {
    const fx = (v) => Number(v.toFixed(2));
    if (shape === 'rounded') {
      const w = r * 2.02;
      const h = r * 1.88;
      const rad = r * 0.44;
      return `<rect x="${fx(x - w / 2)}" y="${fx(y - h / 2)}" width="${fx(w)}" height="${fx(h)}" rx="${fx(rad)}" ry="${fx(rad)}" ${extraAttrs}/>`;
    }
    if (shape === 'hexagon') {
      const hr = r * 1.12;
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 2;
        pts.push(`${fx(x + Math.cos(a) * hr)},${fx(y + Math.sin(a) * hr)}`);
      }
      return `<polygon points="${pts.join(' ')}" ${extraAttrs}/>`;
    }
    if (shape === 'diamond') {
      const dr = r * 1.18;
      const pts = `${fx(x)},${fx(y - dr)} ${fx(x + dr)},${fx(y)} ${fx(x)},${fx(y + dr)} ${fx(x - dr)},${fx(y)}`;
      return `<polygon points="${pts}" ${extraAttrs}/>`;
    }
    if (shape === 'star') {
      const outer = r * 1.24;
      const inner = r * 0.58;
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? outer : inner;
        pts.push(`${fx(x + Math.cos(a) * rad)},${fx(y + Math.sin(a) * rad)}`);
      }
      return `<polygon points="${pts.join(' ')}" ${extraAttrs}/>`;
    }
    if (shape === 'heart') {
      const s = r * 1.14;
      const d = [
        `M ${fx(x)} ${fx(y - 0.34 * s)}`,
        `C ${fx(x + 0.06 * s)} ${fx(y - 1.02 * s)}, ${fx(x + 1.18 * s)} ${fx(y - 0.94 * s)}, ${fx(x + 1.12 * s)} ${fx(y - 0.04 * s)}`,
        `C ${fx(x + 1.06 * s)} ${fx(y + 0.48 * s)}, ${fx(x + 0.45 * s)} ${fx(y + 0.78 * s)}, ${fx(x)} ${fx(y + 0.98 * s)}`,
        `C ${fx(x - 0.45 * s)} ${fx(y + 0.78 * s)}, ${fx(x - 1.06 * s)} ${fx(y + 0.48 * s)}, ${fx(x - 1.12 * s)} ${fx(y - 0.04 * s)}`,
        `C ${fx(x - 1.18 * s)} ${fx(y - 0.94 * s)}, ${fx(x - 0.06 * s)} ${fx(y - 1.02 * s)}, ${fx(x)} ${fx(y - 0.34 * s)} Z`,
      ].join(' ');
      return `<path d="${d}" ${extraAttrs}/>`;
    }
    return `<circle cx="${fx(x)}" cy="${fx(y)}" r="${fx(r)}" ${extraAttrs}/>`;
  }

  generateSVGString() {
    const style = this.customStyle;
    const W = Math.round(this.width);
    const H = Math.round(this.height);
    const fx = (v) => Number(v.toFixed(2));
    const fontStack = escapeXml(this._getFontStack());
    const lightBg = isColorLight(style.bg) && style.bgType !== 'image';

    const defs = [];
    const bgParts = [];
    const edgeParts = [];
    const nodeParts = [];

    // Background defs & rect
    if (style.bgType === 'gradient') {
      defs.push(
        `<linearGradient id="bg-grad" x1="0%" y1="0%" x2="100%" y2="100%">` +
          `<stop offset="0%" stop-color="${escapeXml(style.bg)}"/>` +
          `<stop offset="100%" stop-color="${escapeXml(style.bg2 || style.bg)}"/>` +
          `</linearGradient>`
      );
      bgParts.push(`<rect width="${W}" height="${H}" fill="url(#bg-grad)"/>`);
    } else {
      bgParts.push(`<rect width="${W}" height="${H}" fill="${escapeXml(style.bg)}"/>`);
    }

    if (style.bgType === 'image' && style.bgImage) {
      bgParts.push(
        `<image href="${escapeXml(style.bgImage)}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>`
      );
      if (style.bgDim > 0) {
        bgParts.push(`<rect width="${W}" height="${H}" fill="rgba(0,0,0,${style.bgDim})"/>`);
      }
    }

    if (style.bgType === 'nebula') {
      const g1Color = style.bgGlow1 || hexToRgba(style.accent || '#7488FF', 0.12);
      const g2Color = style.bgGlow2 || hexToRgba(style.bg2 || '#F48FB1', 0.08);
      defs.push(
        `<radialGradient id="nebula-g1" cx="28%" cy="30%" r="55%">` +
          `<stop offset="0%" stop-color="${escapeXml(g1Color)}"/>` +
          `<stop offset="100%" stop-color="transparent"/>` +
          `</radialGradient>`,
        `<radialGradient id="nebula-g2" cx="76%" cy="72%" r="48%">` +
          `<stop offset="0%" stop-color="${escapeXml(g2Color)}"/>` +
          `<stop offset="100%" stop-color="transparent"/>` +
          `</radialGradient>`
      );
      bgParts.push(`<rect width="${W}" height="${H}" fill="url(#nebula-g1)"/>`);
      bgParts.push(`<rect width="${W}" height="${H}" fill="url(#nebula-g2)"/>`);
    }

    // Subtle decor snapshot in SVG
    if (style.decor === 'stars') {
      const starColor = lightBg ? 'rgba(140,126,175,0.38)' : 'rgba(225,235,255,0.45)';
      for (const s of this.stars) {
        bgParts.push(
          `<circle cx="${fx(s.x * W)}" cy="${fx(s.y * H)}" r="${fx(s.size)}" fill="${starColor}" opacity="${fx(s.baseAlpha)}"/>`
        );
      }
    } else if (style.decor === 'dots') {
      defs.push(
        `<pattern id="bg-dots" width="28" height="28" patternUnits="userSpaceOnUse">` +
          `<circle cx="1.5" cy="1.5" r="1.1" fill="${lightBg ? 'rgba(55,53,47,0.1)' : 'rgba(255,255,255,0.08)'}"/>` +
          `</pattern>`
      );
      bgParts.push(`<rect width="${W}" height="${H}" fill="url(#bg-dots)"/>`);
    } else if (style.decor === 'grid') {
      defs.push(
        `<pattern id="bg-grid" width="36" height="36" patternUnits="userSpaceOnUse">` +
          `<path d="M 36 0 L 0 0 0 36" fill="none" stroke="${lightBg ? 'rgba(92,74,52,0.08)' : 'rgba(220,230,255,0.06)'}" stroke-width="1"/>` +
          `</pattern>`
      );
      bgParts.push(`<rect width="${W}" height="${H}" fill="url(#bg-grid)"/>`);
    }

    // Layout guides
    const guideParts = [];
    if (this.layoutMode === 'radial' && this.radialRadii.length > 0) {
      for (const r of this.radialRadii) {
        guideParts.push(
          `<circle cx="0" cy="0" r="${fx(r)}" fill="none" stroke="${escapeXml(style.orbitRing)}" stroke-width="${fx(1 / this.camera.scale)}" stroke-dasharray="4 6"/>`
        );
      }
    } else if (this.layoutMode === 'circle' && this.circleRadius > 0) {
      guideParts.push(
        `<circle cx="0" cy="0" r="${fx(this.circleRadius)}" fill="none" stroke="${escapeXml(style.orbitRing)}" stroke-width="${fx(1.1 / this.camera.scale)}" stroke-dasharray="5 7"/>`
      );
    }

    // Edges
    for (const e of this.edges) {
      const s = e.sourceNode;
      const t = e.targetNode;
      const { cx, cy } = this._getEdgeControlPoint(e);
      const isPath = this.pathEdgeIds.has(e.id);
      const lineStyle = this._getEdgeLineStyle(e);
      const stroke = this._resolveEdgeColor(e, isPath, isPath);
      const customW = typeof e.width === 'number' && e.width > 0 ? e.width : e.type === 'relation' ? 1.5 : 1.1;
      const sw = (isPath ? Math.max(2.6, customW * style.edgeWidth * 1.5) : customW * style.edgeWidth) / Math.sqrt(this.camera.scale);

      let dashAttr = '';
      if (lineStyle === 'dashed') dashAttr = ' stroke-dasharray="6 4"';
      else if (lineStyle === 'dotted') dashAttr = ' stroke-dasharray="2 4.5" stroke-linecap="round"';

      if (lineStyle === 'double') {
        const dx = t.x - s.x;
        const dy = t.y - s.y;
        const len = Math.hypot(dx, dy) || 1;
        const off = Math.max(1.8, sw * 1.1);
        const nx = (-dy / len) * off;
        const ny = (dx / len) * off;
        const sw2 = Math.max(0.9, sw * 0.72);
        edgeParts.push(
          `<path d="M ${fx(s.x + nx)} ${fx(s.y + ny)} Q ${fx(cx + nx)} ${fx(cy + ny)} ${fx(t.x + nx)} ${fx(t.y + ny)}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${fx(sw2)}"/>`
        );
        edgeParts.push(
          `<path d="M ${fx(s.x - nx)} ${fx(s.y - ny)} Q ${fx(cx - nx)} ${fx(cy - ny)} ${fx(t.x - nx)} ${fx(t.y - ny)}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${fx(sw2)}"/>`
        );
      } else {
        edgeParts.push(
          `<path d="M ${fx(s.x)} ${fx(s.y)} Q ${fx(cx)} ${fx(cy)} ${fx(t.x)} ${fx(t.y)}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${fx(sw)}"${dashAttr}/>`
        );
      }

      // Arrowhead
      if (this.options.showArrows && e.type !== 'tag') {
        const txVec = t.x - cx;
        const tyVec = t.y - cy;
        const tLen = Math.hypot(txVec, tyVec) || 1;
        const ux = txVec / tLen;
        const uy = tyVec / tLen;
        const tipX = t.x - ux * (t.radius + 3.5);
        const tipY = t.y - uy * (t.radius + 3.5);
        const aLen = isPath ? 9 : 7;
        const aW = isPath ? 4.4 : 3.4;
        const p1 = `${fx(tipX)},${fx(tipY)}`;
        const p2 = `${fx(tipX - ux * aLen - uy * aW)},${fx(tipY - uy * aLen + ux * aW)}`;
        const p3 = `${fx(tipX - ux * aLen + uy * aW)},${fx(tipY - uy * aLen - ux * aW)}`;
        edgeParts.push(`<polygon points="${p1} ${p2} ${p3}" fill="${escapeXml(stroke)}"/>`);
      }

      // Edge label pill
      if (this.options.showEdgeLabels && e.label && e.type !== 'tag') {
        const lx = 0.25 * s.x + 0.5 * cx + 0.25 * t.x;
        const ly = 0.25 * s.y + 0.5 * cy + 0.25 * t.y;
        const fontSize = Math.max(9.5, Math.min(13, (10.5 * style.fontSizeScale) / Math.sqrt(this.camera.scale)));
        const approxW = e.label.length * fontSize * 0.92 + 12;
        const boxH = fontSize + 6;
        edgeParts.push(
          `<rect x="${fx(lx - approxW / 2)}" y="${fx(ly - boxH / 2)}" width="${fx(approxW)}" height="${fx(boxH)}" rx="${fx(boxH / 2)}" fill="${escapeXml(style.edgeLabelBg)}" stroke="${escapeXml(style.edgeLabelBorder)}" stroke-width="${fx(1 / this.camera.scale)}"/>`
        );
        edgeParts.push(
          `<text x="${fx(lx)}" y="${fx(ly)}" text-anchor="middle" dominant-baseline="central" font-family="${fontStack}" font-size="${fx(fontSize)}" font-weight="500" fill="${escapeXml(style.edgeLabelText)}">${escapeXml(e.label)}</text>`
        );
      }
    }

    // Nodes
    this.nodes.forEach((n, idx) => {
      const nodeColor = n.color || style.accent || '#7C9CFF';
      const shape = this._getNodeShape(n);
      const isSelected = this.selectedNode && this.selectedNode.id === n.id;
      const isPath = this.pathNodeIds.has(n.id);
      const stroke = isSelected
        ? style.nodeSelectedStroke
        : isPath
          ? style.edgeColors.highlight || style.nodeSelectedStroke
          : n.borderColor || style.nodeStroke;
      const sw = (isSelected ? 2.5 : isPath ? 2.2 : 1.4) / Math.sqrt(this.camera.scale);

      const gItems = [];

      if (style.glowStrength > 0.4) {
        gItems.push(
          `<circle cx="${fx(n.x)}" cy="${fx(n.y)}" r="${fx(n.radius * 1.6)}" fill="${escapeXml(hexToRgba(nodeColor, Math.min(0.26, 0.16 * style.glowStrength)))}"/>`
        );
      }

      if (n.kind === 'tag' && !n.avatar && !n.shape) {
        gItems.push(
          this._getNodeShapeSvgElement(
            'diamond',
            n.x,
            n.y,
            n.radius,
            `fill="${escapeXml(style.tagFill)}" stroke="${escapeXml(n.borderColor || nodeColor)}" stroke-width="${fx(sw)}"`
          )
        );
        gItems.push(
          `<text x="${fx(n.x)}" y="${fx(n.y)}" text-anchor="middle" dominant-baseline="central" font-family="${fontStack}" font-size="${fx(Math.max(9, n.radius * 0.85))}" font-weight="600" fill="${escapeXml(nodeColor)}">#</text>`
        );
      } else {
        const avatarEntry = n.avatar ? this._getAvatarEntry(n.avatar) : null;
        const hasAvatar = Boolean(avatarEntry && avatarEntry.status === 'loaded' && n.avatar);

        if (hasAvatar) {
          const clipId = `node-clip-${idx}`;
          defs.push(`<clipPath id="${clipId}">${this._getNodeShapeSvgElement(shape, n.x, n.y, n.radius)}</clipPath>`);
          gItems.push(
            this._getNodeShapeSvgElement(shape, n.x, n.y, n.radius, `fill="${escapeXml(hexToRgba(nodeColor, 0.25))}"`)
          );
          const box = n.radius * 2.4;
          gItems.push(
            `<image href="${escapeXml(n.avatar)}" x="${fx(n.x - box / 2)}" y="${fx(n.y - box / 2)}" width="${fx(box)}" height="${fx(box)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`
          );
          gItems.push(
            this._getNodeShapeSvgElement(shape, n.x, n.y, n.radius, `fill="none" stroke="${escapeXml(stroke)}" stroke-width="${fx(sw)}"`)
          );
        } else {
          gItems.push(
            this._getNodeShapeSvgElement(
              shape,
              n.x,
              n.y,
              n.radius,
              `fill="${escapeXml(nodeColor)}" stroke="${escapeXml(stroke)}" stroke-width="${fx(sw)}"`
            )
          );
          if (n.emoji) {
            gItems.push(
              `<text x="${fx(n.x)}" y="${fx(n.y + 1)}" text-anchor="middle" dominant-baseline="central" font-size="${fx(Math.max(11, n.radius * 0.88))}">${escapeXml(n.emoji)}</text>`
            );
          }
        }

        if (n.kind === 'database') {
          gItems.push(
            this._getNodeShapeSvgElement(
              shape,
              n.x,
              n.y,
              n.radius + 4.5,
              `fill="none" stroke="${escapeXml(hexToRgba(nodeColor, 0.45))}" stroke-width="${fx(1.2 / Math.sqrt(this.camera.scale))}"`
            )
          );
        }
      }

      if (this.options.showLabels && n.label) {
        const fontSize = Math.max(10, Math.min(18, (12 * style.fontSizeScale) / Math.pow(this.camera.scale, 0.25)));
        const labelY = n.y + n.radius + (shape === 'star' || shape === 'diamond' ? 9 : 7);
        gItems.push(
          `<text x="${fx(n.x)}" y="${fx(labelY)}" text-anchor="middle" dominant-baseline="hanging" font-family="${fontStack}" font-size="${fx(fontSize)}" font-weight="${n.kind === 'database' ? '600' : '500'}" fill="${escapeXml(style.labelColor)}" stroke="${escapeXml(style.labelShadow)}" stroke-width="${fx(3.2 / Math.sqrt(this.camera.scale))}" paint-order="stroke" stroke-linejoin="round">${escapeXml(n.label)}</text>`
        );
      }

      nodeParts.push(`<g>${gItems.join('')}</g>`);
    });

    const watermarkSvg =
      style.showWatermark && style.watermarkText
        ? `<text x="${W - 18}" y="${H - 14}" text-anchor="end" dominant-baseline="alphabetic" font-family="${fontStack}" font-size="12" font-weight="500" fill="${lightBg ? 'rgba(55,53,47,0.42)' : 'rgba(230,236,255,0.44)'}">${escapeXml(style.watermarkText)}</text>`
        : '';

    const worldTransform = `translate(${fx(W / 2)} ${fx(H / 2)}) scale(${fx(this.camera.scale)}) translate(${fx(this.camera.x)} ${fx(this.camera.y)})`;

    return [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
      defs.length ? `<defs>${defs.join('')}</defs>` : '',
      bgParts.join(''),
      `<g transform="${worldTransform}">`,
      guideParts.join(''),
      edgeParts.join(''),
      nodeParts.join(''),
      `</g>`,
      watermarkSvg,
      `</svg>`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  exportSVG(filename = 'notion-constellation-graph.svg') {
    const svg = this.generateSVGString();
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  exportPNG(filename = 'notion-constellation-graph.png') {
    const offscreen = document.createElement('canvas');
    const scale = 2;
    offscreen.width = Math.round(this.width * scale);
    offscreen.height = Math.round(this.height * scale);
    const offCtx = offscreen.getContext('2d');
    this._render(offCtx, this.width, this.height, scale, { skipTaintedImages: false });

    let dataUrl;
    try {
      dataUrl = offscreen.toDataURL('image/png');
    } catch (_err) {
      // Fallback cleanly if an external CORS-blocked image tainted the canvas
      offCtx.clearRect(0, 0, offscreen.width, offscreen.height);
      this._render(offCtx, this.width, this.height, scale, { skipTaintedImages: true });
      dataUrl = offscreen.toDataURL('image/png');
    }

    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();
  }

  destroy() {
    this._clearLongPress();
    clearTimeout(this._resizeFitTimer);
    clearTimeout(this._resizeSettleTimer);
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    window.removeEventListener('keydown', this._onKeyDown);
  }
}

window.ConstellationGraph = ConstellationGraph;
