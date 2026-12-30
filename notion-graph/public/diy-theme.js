/**
 * DiyThemeStudio — 8 Curated Skins + Live Interactive 4-Tab DIY Customizer
 * Zero external dependencies. Exposes `window.DiyThemeStudio`.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'notion_constellation_diy_theme_v1';

  const FONT_STACKS = {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
    serif: '"Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", Georgia, "Times New Roman", serif',
    rounded: '"PingFang SC", "Hiragino Maru Gothic ProN", "YuanTi SC", "Microsoft YaHei UI", "Quicksand", ui-rounded, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, "PingFang SC", monospace',
  };

  const VALID_BG_TYPES = ['nebula', 'solid', 'gradient', 'image'];
  const VALID_DECORS = ['stars', 'dots', 'grid', 'petals', 'fireflies', 'none'];
  const VALID_FONTS = ['sans', 'serif', 'rounded', 'mono'];
  const VALID_SHAPES = ['circle', 'rounded', 'hexagon', 'diamond', 'star', 'heart'];

  const ACCENT_SWATCHES = [
    '#7C9CFF',
    '#E06D94',
    '#4F8A5B',
    '#4BE3C8',
    '#9B72F2',
    '#9C6644',
    '#2383E2',
    '#F59E0B',
    '#FF7B9C',
    '#38BDF8',
  ];

  const WATERMARK_PRESETS = [
    '送给最好的你 · 愿星光常伴 ✨',
    '万千星辰，因你相连 🌌',
    '慢一点，把灵感种成花园 🌸',
    'Made with Notion Graph ✦',
  ];

  // =========================================================================
  // 8 Curated Skin Presets
  // =========================================================================
  const PRESETS_LIST = [
    {
      id: 'nebula',
      name: '星云夜空',
      icon: '🌌',
      isDark: true,
      previewColors: ['#0B0E17', '#7C9CFF', '#1E2547'],
      cssVars: {
        '--bg': '#0B0E17',
        '--surface': 'rgba(18, 23, 40, 0.78)',
        '--surface-strong': 'rgba(20, 26, 46, 0.94)',
        '--surface-hover': 'rgba(124, 156, 255, 0.14)',
        '--border': 'rgba(164, 184, 255, 0.16)',
        '--border-strong': 'rgba(164, 184, 255, 0.30)',
        '--text': '#EEF2FF',
        '--text-muted': '#9AA6C8',
        '--accent': '#7C9CFF',
        '--accent-glow': 'rgba(124, 156, 255, 0.34)',
        '--accent-text': '#0B0E17',
        '--danger': '#FF7B9C',
        '--shadow': '0 14px 40px rgba(0, 0, 0, 0.45)',
        '--input-bg': 'rgba(11, 14, 23, 0.65)',
      },
      styleConfig: {
        skin: 'nebula',
        bg: '#0B0E17',
        bg2: '#161D38',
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
        glowStrength: 1.1,
        edgeCurve: 1,
        edgeWidth: 1,
        edgeColors: {
          relation: '#8EA8FF',
          hierarchy: '#94A3B8',
          mention: '#64DFDF',
          tag: '#C4A7FF',
          highlight: '#A5B8FF',
        },
        edgeLabelBg: 'rgba(16, 21, 37, 0.86)',
        edgeLabelBorder: 'rgba(165, 184, 255, 0.28)',
        edgeLabelText: '#D6E0FF',
        nodeStroke: 'rgba(255, 255, 255, 0.32)',
        nodeSelectedStroke: '#FFFFFF',
        watermarkText: '送给最好的你 · 愿星光常伴 ✨',
        showWatermark: false,
        workspaceTitle: '',
      },
    },
    {
      id: 'light',
      name: 'Notion 极简白',
      icon: '☀️',
      isDark: false,
      previewColors: ['#FFFFFF', '#2383E2', '#F1EFEA'],
      cssVars: {
        '--bg': '#FFFFFF',
        '--surface': 'rgba(255, 255, 255, 0.88)',
        '--surface-strong': 'rgba(255, 255, 255, 0.98)',
        '--surface-hover': 'rgba(55, 53, 47, 0.06)',
        '--border': 'rgba(55, 53, 47, 0.12)',
        '--border-strong': 'rgba(55, 53, 47, 0.22)',
        '--text': '#37352F',
        '--text-muted': '#787774',
        '--accent': '#2383E2',
        '--accent-glow': 'rgba(35, 131, 226, 0.22)',
        '--accent-text': '#FFFFFF',
        '--danger': '#EB5757',
        '--shadow': '0 10px 30px rgba(15, 15, 15, 0.08), 0 1px 3px rgba(15, 15, 15, 0.05)',
        '--input-bg': '#F7F6F3',
      },
      styleConfig: {
        skin: 'light',
        bg: '#FFFFFF',
        bg2: '#F7F6F3',
        bgType: 'solid',
        bgImage: '',
        bgBlur: 0,
        bgDim: 0.1,
        decor: 'dots',
        accent: '#2383E2',
        labelColor: '#37352F',
        labelShadow: 'rgba(255, 255, 255, 0.94)',
        fontFamily: 'sans',
        fontSizeScale: 1,
        nodeShape: 'circle',
        nodeSizeScale: 1,
        glowStrength: 0.45,
        edgeCurve: 0.9,
        edgeWidth: 1,
        edgeColors: {
          relation: '#7A7872',
          hierarchy: '#A4A29B',
          mention: '#2383E2',
          tag: '#9065B0',
          highlight: '#2383E2',
        },
        edgeLabelBg: 'rgba(255, 255, 255, 0.94)',
        edgeLabelBorder: 'rgba(55, 53, 47, 0.14)',
        edgeLabelText: '#5A5851',
        nodeStroke: 'rgba(255, 255, 255, 0.92)',
        nodeSelectedStroke: '#2383E2',
        watermarkText: '送给最好的你 · 愿星光常伴 ✨',
        showWatermark: false,
        workspaceTitle: '',
      },
    },
    {
      id: 'dark',
      name: 'Notion 暗夜黑',
      icon: '🌙',
      isDark: true,
      previewColors: ['#191919', '#529CCA', '#2A2A2A'],
      cssVars: {
        '--bg': '#191919',
        '--surface': 'rgba(32, 32, 32, 0.88)',
        '--surface-strong': 'rgba(38, 38, 38, 0.98)',
        '--surface-hover': 'rgba(255, 255, 255, 0.07)',
        '--border': 'rgba(255, 255, 255, 0.11)',
        '--border-strong': 'rgba(255, 255, 255, 0.22)',
        '--text': '#E3E3E3',
        '--text-muted': '#9B9B9B',
        '--accent': '#529CCA',
        '--accent-glow': 'rgba(82, 156, 202, 0.28)',
        '--accent-text': '#FFFFFF',
        '--danger': '#E06C75',
        '--shadow': '0 12px 36px rgba(0, 0, 0, 0.48)',
        '--input-bg': '#262626',
      },
      styleConfig: {
        skin: 'dark',
        bg: '#191919',
        bg2: '#232323',
        bgType: 'solid',
        bgImage: '',
        bgBlur: 0,
        bgDim: 0.25,
        decor: 'dots',
        accent: '#529CCA',
        labelColor: '#E3E3E3',
        labelShadow: 'rgba(25, 25, 25, 0.95)',
        fontFamily: 'sans',
        fontSizeScale: 1,
        nodeShape: 'circle',
        nodeSizeScale: 1,
        glowStrength: 0.75,
        edgeCurve: 0.9,
        edgeWidth: 1,
        edgeColors: {
          relation: '#A8A8A8',
          hierarchy: '#6E6E6E',
          mention: '#529CCA',
          tag: '#B58DD6',
          highlight: '#529CCA',
        },
        edgeLabelBg: 'rgba(37, 37, 37, 0.92)',
        edgeLabelBorder: 'rgba(255, 255, 255, 0.14)',
        edgeLabelText: '#CFCFCF',
        nodeStroke: 'rgba(25, 25, 25, 0.9)',
        nodeSelectedStroke: '#529CCA',
        watermarkText: '送给最好的你 · 愿星光常伴 ✨',
        showWatermark: false,
        workspaceTitle: '',
      },
    },
    {
      id: 'sakura',
      name: '樱落手账',
      icon: '🌸',
      isDark: false,
      previewColors: ['#FFF7FA', '#E06D94', '#FFEBF2'],
      cssVars: {
        '--bg': '#FFF7FA',
        '--surface': 'rgba(255, 248, 251, 0.86)',
        '--surface-strong': 'rgba(255, 250, 252, 0.97)',
        '--surface-hover': 'rgba(224, 109, 148, 0.10)',
        '--border': 'rgba(218, 130, 162, 0.22)',
        '--border-strong': 'rgba(218, 130, 162, 0.40)',
        '--text': '#4A2C3A',
        '--text-muted': '#8E6778',
        '--accent': '#E06D94',
        '--accent-glow': 'rgba(224, 109, 148, 0.28)',
        '--accent-text': '#FFFFFF',
        '--danger': '#D94B6A',
        '--shadow': '0 12px 32px rgba(186, 98, 130, 0.12), 0 2px 6px rgba(186, 98, 130, 0.06)',
        '--input-bg': 'rgba(255, 238, 244, 0.78)',
      },
      styleConfig: {
        skin: 'sakura',
        bg: '#FFF7FA',
        bg2: '#FFEBF2',
        bgType: 'gradient',
        bgImage: '',
        bgBlur: 0,
        bgDim: 0.1,
        decor: 'petals',
        accent: '#E06D94',
        labelColor: '#4A2C3A',
        labelShadow: 'rgba(255, 247, 250, 0.95)',
        fontFamily: 'serif',
        fontSizeScale: 1.02,
        nodeShape: 'circle',
        nodeSizeScale: 1,
        glowStrength: 0.65,
        edgeCurve: 1.15,
        edgeWidth: 1.05,
        edgeColors: {
          relation: '#E06D94',
          hierarchy: '#C495A6',
          mention: '#D980B9',
          tag: '#B589D6',
          highlight: '#E06D94',
        },
        edgeLabelBg: 'rgba(255, 249, 251, 0.94)',
        edgeLabelBorder: 'rgba(224, 109, 148, 0.26)',
        edgeLabelText: '#7D485C',
        nodeStroke: 'rgba(255, 255, 255, 0.95)',
        nodeSelectedStroke: '#E06D94',
        watermarkText: '送给最好的你 · 愿星光常伴 ✨',
        showWatermark: false,
        workspaceTitle: '',
      },
    },
    {
      id: 'matcha',
      name: '森林抹茶',
      icon: '🍵',
      isDark: false,
      previewColors: ['#F4F7F2', '#4F8A5B', '#E6EFE3'],
      cssVars: {
        '--bg': '#F4F7F2',
        '--surface': 'rgba(248, 251, 246, 0.88)',
        '--surface-strong': 'rgba(252, 254, 251, 0.97)',
        '--surface-hover': 'rgba(79, 138, 91, 0.10)',
        '--border': 'rgba(79, 120, 86, 0.18)',
        '--border-strong': 'rgba(79, 120, 86, 0.34)',
        '--text': '#26382B',
        '--text-muted': '#617A67',
        '--accent': '#4F8A5B',
        '--accent-glow': 'rgba(79, 138, 91, 0.25)',
        '--accent-text': '#FFFFFF',
        '--danger': '#D45B5B',
        '--shadow': '0 12px 32px rgba(45, 82, 54, 0.10), 0 2px 6px rgba(45, 82, 54, 0.05)',
        '--input-bg': 'rgba(232, 241, 229, 0.78)',
      },
      styleConfig: {
        skin: 'matcha',
        bg: '#F4F7F2',
        bg2: '#E6EFE3',
        bgType: 'gradient',
        bgImage: '',
        bgBlur: 0,
        bgDim: 0.1,
        decor: 'dots',
        accent: '#4F8A5B',
        labelColor: '#26382B',
        labelShadow: 'rgba(244, 247, 242, 0.95)',
        fontFamily: 'sans',
        fontSizeScale: 1,
        nodeShape: 'rounded',
        nodeSizeScale: 1,
        glowStrength: 0.5,
        edgeCurve: 0.95,
        edgeWidth: 1.05,
        edgeColors: {
          relation: '#4F8A5B',
          hierarchy: '#8BA891',
          mention: '#3B9C88',
          tag: '#8E84B8',
          highlight: '#3D7A4B',
        },
        edgeLabelBg: 'rgba(248, 251, 246, 0.94)',
        edgeLabelBorder: 'rgba(79, 138, 91, 0.22)',
        edgeLabelText: '#3A5941',
        nodeStroke: 'rgba(255, 255, 255, 0.92)',
        nodeSelectedStroke: '#4F8A5B',
        watermarkText: '送给最好的你 · 愿星光常伴 ✨',
        showWatermark: false,
        workspaceTitle: '',
      },
    },
    {
      id: 'aurora',
      name: '深海极光',
      icon: '🌊',
      isDark: true,
      previewColors: ['#07141F', '#4BE3C8', '#0D2838'],
      cssVars: {
        '--bg': '#07141F',
        '--surface': 'rgba(10, 29, 43, 0.80)',
        '--surface-strong': 'rgba(12, 35, 52, 0.95)',
        '--surface-hover': 'rgba(75, 227, 200, 0.13)',
        '--border': 'rgba(92, 214, 208, 0.18)',
        '--border-strong': 'rgba(92, 214, 208, 0.35)',
        '--text': '#E6F7F8',
        '--text-muted': '#8BB5BF',
        '--accent': '#4BE3C8',
        '--accent-glow': 'rgba(75, 227, 200, 0.34)',
        '--accent-text': '#052024',
        '--danger': '#FF7A90',
        '--shadow': '0 14px 42px rgba(2, 10, 18, 0.56)',
        '--input-bg': 'rgba(6, 20, 31, 0.72)',
      },
      styleConfig: {
        skin: 'aurora',
        bg: '#07141F',
        bg2: '#0D2838',
        bgType: 'gradient',
        bgImage: '',
        bgBlur: 0,
        bgDim: 0.25,
        decor: 'fireflies',
        accent: '#4BE3C8',
        labelColor: '#E6F7F8',
        labelShadow: 'rgba(4, 14, 22, 0.94)',
        fontFamily: 'sans',
        fontSizeScale: 1,
        nodeShape: 'circle',
        nodeSizeScale: 1,
        glowStrength: 1.35,
        edgeCurve: 1.1,
        edgeWidth: 1.05,
        edgeColors: {
          relation: '#4BE3C8',
          hierarchy: '#6699B0',
          mention: '#6EE7F9',
          tag: '#A78BFA',
          highlight: '#7CF6DF',
        },
        edgeLabelBg: 'rgba(9, 28, 42, 0.90)',
        edgeLabelBorder: 'rgba(75, 227, 200, 0.30)',
        edgeLabelText: '#C9F5EE',
        nodeStroke: 'rgba(180, 255, 245, 0.36)',
        nodeSelectedStroke: '#4BE3C8',
        watermarkText: '送给最好的你 · 愿星光常伴 ✨',
        showWatermark: false,
        workspaceTitle: '',
      },
    },
    {
      id: 'vintage',
      name: '复古羊皮纸',
      icon: '📜',
      isDark: false,
      previewColors: ['#F6EFE2', '#9C6644', '#EADCC6'],
      cssVars: {
        '--bg': '#F6EFE2',
        '--surface': 'rgba(249, 242, 230, 0.88)',
        '--surface-strong': 'rgba(251, 246, 237, 0.97)',
        '--surface-hover': 'rgba(156, 102, 68, 0.10)',
        '--border': 'rgba(140, 102, 68, 0.22)',
        '--border-strong': 'rgba(140, 102, 68, 0.38)',
        '--text': '#3F2E21',
        '--text-muted': '#7D6652',
        '--accent': '#9C6644',
        '--accent-glow': 'rgba(156, 102, 68, 0.25)',
        '--accent-text': '#FFF9F2',
        '--danger': '#B84A39',
        '--shadow': '0 12px 32px rgba(92, 62, 34, 0.12), 0 2px 6px rgba(92, 62, 34, 0.06)',
        '--input-bg': 'rgba(237, 225, 206, 0.72)',
      },
      styleConfig: {
        skin: 'vintage',
        bg: '#F6EFE2',
        bg2: '#EADCC6',
        bgType: 'gradient',
        bgImage: '',
        bgBlur: 0,
        bgDim: 0.1,
        decor: 'grid',
        accent: '#9C6644',
        labelColor: '#3F2E21',
        labelShadow: 'rgba(246, 239, 226, 0.95)',
        fontFamily: 'serif',
        fontSizeScale: 1.02,
        nodeShape: 'hexagon',
        nodeSizeScale: 1,
        glowStrength: 0.4,
        edgeCurve: 0.85,
        edgeWidth: 1.1,
        edgeColors: {
          relation: '#9C6644',
          hierarchy: '#B09A82',
          mention: '#4A7C7E',
          tag: '#8A6B94',
          highlight: '#B85D3B',
        },
        edgeLabelBg: 'rgba(250, 244, 234, 0.94)',
        edgeLabelBorder: 'rgba(156, 102, 68, 0.26)',
        edgeLabelText: '#5E4432',
        nodeStroke: 'rgba(255, 250, 242, 0.94)',
        nodeSelectedStroke: '#9C6644',
        watermarkText: '送给最好的你 · 愿星光常伴 ✨',
        showWatermark: false,
        workspaceTitle: '',
      },
    },
    {
      id: 'pastel',
      name: '奶油马卡龙',
      icon: '🍬',
      isDark: false,
      previewColors: ['#F9F6FF', '#9B72F2', '#FFF4FA'],
      cssVars: {
        '--bg': '#F9F6FF',
        '--surface': 'rgba(252, 249, 255, 0.86)',
        '--surface-strong': 'rgba(254, 252, 255, 0.97)',
        '--surface-hover': 'rgba(155, 114, 242, 0.11)',
        '--border': 'rgba(155, 114, 242, 0.20)',
        '--border-strong': 'rgba(155, 114, 242, 0.36)',
        '--text': '#3A2E54',
        '--text-muted': '#7D6E9E',
        '--accent': '#9B72F2',
        '--accent-glow': 'rgba(155, 114, 242, 0.28)',
        '--accent-text': '#FFFFFF',
        '--danger': '#E85D88',
        '--shadow': '0 12px 32px rgba(132, 98, 210, 0.12), 0 2px 6px rgba(132, 98, 210, 0.06)',
        '--input-bg': 'rgba(242, 236, 255, 0.78)',
      },
      styleConfig: {
        skin: 'pastel',
        bg: '#F9F6FF',
        bg2: '#FFF4FA',
        bgType: 'gradient',
        bgImage: '',
        bgBlur: 0,
        bgDim: 0.08,
        decor: 'petals',
        accent: '#9B72F2',
        labelColor: '#3A2E54',
        labelShadow: 'rgba(249, 246, 255, 0.95)',
        fontFamily: 'rounded',
        fontSizeScale: 1.02,
        nodeShape: 'circle',
        nodeSizeScale: 1.04,
        glowStrength: 0.75,
        edgeCurve: 1.2,
        edgeWidth: 1.05,
        edgeColors: {
          relation: '#9B72F2',
          hierarchy: '#B8A6D9',
          mention: '#F07DB8',
          tag: '#68BBE3',
          highlight: '#8458EC',
        },
        edgeLabelBg: 'rgba(253, 250, 255, 0.94)',
        edgeLabelBorder: 'rgba(155, 114, 242, 0.24)',
        edgeLabelText: '#5F4B8B',
        nodeStroke: 'rgba(255, 255, 255, 0.96)',
        nodeSelectedStroke: '#9B72F2',
        watermarkText: '送给最好的你 · 愿星光常伴 ✨',
        showWatermark: false,
        workspaceTitle: '',
      },
    },
  ];

  const PRESETS = Object.create(null);
  for (const p of PRESETS_LIST) {
    PRESETS[p.id] = p;
  }

  // =========================================================================
  // Color & Config Helpers
  // =========================================================================
  function isValidHex(str) {
    return typeof str === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(str.trim());
  }

  function normalizeHex(str, fallback = '#7C9CFF') {
    if (!isValidHex(str)) return fallback;
    let c = str.trim();
    if (c.length === 4) {
      c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    }
    return c.toUpperCase();
  }

  function hexToRgb(hex) {
    const c = normalizeHex(hex, '#7C9CFF').slice(1);
    const num = parseInt(c, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255,
    };
  }

  function hexToRgba(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function getContrastText(hex) {
    const { r, g, b } = hexToRgb(hex);
    // Relative luminance approximation (YIQ)
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 165 ? '#121521' : '#FFFFFF';
  }

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function cloneConfig(cfg) {
    return {
      ...cfg,
      edgeColors: { ...(cfg.edgeColors || {}) },
    };
  }

  function getPreset(presetId) {
    return PRESETS[presetId] || PRESETS.nebula;
  }

  function getPresetList() {
    return PRESETS_LIST.slice();
  }

  function getPresetConfig(presetId) {
    return cloneConfig(getPreset(presetId).styleConfig);
  }

  function getDefaultConfig() {
    return getPresetConfig('nebula');
  }

  function sanitizeConfig(raw) {
    const input = raw && typeof raw === 'object' ? raw : {};
    const skinId = PRESETS[input.skin] ? input.skin : 'nebula';
    const base = getPresetConfig(skinId);

    const mergedEdgeColors = {
      relation: normalizeHex(input.edgeColors && input.edgeColors.relation, base.edgeColors.relation),
      hierarchy: normalizeHex(input.edgeColors && input.edgeColors.hierarchy, base.edgeColors.hierarchy),
      mention: normalizeHex(input.edgeColors && input.edgeColors.mention, base.edgeColors.mention),
      tag: normalizeHex(input.edgeColors && input.edgeColors.tag, base.edgeColors.tag),
      highlight: normalizeHex(input.edgeColors && input.edgeColors.highlight, base.edgeColors.highlight),
    };

    return {
      skin: skinId,
      bg: normalizeHex(input.bg, base.bg),
      bg2: normalizeHex(input.bg2, base.bg2),
      bgType: VALID_BG_TYPES.includes(input.bgType) ? input.bgType : base.bgType,
      bgImage: typeof input.bgImage === 'string' ? input.bgImage : base.bgImage,
      bgBlur: clampNum(input.bgBlur, 0, 20, base.bgBlur),
      bgDim: clampNum(input.bgDim, 0, 0.85, base.bgDim),
      decor: VALID_DECORS.includes(input.decor) ? input.decor : base.decor,
      accent: normalizeHex(input.accent, base.accent),
      labelColor: typeof input.labelColor === 'string' && input.labelColor ? input.labelColor : base.labelColor,
      labelShadow: typeof input.labelShadow === 'string' && input.labelShadow ? input.labelShadow : base.labelShadow,
      fontFamily: VALID_FONTS.includes(input.fontFamily) ? input.fontFamily : base.fontFamily,
      fontSizeScale: clampNum(input.fontSizeScale, 0.75, 1.5, base.fontSizeScale),
      nodeShape: VALID_SHAPES.includes(input.nodeShape) ? input.nodeShape : base.nodeShape,
      nodeSizeScale: clampNum(input.nodeSizeScale, 0.7, 1.6, base.nodeSizeScale),
      glowStrength: clampNum(input.glowStrength, 0, 2, base.glowStrength),
      edgeCurve: clampNum(input.edgeCurve, 0, 2, base.edgeCurve),
      edgeWidth: clampNum(input.edgeWidth, 0.6, 2.5, base.edgeWidth),
      edgeColors: mergedEdgeColors,
      edgeLabelBg: typeof input.edgeLabelBg === 'string' && input.edgeLabelBg ? input.edgeLabelBg : base.edgeLabelBg,
      edgeLabelBorder:
        typeof input.edgeLabelBorder === 'string' && input.edgeLabelBorder
          ? input.edgeLabelBorder
          : base.edgeLabelBorder,
      edgeLabelText:
        typeof input.edgeLabelText === 'string' && input.edgeLabelText ? input.edgeLabelText : base.edgeLabelText,
      nodeStroke: typeof input.nodeStroke === 'string' && input.nodeStroke ? input.nodeStroke : base.nodeStroke,
      nodeSelectedStroke:
        typeof input.nodeSelectedStroke === 'string' && input.nodeSelectedStroke
          ? input.nodeSelectedStroke
          : base.nodeSelectedStroke,
      watermarkText:
        typeof input.watermarkText === 'string' ? input.watermarkText.slice(0, 80) : base.watermarkText,
      showWatermark: Boolean(input.showWatermark),
      workspaceTitle: typeof input.workspaceTitle === 'string' ? input.workspaceTitle.slice(0, 60) : '',
    };
  }

  function loadConfig() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return getDefaultConfig();
      const parsed = JSON.parse(raw);
      return sanitizeConfig(parsed);
    } catch (_err) {
      return getDefaultConfig();
    }
  }

  function saveConfig(cfg) {
    const clean = sanitizeConfig(cfg);
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      }
      return true;
    } catch (_err) {
      // If quota exceeded due to large background dataURL, retry without bgImage
      try {
        if (global.localStorage && clean.bgImage && clean.bgImage.startsWith('data:')) {
          const fallback = { ...clean, bgImage: '', bgType: clean.bgType === 'image' ? 'gradient' : clean.bgType };
          global.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback));
        }
      } catch (_ignored) {
        // ignore storage restrictions in sandboxed embeds
      }
      return false;
    }
  }

  function applyConfig(cfg, graphInstance) {
    const clean = sanitizeConfig(cfg);
    const preset = getPreset(clean.skin);

    if (typeof document !== 'undefined' && document.documentElement) {
      const root = document.documentElement;
      root.setAttribute('data-theme', preset.id);
      root.setAttribute('data-theme-mode', preset.isDark ? 'dark' : 'light');

      const vars = { ...preset.cssVars };
      // Reflect custom background & accent live on the UI chrome
      vars['--bg'] = clean.bg;
      vars['--accent'] = clean.accent;
      vars['--accent-glow'] = hexToRgba(clean.accent, preset.isDark ? 0.34 : 0.24);
      vars['--accent-text'] = getContrastText(clean.accent);
      vars['--font-sans'] = FONT_STACKS[clean.fontFamily] || FONT_STACKS.sans;

      for (const [prop, val] of Object.entries(vars)) {
        root.style.setProperty(prop, val);
      }
    }

    if (graphInstance) {
      if (typeof graphInstance.setCustomStyle === 'function') {
        graphInstance.setCustomStyle(clean);
      } else if (typeof graphInstance.setTheme === 'function') {
        const legacyTheme = preset.id === 'light' || preset.id === 'dark' ? preset.id : preset.isDark ? 'nebula' : 'light';
        graphInstance.setTheme(legacyTheme);
      }
    }

    return clean;
  }

  // =========================================================================
  // Compact Embed URL Encoding / Decoding
  // =========================================================================
  function encodeToUrlParams(cfg) {
    const clean = sanitizeConfig(cfg);
    const base = getPresetConfig(clean.skin);
    const params = { skin: clean.skin };

    if (clean.nodeShape !== base.nodeShape) {
      params.shape = clean.nodeShape;
    }
    if (clean.decor !== base.decor) {
      params.decor = clean.decor;
    }
    if (clean.fontFamily !== base.fontFamily) {
      params.font = clean.fontFamily;
    }
    if (clean.showWatermark && clean.watermarkText && clean.watermarkText.trim()) {
      params.wm = clean.watermarkText.trim().slice(0, 48);
    }
    return params;
  }

  function decodeFromUrlParams(searchParams) {
    let sp;
    if (searchParams instanceof URLSearchParams) {
      sp = searchParams;
    } else if (typeof searchParams === 'string') {
      sp = new URLSearchParams(searchParams.startsWith('?') ? searchParams.slice(1) : searchParams);
    } else if (searchParams && typeof searchParams === 'object') {
      sp = new URLSearchParams();
      for (const [k, v] of Object.entries(searchParams)) {
        if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
      }
    } else {
      return {};
    }

    const skinParam = sp.get('skin') || sp.get('theme');
    const shapeParam = sp.get('shape');
    const decorParam = sp.get('decor');
    const fontParam = sp.get('font');
    const wmParam = sp.get('wm');
    const accentParam = sp.get('accent');

    const hasAny = Boolean(
      (skinParam && PRESETS[skinParam]) ||
        (shapeParam && VALID_SHAPES.includes(shapeParam)) ||
        (decorParam && VALID_DECORS.includes(decorParam)) ||
        (fontParam && VALID_FONTS.includes(fontParam)) ||
        wmParam ||
        (accentParam && isValidHex(accentParam))
    );

    if (!hasAny) return {};

    const result = skinParam && PRESETS[skinParam] ? getPresetConfig(skinParam) : {};
    if (shapeParam && VALID_SHAPES.includes(shapeParam)) result.nodeShape = shapeParam;
    if (decorParam && VALID_DECORS.includes(decorParam)) result.decor = decorParam;
    if (fontParam && VALID_FONTS.includes(fontParam)) result.fontFamily = fontParam;
    if (accentParam && isValidHex(accentParam)) result.accent = normalizeHex(accentParam);
    if (wmParam !== null && wmParam.trim()) {
      result.watermarkText = wmParam.trim().slice(0, 80);
      result.showWatermark = true;
    }
    return result;
  }

  // =========================================================================
  // Local Image Auto-Resize Utility (<= 1280px JPEG 0.78)
  // =========================================================================
  function resizeImageFile(file, maxDim = 1280, quality = 0.78) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('未选择图片文件'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('图片格式无法解析'));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          try {
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            resolve(dataUrl);
          } catch (err) {
            reject(err);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // =========================================================================
  // Shape SVG Icons for Tab 2
  // =========================================================================
  const SHAPE_ITEMS = [
    {
      id: 'circle',
      label: '圆形',
      svg: '<svg viewBox="0 0 28 28" class="diy-shape-svg"><circle cx="14" cy="14" r="9.5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2"/></svg>',
    },
    {
      id: 'rounded',
      label: '圆角卡片',
      svg: '<svg viewBox="0 0 28 28" class="diy-shape-svg"><rect x="4.5" y="6" width="19" height="16" rx="5" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2"/></svg>',
    },
    {
      id: 'hexagon',
      label: '六边形',
      svg: '<svg viewBox="0 0 28 28" class="diy-shape-svg"><polygon points="14,3.5 23,8.8 23,19.2 14,24.5 5,19.2 5,8.8" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    },
    {
      id: 'diamond',
      label: '菱形',
      svg: '<svg viewBox="0 0 28 28" class="diy-shape-svg"><polygon points="14,3.5 24.5,14 14,24.5 3.5,14" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    },
    {
      id: 'star',
      label: '星形',
      svg: '<svg viewBox="0 0 28 28" class="diy-shape-svg"><polygon points="14,3 17.2,9.8 24.7,10.7 19.2,15.8 20.6,23.2 14,19.5 7.4,23.2 8.8,15.8 3.3,10.7 10.8,9.8" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
    },
    {
      id: 'heart',
      label: '爱心',
      svg: '<svg viewBox="0 0 28 28" class="diy-shape-svg"><path d="M14 23.2C14 23.2 4.5 17.1 4.5 10.7C4.5 7.5 7 5.2 9.9 5.2C11.8 5.2 13.3 6.2 14 7.7C14.7 6.2 16.2 5.2 18.1 5.2C21 5.2 23.5 7.5 23.5 10.7C23.5 17.1 14 23.2 14 23.2Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    },
  ];

  const DECOR_ITEMS = [
    { id: 'stars', icon: '✨', label: '星海' },
    { id: 'dots', icon: '⚬', label: '点阵' },
    { id: 'grid', icon: '▦', label: '网格' },
    { id: 'petals', icon: '🌸', label: '飘落樱花' },
    { id: 'fireflies', icon: '🌟', label: '萤火虫' },
    { id: 'none', icon: '⊘', label: '纯净无装饰' },
  ];

  const BG_MODES = [
    { id: 'nebula', label: '预设' },
    { id: 'solid', label: '纯色' },
    { id: 'gradient', label: '渐变' },
    { id: 'image', label: '自定义图片' },
  ];

  const FONT_ITEMS = [
    { id: 'sans', label: '现代无衬线', sample: 'Aa 星图', stack: FONT_STACKS.sans },
    { id: 'serif', label: '文艺宋体', sample: 'Aa 星图', stack: FONT_STACKS.serif },
    { id: 'rounded', label: '圆润手写', sample: 'Aa 星图', stack: FONT_STACKS.rounded },
    { id: 'mono', label: '极客等宽', sample: 'Aa 01', stack: FONT_STACKS.mono },
  ];

  const EDGE_COLOR_FIELDS = [
    { key: 'relation', label: '数据库关联', badge: '实线' },
    { key: 'hierarchy', label: '页面层级', badge: '虚线' },
    { key: 'mention', label: '正文提及', badge: '点线' },
    { key: 'tag', label: '标签聚类', badge: '#标签' },
    { key: 'highlight', label: '选中高亮', badge: '焦点' },
  ];

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Keep track of active mounted controller so DiyThemeStudio.updatePanelState(cfg) works directly too
  let activeController = null;

  // =========================================================================
  // Full 4-Tab Interactive DIY Customizer Panel
  // =========================================================================
  function mountPanel(containerEl, callbacks = {}) {
    if (!containerEl) return null;

    let currentCfg = sanitizeConfig(callbacks.config || loadConfig());
    let activeTab = 'skin';

    const onChange = typeof callbacks.onChange === 'function' ? callbacks.onChange : () => {};
    const onReset = typeof callbacks.onReset === 'function' ? callbacks.onReset : null;
    const onExportSkin = typeof callbacks.onExportSkin === 'function' ? callbacks.onExportSkin : null;
    const onImportSkin = typeof callbacks.onImportSkin === 'function' ? callbacks.onImportSkin : null;

    containerEl.innerHTML = `
      <div class="diy-panel">
        <div class="diy-tabs" role="tablist" aria-label="DIY 装扮分类">
          <button type="button" class="diy-tab-btn active" data-diy-tab="skin" role="tab" aria-selected="true">🎨 皮肤</button>
          <button type="button" class="diy-tab-btn" data-diy-tab="node" role="tab" aria-selected="false">🔮 节点</button>
          <button type="button" class="diy-tab-btn" data-diy-tab="edge" role="tab" aria-selected="false">✨ 连线</button>
          <button type="button" class="diy-tab-btn" data-diy-tab="extra" role="tab" aria-selected="false">💌 彩蛋</button>
        </div>

        <div class="diy-tab-body">
          <!-- TAB 1: 皮肤与背景 -->
          <div class="diy-tab-pane active" data-diy-pane="skin">
            <div class="diy-section">
              <div class="diy-section-title">8 款精选主题皮肤</div>
              <div class="diy-skin-grid" data-role="skin-grid">
                ${PRESETS_LIST.map(
                  (p) => `
                  <button type="button" class="diy-skin-card" data-skin-id="${p.id}" title="${escapeHtml(p.name)}">
                    <div class="diy-skin-preview" style="background: linear-gradient(135deg, ${p.previewColors[0]} 0%, ${p.previewColors[2]} 100%);">
                      <span class="diy-skin-dots">
                        <i style="background:${p.previewColors[1]}; box-shadow: 0 0 8px ${p.previewColors[1]};"></i>
                        <i style="background:${p.previewColors[1]}; opacity:0.65;"></i>
                        <i style="background:${p.isDark ? '#FFFFFF' : p.previewColors[1]}; opacity:0.5;"></i>
                      </span>
                      <span class="diy-skin-check" aria-hidden="true">✓</span>
                    </div>
                    <div class="diy-skin-meta">
                      <span class="diy-skin-icon">${p.icon}</span>
                      <span class="diy-skin-name">${escapeHtml(p.name)}</span>
                    </div>
                  </button>`
                ).join('')}
              </div>
            </div>

            <div class="diy-section">
              <div class="diy-section-title">画布背景模式</div>
              <div class="diy-segmented" data-role="bg-type-group">
                ${BG_MODES.map(
                  (m) => `<button type="button" class="diy-seg-btn" data-bg-type="${m.id}">${m.label}</button>`
                ).join('')}
              </div>

              <div class="diy-color-pair" data-role="bg-color-pair">
                <label class="diy-color-box">
                  <span>主背景色</span>
                  <div class="diy-color-input-wrap">
                    <input type="color" data-field="bg" class="diy-color-picker" />
                    <span class="diy-hex-text" data-hex="bg">#0B0E17</span>
                  </div>
                </label>
                <label class="diy-color-box" data-role="bg2-box">
                  <span>渐变副色</span>
                  <div class="diy-color-input-wrap">
                    <input type="color" data-field="bg2" class="diy-color-picker" />
                    <span class="diy-hex-text" data-hex="bg2">#161D38</span>
                  </div>
                </label>
              </div>

              <div class="diy-image-controls" data-role="bg-image-controls" style="display:none;">
                <input type="url" data-field="bgImage" class="diy-text-input" placeholder="粘贴背景图片网址 (https://...)" />
                <div class="diy-upload-row">
                  <button type="button" class="diy-btn-subtle" data-action="upload-bg">📷 上传本地图片</button>
                  <button type="button" class="diy-btn-subtle diy-btn-danger" data-action="clear-bg" style="display:none;">清除图片</button>
                  <input type="file" accept="image/*" data-role="bg-file-input" style="display:none;" />
                </div>
                <div class="diy-bg-thumb" data-role="bg-thumb" style="display:none;">
                  <img data-role="bg-thumb-img" alt="背景预览" />
                  <span class="diy-bg-thumb-tip">已自动优化压缩</span>
                </div>
                <div class="diy-slider-group">
                  <div class="diy-slider-head"><span>背景模糊度</span><span class="diy-slider-val" data-val="bgBlur">0 px</span></div>
                  <input type="range" data-field="bgBlur" min="0" max="20" step="1" />
                </div>
                <div class="diy-slider-group">
                  <div class="diy-slider-head"><span>背景暗化遮罩</span><span class="diy-slider-val" data-val="bgDim">25%</span></div>
                  <input type="range" data-field="bgDim" min="0" max="0.85" step="0.05" />
                </div>
              </div>
            </div>

            <div class="diy-section">
              <div class="diy-section-title">氛围动态装饰</div>
              <div class="diy-chip-grid" data-role="decor-grid">
                ${DECOR_ITEMS.map(
                  (d) => `<button type="button" class="diy-chip-btn" data-decor="${d.id}"><span>${d.icon}</span><span>${d.label}</span></button>`
                ).join('')}
              </div>
            </div>

            <div class="diy-section">
              <div class="diy-section-title">主题强调色</div>
              <div class="diy-swatch-row" data-role="accent-swatches">
                ${ACCENT_SWATCHES.map(
                  (hex) => `<button type="button" class="diy-swatch" data-accent-swatch="${hex}" style="background:${hex};" title="${hex}"></button>`
                ).join('')}
                <label class="diy-swatch-custom" title="自定义强调色">
                  <input type="color" data-field="accent" class="diy-color-picker" />
                </label>
              </div>
            </div>
          </div>

          <!-- TAB 2: 节点造型 -->
          <div class="diy-tab-pane" data-diy-pane="node">
            <div class="diy-section">
              <div class="diy-section-title">默认节点形状</div>
              <div class="diy-shape-grid" data-role="shape-grid">
                ${SHAPE_ITEMS.map(
                  (s) => `
                  <button type="button" class="diy-shape-btn" data-shape="${s.id}">
                    ${s.svg}
                    <span>${s.label}</span>
                  </button>`
                ).join('')}
              </div>
            </div>

            <div class="diy-section">
              <div class="diy-section-title">大小与光晕</div>
              <div class="diy-slider-group">
                <div class="diy-slider-head"><span>节点大小比例</span><span class="diy-slider-val" data-val="nodeSizeScale">1.00×</span></div>
                <input type="range" data-field="nodeSizeScale" min="0.7" max="1.6" step="0.05" />
              </div>
              <div class="diy-slider-group">
                <div class="diy-slider-head"><span>星光发光强度</span><span class="diy-slider-val" data-val="glowStrength">1.1</span></div>
                <input type="range" data-field="glowStrength" min="0" max="2" step="0.1" />
              </div>
            </div>

            <div class="diy-section">
              <div class="diy-section-title">画布与界面字体</div>
              <div class="diy-font-grid" data-role="font-grid">
                ${FONT_ITEMS.map(
                  (f) => `
                  <button type="button" class="diy-font-card" data-font="${f.id}">
                    <span class="diy-font-sample" style="font-family:${f.stack.replace(/"/g, "'")};">${f.sample}</span>
                    <span class="diy-font-label">${f.label}</span>
                  </button>`
                ).join('')}
              </div>
            </div>

            <div class="diy-section">
              <div class="diy-slider-group">
                <div class="diy-slider-head"><span>节点文字大小</span><span class="diy-slider-val" data-val="fontSizeScale">1.00×</span></div>
                <input type="range" data-field="fontSizeScale" min="0.75" max="1.5" step="0.05" />
              </div>
            </div>
          </div>

          <!-- TAB 3: 连线与色彩 -->
          <div class="diy-tab-pane" data-diy-pane="edge">
            <div class="diy-section">
              <div class="diy-section-title">连线形态</div>
              <div class="diy-slider-group">
                <div class="diy-slider-head"><span>连线弯曲弧度</span><span class="diy-slider-val" data-val="edgeCurve">1.0</span></div>
                <input type="range" data-field="edgeCurve" min="0" max="2" step="0.1" />
                <div class="diy-slider-scale"><span>0 极简直线</span><span>2 柔美弧线</span></div>
              </div>
              <div class="diy-slider-group">
                <div class="diy-slider-head"><span>连线粗细比例</span><span class="diy-slider-val" data-val="edgeWidth">1.0×</span></div>
                <input type="range" data-field="edgeWidth" min="0.6" max="2.5" step="0.1" />
              </div>
            </div>

            <div class="diy-section">
              <div class="diy-section-title">关系连线专属配色</div>
              <div class="diy-color-list">
                ${EDGE_COLOR_FIELDS.map(
                  (f) => `
                  <label class="diy-color-row">
                    <span class="diy-color-row-label">
                      <span>${f.label}</span>
                      <em class="diy-mini-badge">${f.badge}</em>
                    </span>
                    <div class="diy-color-input-wrap">
                      <span class="diy-hex-text" data-edge-hex="${f.key}">#7C9CFF</span>
                      <input type="color" data-edge-color="${f.key}" class="diy-color-picker" />
                    </div>
                  </label>`
                ).join('')}
              </div>
            </div>
          </div>

          <!-- TAB 4: 标题与彩蛋 -->
          <div class="diy-tab-pane" data-diy-pane="extra">
            <div class="diy-section">
              <div class="diy-section-title">专属画布标题</div>
              <input type="text" data-field="workspaceTitle" class="diy-text-input" maxlength="60" placeholder="留空则使用当前模板或 Notion 标题" />
              <div class="diy-help-text">填写后会覆盖左上角名称，也支持直接双击顶部标题改名。</div>
            </div>

            <div class="diy-section">
              <div class="diy-section-title">画布右下角浪漫水印 / 寄语</div>
              <label class="diy-toggle-row">
                <span>开启画布右下角专属水印</span>
                <input type="checkbox" data-field="showWatermark" class="diy-switch" />
              </label>
              <input type="text" data-field="watermarkText" class="diy-text-input" maxlength="80" placeholder="送给最好的你 · 愿星光常伴 ✨" />
              <div class="diy-watermark-presets" data-role="wm-presets">
                ${WATERMARK_PRESETS.map(
                  (text) => `<button type="button" class="diy-wm-chip" data-wm-preset="${escapeHtml(text)}">${escapeHtml(text)}</button>`
                ).join('')}
              </div>
            </div>

            <div class="diy-section">
              <div class="diy-section-title">皮肤包分享与重置</div>
              <div class="diy-action-stack">
                <div class="diy-action-row">
                  <button type="button" class="diy-btn-subtle" data-action="export-skin">📤 导出皮肤包 JSON</button>
                  <button type="button" class="diy-btn-subtle" data-action="import-skin">📥 导入皮肤包 JSON</button>
                  <input type="file" accept=".json,application/json" data-role="skin-file-input" style="display:none;" />
                </div>
                <button type="button" class="diy-btn-subtle diy-btn-danger diy-btn-full" data-action="reset-skin">↺ 恢复默认星云皮肤</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const q = (sel) => containerEl.querySelector(sel);
    const qAll = (sel) => Array.from(containerEl.querySelectorAll(sel));

    function emitChange(nextPartial, replaceAll = false) {
      if (replaceAll) {
        currentCfg = sanitizeConfig(nextPartial);
      } else {
        currentCfg = sanitizeConfig({
          ...currentCfg,
          ...nextPartial,
          edgeColors: {
            ...currentCfg.edgeColors,
            ...(nextPartial.edgeColors || {}),
          },
        });
      }
      syncUI();
      onChange(cloneConfig(currentCfg));
    }

    function syncUI() {
      // Skin cards
      qAll('[data-skin-id]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.skinId === currentCfg.skin);
      });

      // Bg type segmented
      qAll('[data-bg-type]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.bgType === currentCfg.bgType);
      });

      // Show/hide bg2 & image controls
      const bg2Box = q('[data-role="bg2-box"]');
      if (bg2Box) {
        bg2Box.style.opacity = currentCfg.bgType === 'solid' ? '0.45' : '1';
      }
      const imgControls = q('[data-role="bg-image-controls"]');
      if (imgControls) {
        imgControls.style.display = currentCfg.bgType === 'image' ? 'flex' : 'none';
      }

      // Color inputs
      const bgInput = q('[data-field="bg"]');
      if (bgInput) bgInput.value = normalizeHex(currentCfg.bg, '#0B0E17');
      const bgHex = q('[data-hex="bg"]');
      if (bgHex) bgHex.textContent = normalizeHex(currentCfg.bg, '#0B0E17');

      const bg2Input = q('[data-field="bg2"]');
      if (bg2Input) bg2Input.value = normalizeHex(currentCfg.bg2, '#161D38');
      const bg2Hex = q('[data-hex="bg2"]');
      if (bg2Hex) bg2Hex.textContent = normalizeHex(currentCfg.bg2, '#161D38');

      // Bg image URL + thumbnail
      const bgImgInput = q('[data-field="bgImage"]');
      if (bgImgInput) {
        if (currentCfg.bgImage && currentCfg.bgImage.startsWith('data:')) {
          bgImgInput.value = '';
          bgImgInput.placeholder = '已使用本地上传图片（或粘贴新网址替换）';
        } else {
          if (document.activeElement !== bgImgInput) {
            bgImgInput.value = currentCfg.bgImage || '';
          }
          bgImgInput.placeholder = '粘贴背景图片网址 (https://...)';
        }
      }

      const clearBgBtn = q('[data-action="clear-bg"]');
      const thumbBox = q('[data-role="bg-thumb"]');
      const thumbImg = q('[data-role="bg-thumb-img"]');
      if (currentCfg.bgImage) {
        if (clearBgBtn) clearBgBtn.style.display = 'inline-flex';
        if (thumbBox && thumbImg) {
          thumbImg.src = currentCfg.bgImage;
          thumbBox.style.display = 'flex';
        }
      } else {
        if (clearBgBtn) clearBgBtn.style.display = 'none';
        if (thumbBox) thumbBox.style.display = 'none';
      }

      // Sliders & readouts
      const setRange = (field, val, text) => {
        const el = q(`[data-field="${field}"]`);
        if (el) el.value = String(val);
        const readout = q(`[data-val="${field}"]`);
        if (readout) readout.textContent = text;
      };

      setRange('bgBlur', currentCfg.bgBlur, `${Math.round(currentCfg.bgBlur)} px`);
      setRange('bgDim', currentCfg.bgDim, `${Math.round(currentCfg.bgDim * 100)}%`);
      setRange('nodeSizeScale', currentCfg.nodeSizeScale, `${Number(currentCfg.nodeSizeScale).toFixed(2)}×`);
      setRange('glowStrength', currentCfg.glowStrength, Number(currentCfg.glowStrength).toFixed(1));
      setRange('fontSizeScale', currentCfg.fontSizeScale, `${Number(currentCfg.fontSizeScale).toFixed(2)}×`);
      setRange('edgeCurve', currentCfg.edgeCurve, Number(currentCfg.edgeCurve).toFixed(1));
      setRange('edgeWidth', currentCfg.edgeWidth, `${Number(currentCfg.edgeWidth).toFixed(1)}×`);

      // Decor chips
      qAll('[data-decor]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.decor === currentCfg.decor);
      });

      // Accent swatches + picker
      const normAccent = normalizeHex(currentCfg.accent, '#7C9CFF');
      qAll('[data-accent-swatch]').forEach((btn) => {
        btn.classList.toggle('active', normalizeHex(btn.dataset.accentSwatch) === normAccent);
      });
      const accentInput = q('[data-field="accent"]');
      if (accentInput) accentInput.value = normAccent;

      // Shapes
      qAll('[data-shape]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.shape === currentCfg.nodeShape);
      });

      // Fonts
      qAll('[data-font]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.font === currentCfg.fontFamily);
      });

      // Edge colors
      for (const f of EDGE_COLOR_FIELDS) {
        const hex = normalizeHex(currentCfg.edgeColors[f.key], '#7C9CFF');
        const input = q(`[data-edge-color="${f.key}"]`);
        const label = q(`[data-edge-hex="${f.key}"]`);
        if (input) input.value = hex;
        if (label) label.textContent = hex;
      }

      // Workspace title & watermark
      const titleInput = q('[data-field="workspaceTitle"]');
      if (titleInput && document.activeElement !== titleInput) {
        titleInput.value = currentCfg.workspaceTitle || '';
      }
      const wmToggle = q('[data-field="showWatermark"]');
      if (wmToggle) wmToggle.checked = Boolean(currentCfg.showWatermark);
      const wmInput = q('[data-field="watermarkText"]');
      if (wmInput && document.activeElement !== wmInput) {
        wmInput.value = currentCfg.watermarkText || '';
      }
    }

    // --- Event Wiring ---
    // Tabs
    qAll('[data-diy-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.diyTab;
        qAll('[data-diy-tab]').forEach((b) => {
          const isAct = b.dataset.diyTab === activeTab;
          b.classList.toggle('active', isAct);
          b.setAttribute('aria-selected', String(isAct));
        });
        qAll('[data-diy-pane]').forEach((pane) => {
          pane.classList.toggle('active', pane.dataset.diyPane === activeTab);
        });
      });
    });

    // Skin Preset Cards
    qAll('[data-skin-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const presetCfg = getPresetConfig(btn.dataset.skinId);
        // Preserve user's personal title & watermark choices across skin switches
        presetCfg.workspaceTitle = currentCfg.workspaceTitle;
        presetCfg.watermarkText = currentCfg.watermarkText;
        presetCfg.showWatermark = currentCfg.showWatermark;
        emitChange(presetCfg, true);
      });
    });

    // Background Type
    qAll('[data-bg-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        emitChange({ bgType: btn.dataset.bgType });
      });
    });

    // Background Colors
    q('[data-field="bg"]').addEventListener('input', (e) => {
      emitChange({ bg: e.target.value });
    });
    q('[data-field="bg2"]').addEventListener('input', (e) => {
      const next = { bg2: e.target.value };
      if (currentCfg.bgType === 'solid') next.bgType = 'gradient';
      emitChange(next);
    });

    // Background Image URL & Local Upload
    q('[data-field="bgImage"]').addEventListener('change', (e) => {
      const url = e.target.value.trim();
      emitChange({ bgImage: url, bgType: url ? 'image' : currentCfg.bgType });
    });

    const bgFileInput = q('[data-role="bg-file-input"]');
    q('[data-action="upload-bg"]').addEventListener('click', () => {
      bgFileInput.click();
    });
    bgFileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        const dataUrl = await resizeImageFile(file, 1280, 0.78);
        emitChange({ bgType: 'image', bgImage: dataUrl });
      } catch (err) {
        if (global.console && console.warn) console.warn('[DiyThemeStudio] Image upload failed:', err);
      }
    });

    q('[data-action="clear-bg"]').addEventListener('click', () => {
      emitChange({ bgImage: '', bgType: 'gradient' });
    });

    // Sliders
    const bindRange = (field) => {
      const el = q(`[data-field="${field}"]`);
      if (!el) return;
      el.addEventListener('input', (e) => {
        emitChange({ [field]: Number(e.target.value) });
      });
    };
    ['bgBlur', 'bgDim', 'nodeSizeScale', 'glowStrength', 'fontSizeScale', 'edgeCurve', 'edgeWidth'].forEach(bindRange);

    // Ambient Decor
    qAll('[data-decor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        emitChange({ decor: btn.dataset.decor });
      });
    });

    // Accent Color
    qAll('[data-accent-swatch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        emitChange({
          accent: btn.dataset.accentSwatch,
          nodeSelectedStroke: btn.dataset.accentSwatch,
        });
      });
    });
    q('[data-field="accent"]').addEventListener('input', (e) => {
      emitChange({
        accent: e.target.value,
        nodeSelectedStroke: e.target.value,
      });
    });

    // Node Shape
    qAll('[data-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        emitChange({ nodeShape: btn.dataset.shape });
      });
    });

    // Font Family
    qAll('[data-font]').forEach((btn) => {
      btn.addEventListener('click', () => {
        emitChange({ fontFamily: btn.dataset.font });
      });
    });

    // Edge Colors
    qAll('[data-edge-color]').forEach((input) => {
      input.addEventListener('input', (e) => {
        const key = input.dataset.edgeColor;
        emitChange({ edgeColors: { [key]: e.target.value } });
      });
    });

    // Workspace Title & Watermark
    q('[data-field="workspaceTitle"]').addEventListener('input', (e) => {
      emitChange({ workspaceTitle: e.target.value });
    });
    q('[data-field="showWatermark"]').addEventListener('change', (e) => {
      emitChange({ showWatermark: Boolean(e.target.checked) });
    });
    q('[data-field="watermarkText"]').addEventListener('input', (e) => {
      emitChange({ watermarkText: e.target.value, showWatermark: true });
    });
    qAll('[data-wm-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        emitChange({ watermarkText: btn.dataset.wmPreset, showWatermark: true });
      });
    });

    // Export Skin JSON
    q('[data-action="export-skin"]').addEventListener('click', () => {
      const snapshot = cloneConfig(currentCfg);
      if (onExportSkin) {
        onExportSkin(snapshot);
        return;
      }
      const payload = {
        type: 'notion-graph-diy-skin',
        version: 1,
        exportedAt: new Date().toISOString(),
        config: snapshot,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `notion-graph-skin-${snapshot.skin || 'custom'}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    // Import Skin JSON
    const skinFileInput = q('[data-role="skin-file-input"]');
    q('[data-action="import-skin"]').addEventListener('click', () => {
      skinFileInput.click();
    });
    skinFileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          const candidate = parsed && parsed.config ? parsed.config : parsed;
          const next = sanitizeConfig(candidate);
          currentCfg = next;
          syncUI();
          if (onImportSkin) {
            onImportSkin(cloneConfig(next));
          } else {
            onChange(cloneConfig(next));
          }
        } catch (err) {
          if (global.console && console.warn) console.warn('[DiyThemeStudio] Invalid skin JSON:', err);
        }
      };
      reader.readAsText(file);
    });

    // Reset Skin
    q('[data-action="reset-skin"]').addEventListener('click', () => {
      if (onReset) {
        onReset();
        return;
      }
      const def = getDefaultConfig();
      emitChange(def, true);
    });

    syncUI();

    const controller = {
      updatePanelState(newCfg) {
        currentCfg = sanitizeConfig(newCfg);
        syncUI();
      },
      getConfig() {
        return cloneConfig(currentCfg);
      },
      destroy() {
        containerEl.innerHTML = '';
        if (activeController === controller) activeController = null;
      },
    };

    activeController = controller;
    return controller;
  }

  function updatePanelState(newCfg) {
    if (activeController) {
      activeController.updatePanelState(newCfg);
    }
  }

  const DiyThemeStudio = {
    PRESETS,
    PRESETS_LIST,
    FONT_STACKS,
    getPreset,
    getPresetList,
    getPresetConfig,
    getDefaultConfig,
    sanitizeConfig,
    loadConfig,
    saveConfig,
    applyConfig,
    encodeToUrlParams,
    decodeFromUrlParams,
    resizeImageFile,
    mountPanel,
    updatePanelState,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = DiyThemeStudio;
  }
  if (global) {
    global.DiyThemeStudio = DiyThemeStudio;
  }
})(typeof window !== 'undefined' ? window : globalThis);
