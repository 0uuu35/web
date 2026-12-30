/**
 * Notion 关系网 · DIY 星图工坊 — Application Controller
 * Integrates ConstellationGraph, DiyThemeStudio, GraphTemplates, and Notion DIY Mapping API.
 */

(function () {
  'use strict';

  const PALETTE = [
    '#7C9CFF',
    '#F48FB1',
    '#64DFDF',
    '#FFD166',
    '#B388FF',
    '#80ED99',
    '#FF9F7A',
    '#56CFE1',
    '#F7AEF8',
    '#A3C4F3',
  ];

  const VALID_LAYOUTS = ['force', 'cluster', 'radial', 'tree', 'circle'];
  const LAYOUT_LABELS = {
    force: '✦ 星云',
    cluster: '◎ 分组',
    radial: '◉ 星轨',
    tree: '🌿 树状',
    circle: '⭕ 环形',
  };

  const STORAGE_KEY_TOKEN = 'notion_constellation_token';
  const STORAGE_KEY_DB = 'notion_constellation_db';
  const STORAGE_KEY_MAPPING = 'notion_constellation_mapping_v1';
  const STORAGE_KEY_CUSTOM = 'notion_constellation_custom_graph';
  const STORAGE_KEY_ONBOARD = 'notion_constellation_onboard_seen_v2';
  const STORAGE_KEY_MD_DIR = 'notion_constellation_md_dir_v1';
  const STORAGE_KEY_MD_EXPORT_DIR = 'notion_constellation_md_export_dir_v1';
  const MAX_HISTORY = 30;

  const Templates = window.GraphTemplates || [];
  const DiyStudio = window.DiyThemeStudio;
  const MdIO = window.MarkdownGraphIO;

  function getTemplateById(id) {
    if (Templates && typeof Templates.get === 'function') {
      return Templates.get(id) || Templates.get('knowledge');
    }
    const found = Templates.find((t) => t.id === id) || Templates[0];
    return found ? JSON.parse(JSON.stringify(found)) : { id: 'empty', title: '我的关系网', nodes: [], edges: [] };
  }

  const state = {
    sourceMode: 'knowledge', // template id | 'notion' | 'markdown' | 'custom'
    workspaceTitle: '星尘知识库',
    rawNodes: [],
    rawEdges: [],
    notionCache: null,
    markdownCache: null, // { title, vaultName, source, nodes, edges, dirPath?, fileCount, ghostCount }
    markdownBundleCache: null, // last browser-dropped/picked bundle for instant re-parse
    exportFormat: 'obsidian', // 'obsidian' | 'markdown'
    availableProperties: null,
    notionMapping: {
      groupByProperty: '',
      avatarProperty: '',
      includePageCoverAsAvatar: false,
      sizeProperty: '',
      notesProperty: '',
      relationWhitelist: [],
      edgeColorMap: {},
    },
    serverCapabilities: {
      online: false,
      hasEnvToken: false,
      hasEnvDatabaseId: false,
      supportsDiyProfile: false,
      supportsLocalMarkdown: false,
    },
    filters: {
      relation: true,
      hierarchy: true,
      mention: true,
      tags: false,
      hiddenGroups: new Set(),
    },
    diyConfig: DiyStudio ? DiyStudio.loadConfig() : { skin: 'nebula' },
    layout: 'force',
    highlightDepth: 1,
    embedMode: false,
    minimapOpen: false,
    diyDrawerOpen: false,
    pathBannerOpen: false,
    selectedColor: PALETTE[0],
    editSelectedColor: PALETTE[0],
    editingNodeId: null,
    editingEdgeId: null,
    pendingLinkPair: null, // { sourceId, targetId }
    pendingNewNodeWorldPos: null, // { x, y } from right-click canvas
  };

  // Undo / Redo History
  const undoStack = [];
  const redoStack = [];

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const canvas = $('graph-canvas');

  // Toast helper
  let toastTimer = null;
  function showToast(msg, duration = 2600) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), duration);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function edgeTypeLabel(type) {
    if (type === 'relation') return '关联';
    if (type === 'hierarchy') return '层级';
    if (type === 'mention') return '提及';
    if (type === 'tag') return '标签';
    return '连接';
  }

  // Instantiate Upgraded Graph Engine
  const graph = new window.ConstellationGraph(canvas, {
    onSelectNode: (node) => {
      if (node && state.diyDrawerOpen) {
        setDiyDrawerOpen(false);
      }
      renderInspector(node);
    },
    onPinToggle: (node) => {
      const raw = state.rawNodes.find((n) => n.id === node.id);
      if (raw) {
        raw.pinned = node.pinned;
        raw.x = node.x;
        raw.y = node.y;
      }
      showToast(node.pinned ? `📌 已固定「${node.label}」的位置` : `已解除「${node.label}」的位置固定`);
      if (graph.selectedNode && graph.selectedNode.id === node.id) {
        renderInspector(node);
      }
    },
    onContextMenu: (info) => {
      if (state.embedMode) return;
      openContextMenu(info);
    },
    onLinkDragComplete: (sourceNode, targetNode) => {
      if (state.embedMode) return;
      if (!sourceNode || !targetNode || sourceNode.id === targetNode.id) return;
      if (sourceNode.kind === 'tag' || targetNode.kind === 'tag') {
        showToast('标签聚类节点不支持手动连线哦');
        return;
      }
      openQuickLinkPopover(sourceNode, targetNode);
    },
  });

  // =========================================================================
  // Right Panel Coordination & Drawer Helpers
  // =========================================================================
  function syncRightPanelClass() {
    const inspOpen = $('inspector-card').classList.contains('open');
    const diyOpen = $('diy-drawer').classList.contains('open');
    document.body.classList.toggle('right-panel-open', inspOpen || diyOpen);
  }

  function setSidebarDrawerOpen(open) {
    const drawer = $('sidebar-drawer');
    const isOpen = Boolean(open);
    drawer.classList.toggle('open', isOpen);
    $('btn-toggle-sidebar').classList.toggle('active', isOpen);
    if (isOpen && window.innerWidth <= 600) {
      if (state.diyDrawerOpen) setDiyDrawerOpen(false);
      if ($('inspector-card').classList.contains('open')) {
        graph.selectNode(null);
      }
    }
  }

  function setDiyDrawerOpen(open) {
    state.diyDrawerOpen = Boolean(open);
    $('diy-drawer').classList.toggle('open', state.diyDrawerOpen);
    $('btn-toggle-diy').classList.toggle('active', state.diyDrawerOpen);
    if (state.diyDrawerOpen) {
      $('inspector-card').classList.remove('open');
      if (window.innerWidth <= 600) {
        $('sidebar-drawer').classList.remove('open');
        $('btn-toggle-sidebar').classList.remove('active');
      }
    }
    syncRightPanelClass();
  }

  // =========================================================================
  // Undo / Redo History Engine
  // =========================================================================
  function syncLivePositionsToRaw() {
    if (!graph || !graph.nodeById) return;
    for (const raw of state.rawNodes) {
      const live = graph.nodeById.get(raw.id);
      if (live) {
        raw.x = live.x;
        raw.y = live.y;
        raw.pinned = Boolean(live.pinned);
      }
    }
  }

  function createSnapshot(actionLabel) {
    syncLivePositionsToRaw();
    return {
      actionLabel: actionLabel || '修改画布',
      workspaceTitle: state.workspaceTitle,
      rawNodes: state.rawNodes.map((n) => ({
        ...n,
        tags: Array.isArray(n.tags) ? [...n.tags] : [],
        properties: Array.isArray(n.properties) ? n.properties.map((p) => ({ ...p })) : [],
      })),
      rawEdges: state.rawEdges.map((e) => ({ ...e })),
    };
  }

  function updateUndoRedoButtons() {
    const uBtn = $('btn-undo');
    const rBtn = $('btn-redo');
    if (uBtn) uBtn.disabled = undoStack.length === 0;
    if (rBtn) rBtn.disabled = redoStack.length === 0;
  }

  function pushHistory(actionLabel) {
    undoStack.push(createSnapshot(actionLabel));
    if (undoStack.length > MAX_HISTORY) {
      undoStack.shift();
    }
    redoStack.length = 0;
    updateUndoRedoButtons();
  }

  function restoreSnapshot(snap) {
    state.workspaceTitle = snap.workspaceTitle;
    state.rawNodes = snap.rawNodes.map((n) => ({
      ...n,
      tags: Array.isArray(n.tags) ? [...n.tags] : [],
      properties: Array.isArray(n.properties) ? n.properties.map((p) => ({ ...p })) : [],
    }));
    state.rawEdges = snap.rawEdges.map((e) => ({ ...e }));

    const prevSelectedId = graph.selectedNode ? graph.selectedNode.id : null;
    rebuildVisibleGraph({ preservePositions: true, fit: false });
    if (prevSelectedId && graph.nodeById.has(prevSelectedId)) {
      graph.selectNode(prevSelectedId);
    } else {
      graph.selectNode(null);
    }
    saveCustomBackup();
  }

  function performUndo() {
    if (undoStack.length === 0) {
      showToast('已经是最早一步啦');
      return;
    }
    const prev = undoStack.pop();
    redoStack.push(createSnapshot(prev.actionLabel));
    restoreSnapshot(prev);
    updateUndoRedoButtons();
    showToast(`↶ 已撤销：${prev.actionLabel}`);
  }

  function performRedo() {
    if (redoStack.length === 0) {
      showToast('没有可重做的步骤');
      return;
    }
    const next = redoStack.pop();
    undoStack.push(createSnapshot(next.actionLabel));
    restoreSnapshot(next);
    updateUndoRedoButtons();
    showToast(`↷ 已重做：${next.actionLabel}`);
  }

  // =========================================================================
  // DIY Theme Studio & Local Server Profile Sync
  // =========================================================================
  let diyPanelController = null;
  let serverProfileTimer = null;

  function scheduleSaveServerProfile() {
    if (!state.serverCapabilities.online || !state.serverCapabilities.supportsDiyProfile || state.embedMode) {
      return;
    }
    clearTimeout(serverProfileTimer);
    serverProfileTimer = setTimeout(async () => {
      try {
        await fetch('/api/diy-profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            theme: state.diyConfig,
            notionMapping: state.notionMapping,
            updatedAt: new Date().toISOString(),
          }),
        });
      } catch {
        // Ignore offline/network hiccups silently
      }
    }, 550);
  }

  function applyDiyConfig(cfg, { persist = true, syncPanel = false, silent = true, toastText = '' } = {}) {
    if (!DiyStudio) return;
    const applied = DiyStudio.applyConfig(cfg, graph);
    state.diyConfig = applied;

    const preset = DiyStudio.getPreset(applied.skin);
    const themeIcon = $('theme-icon');
    if (themeIcon && preset) {
      themeIcon.textContent = preset.icon || '🌌';
    }

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', applied.bg || preset?.styleConfig?.bg || '#0B0E17');
    }

    if (applied.workspaceTitle && applied.workspaceTitle.trim()) {
      state.workspaceTitle = applied.workspaceTitle.trim();
      $('workspace-title').textContent = state.workspaceTitle;
    }

    if (syncPanel && diyPanelController) {
      diyPanelController.updatePanelState(applied);
    }

    if (persist) {
      DiyStudio.saveConfig(applied);
      scheduleSaveServerProfile();
    }

    if (!silent) {
      showToast(toastText || `🎨 已切换皮肤：${preset.icon} ${preset.name}`);
    }
  }

  function initDiyDrawer() {
    if (!DiyStudio) return;
    const container = $('diy-drawer-body');
    diyPanelController = DiyStudio.mountPanel(container, {
      config: state.diyConfig,
      onChange: (nextCfg) => {
        applyDiyConfig(nextCfg, { persist: true, syncPanel: false, silent: true });
      },
      onReset: () => {
        const def = DiyStudio.getDefaultConfig();
        applyDiyConfig(def, { persist: true, syncPanel: true, silent: false, toastText: '✨ 已恢复默认星云装扮' });
      },
      onExportSkin: (snapshot) => {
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
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('📦 已导出专属 DIY 皮肤包 JSON');
      },
      onImportSkin: (nextCfg) => {
        applyDiyConfig(nextCfg, { persist: true, syncPanel: true, silent: false, toastText: '✨ 已成功套用导入的 DIY 皮肤包！' });
      },
    });
  }

  // =========================================================================
  // Visible Graph Rebuilding & Dataset Loading
  // =========================================================================
  function rebuildVisibleGraph({ preservePositions = true, fit = false } = {}) {
    const activeNodes = [];
    const activeNodeIds = new Set();

    for (const n of state.rawNodes) {
      if (state.filters.hiddenGroups.has(n.group || '默认')) continue;
      activeNodes.push({ ...n });
      activeNodeIds.add(n.id);
    }

    const activeEdges = [];
    for (const e of state.rawEdges) {
      if (e.type === 'relation' && !state.filters.relation) continue;
      if (e.type === 'hierarchy' && !state.filters.hierarchy) continue;
      if (e.type === 'mention' && !state.filters.mention) continue;
      if (activeNodeIds.has(e.source) && activeNodeIds.has(e.target)) {
        activeEdges.push({ ...e });
      }
    }

    // Optional tag cluster expansion
    if (state.filters.tags) {
      const tagMap = new Map();
      for (const n of activeNodes) {
        for (const tag of n.tags || []) {
          if (!tag) continue;
          const tagId = `tag::${tag}`;
          if (!tagMap.has(tagId)) {
            tagMap.set(tagId, {
              id: tagId,
              label: `#${tag}`,
              kind: 'tag',
              emoji: '#',
              group: '标签聚类',
              color: '#B388FF',
              tags: [],
              properties: [{ name: '类型', value: '标签聚类节点' }],
              notes: `点击下方关联列表可查看所有带有「${tag}」标签的页面。`,
            });
          }
          activeEdges.push({
            id: `te_${n.id}_${tagId}`,
            source: n.id,
            target: tagId,
            type: 'tag',
            label: tag,
          });
        }
      }
      for (const tagNode of tagMap.values()) {
        activeNodes.push(tagNode);
      }
    }

    graph.setData(activeNodes, activeEdges, { preservePositions, fit });
    $('stats-badge').textContent = `${activeNodes.length} 节点 · ${activeEdges.length} 关系`;
    $('workspace-title').textContent = state.workspaceTitle;
    renderGroupChips();
    if (state.pathBannerOpen) {
      populatePathSelects(true);
    }
  }

  function setLayoutMode(layout, { fitAfter = true } = {}) {
    if (!VALID_LAYOUTS.includes(layout)) layout = 'force';
    state.layout = layout;
    document.querySelectorAll('.bottom-dock .dock-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.layout === layout);
    });
    graph.setLayout(layout);
    if (fitAfter) {
      setTimeout(() => graph.fitToView(true), 240);
    }
  }

  function loadDataset({ title, nodes, edges, mode, fit = true, clearHistory = false }) {
    state.sourceMode = mode;
    state.workspaceTitle = title;
    state.rawNodes = nodes.map((n) => ({ ...n }));
    state.rawEdges = edges.map((e) => ({ ...e }));
    state.filters.hiddenGroups.clear();
    graph.clearHighlightPath();
    if ($('path-chain')) $('path-chain').style.display = 'none';
    graph.selectNode(null);
    if (clearHistory) {
      undoStack.length = 0;
      redoStack.length = 0;
      updateUndoRedoButtons();
    }
    rebuildVisibleGraph({ preservePositions: false, fit });
    if (state.notionCache) {
      $('connect-btn-label').textContent = '同步 Notion';
    }
  }

  function renderGroupChips() {
    const container = $('group-list');
    const counts = new Map();
    const colors = new Map();
    for (const n of state.rawNodes) {
      const g = n.group || '默认';
      counts.set(g, (counts.get(g) || 0) + 1);
      if (!colors.has(g)) colors.set(g, n.color || PALETTE[0]);
    }

    container.innerHTML = '';
    for (const [groupName, count] of counts.entries()) {
      const btn = document.createElement('button');
      btn.className = 'group-chip' + (state.filters.hiddenGroups.has(groupName) ? ' muted' : '');
      btn.innerHTML = `<span class="group-dot" style="background:${colors.get(groupName)}"></span><span>${escapeHtml(groupName)} (${count})</span>`;
      btn.addEventListener('click', () => {
        if (state.filters.hiddenGroups.has(groupName)) {
          state.filters.hiddenGroups.delete(groupName);
        } else {
          state.filters.hiddenGroups.add(groupName);
        }
        rebuildVisibleGraph({ preservePositions: true, fit: false });
      });
      container.appendChild(btn);
    }
  }

  // =========================================================================
  // Double-Click Brand Title to Rename Inline
  // =========================================================================
  $('workspace-title').addEventListener('dblclick', () => {
    if (state.embedMode) return;
    const titleEl = $('workspace-title');
    if (titleEl.querySelector('input')) return;
    const oldTitle = state.workspaceTitle;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'brand-rename-input';
    input.value = oldTitle;
    input.maxLength = 60;

    titleEl.textContent = '';
    titleEl.appendChild(input);
    input.focus();
    input.select();

    let finished = false;
    const finish = (commit) => {
      if (finished) return;
      finished = true;
      const next = commit ? input.value.trim() || oldTitle : oldTitle;
      if (commit && next !== oldTitle) {
        pushHistory('重命名画布');
        state.workspaceTitle = next;
        if (DiyStudio && state.diyConfig) {
          state.diyConfig = { ...state.diyConfig, workspaceTitle: next };
          DiyStudio.saveConfig(state.diyConfig);
          DiyStudio.updatePanelState(state.diyConfig);
          scheduleSaveServerProfile();
        }
        saveCustomBackup();
        showToast(`✏️ 画布已重命名为「${next}」`);
      }
      titleEl.textContent = state.workspaceTitle;
    };

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        finish(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      }
    });
    input.addEventListener('blur', () => finish(true));
  });

  // =========================================================================
  // Template Library Modal
  // =========================================================================
  function renderTemplateGallery() {
    const grid = $('template-grid');
    grid.innerHTML = '';

    // Add "My Notion" card if synced
    if (state.notionCache) {
      const nCard = document.createElement('button');
      nCard.type = 'button';
      nCard.className = 'template-card' + (state.sourceMode === 'notion' ? ' active' : '');
      nCard.innerHTML = `
        <div class="template-card-head">
          <span class="template-card-title"><span>⚡</span><span>${escapeHtml(state.notionCache.title)}</span></span>
          <span class="template-badge">${state.notionCache.nodes.length} 节点 · ${state.notionCache.edges.length} 关系</span>
        </div>
        <div class="template-card-desc">已从你的真实 Notion 空间同步的关系图谱，点击随时切回。</div>
      `;
      nCard.addEventListener('click', () => {
        loadDataset({ ...state.notionCache, mode: 'notion', fit: true, clearHistory: true });
        closeModal('modal-templates');
        showToast(`⚡ 已切回「${state.notionCache.title}」`);
      });
      grid.appendChild(nCard);
    }

    // Add "Local Obsidian / Markdown Vault" switcher card if imported
    if (state.markdownCache) {
      const mCard = document.createElement('button');
      mCard.type = 'button';
      mCard.className = 'template-card' + (state.sourceMode === 'markdown' ? ' active' : '');
      const srcLabel = state.markdownCache.source === 'obsidian' ? 'Obsidian 仓库' : 'Markdown 笔记库';
      mCard.innerHTML = `
        <div class="template-card-head">
          <span class="template-card-title"><span>📂</span><span>本地笔记库 · ${escapeHtml(state.markdownCache.vaultName || state.markdownCache.title)}</span></span>
          <span class="template-badge">${state.markdownCache.nodes.length} 节点 · ${state.markdownCache.edges.length} 关系</span>
        </div>
        <div class="template-card-desc">已导入的本地 ${escapeHtml(srcLabel)}（${state.markdownCache.fileCount || state.markdownCache.nodes.length} 篇笔记），点击随时切回。</div>
      `;
      mCard.addEventListener('click', () => {
        loadDataset({
          title: state.markdownCache.title,
          nodes: state.markdownCache.nodes,
          edges: state.markdownCache.edges,
          mode: 'markdown',
          fit: true,
          clearHistory: true,
        });
        closeModal('modal-templates');
        showToast(`📂 已切回本地笔记库「${state.markdownCache.vaultName || state.markdownCache.title}」`);
      });
      grid.appendChild(mCard);
    }

    for (const tpl of Templates) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'template-card' + (state.sourceMode === tpl.id ? ' active' : '');
      const recSkin = DiyStudio ? DiyStudio.getPreset(tpl.recommendedTheme) : null;
      const layoutTag = LAYOUT_LABELS[tpl.recommendedLayout] || '✦ 星云';
      card.innerHTML = `
        <div class="template-card-head">
          <span class="template-card-title"><span>${escapeHtml(tpl.icon)}</span><span>${escapeHtml(tpl.name)}</span></span>
          <span class="template-badge">${tpl.nodes.length} 节点 · ${layoutTag}</span>
        </div>
        <div class="template-card-desc">${escapeHtml(tpl.description)}</div>
        ${recSkin ? `<div class="diy-help-text">推荐风格：${recSkin.icon} ${escapeHtml(recSkin.name)}</div>` : ''}
      `;
      card.addEventListener('click', () => {
        const cloned = getTemplateById(tpl.id);
        const applySkin = $('chk-template-apply-skin').checked;
        loadDataset({
          title: cloned.title,
          nodes: cloned.nodes,
          edges: cloned.edges,
          mode: cloned.id,
          fit: true,
          clearHistory: true,
        });
        if (cloned.recommendedLayout && VALID_LAYOUTS.includes(cloned.recommendedLayout)) {
          setLayoutMode(cloned.recommendedLayout, { fitAfter: true });
        }
        if (applySkin && DiyStudio && cloned.recommendedTheme) {
          const nextSkinCfg = {
            ...DiyStudio.getPresetConfig(cloned.recommendedTheme),
            watermarkText: state.diyConfig.watermarkText,
            showWatermark: state.diyConfig.showWatermark,
          };
          applyDiyConfig(nextSkinCfg, { persist: true, syncPanel: true, silent: true });
        }
        closeModal('modal-templates');
        showToast(`${cloned.icon} 已切换模板：「${cloned.name}」`);
      });
      grid.appendChild(card);
    }
  }

  $('btn-open-templates').addEventListener('click', () => {
    renderTemplateGallery();
    openModal('modal-templates');
  });

  // =========================================================================
  // Right Node Inspector Card (with Edit Node + Edit/Delete Relation)
  // =========================================================================
  function renderInspector(node) {
    const card = $('inspector-card');
    if (!node) {
      card.classList.remove('open');
      syncRightPanelClass();
      return;
    }

    card.classList.add('open');
    if (window.innerWidth <= 600) {
      $('sidebar-drawer').classList.remove('open');
      $('btn-toggle-sidebar').classList.remove('active');
    }
    syncRightPanelClass();

    const orb = $('insp-orb');
    orb.innerHTML = '';
    orb.style.background = node.color || PALETTE[0];
    if (node.avatar) {
      const img = document.createElement('img');
      img.src = node.avatar;
      img.alt = node.label || '';
      img.onerror = () => {
        orb.innerHTML = '';
        orb.textContent = node.emoji || (node.kind === 'tag' ? '#' : '📄');
      };
      orb.appendChild(img);
    } else {
      orb.textContent = node.emoji || (node.kind === 'tag' ? '#' : '📄');
    }

    $('insp-group').textContent = node.group || '默认分组';
    $('insp-ghost-badge').style.display = node.kind === 'ghost' ? 'inline-flex' : 'none';
    $('insp-title').textContent = node.label || '未命名';

    const filepathEl = $('insp-filepath');
    if (node.filePath) {
      filepathEl.textContent = `📁 ${node.filePath}`;
      filepathEl.title = node.filePath;
      filepathEl.style.display = 'inline-block';
    } else {
      filepathEl.style.display = 'none';
    }

    const openLink = $('insp-open-notion');
    if (node.url) {
      openLink.href = node.url;
      openLink.style.display = 'inline-flex';
    } else {
      openLink.style.display = 'none';
    }

    const openObsidian = $('insp-open-obsidian');
    if (node.obsidianUrl) {
      openObsidian.href = node.obsidianUrl;
      openObsidian.style.display = 'inline-flex';
    } else {
      openObsidian.style.display = 'none';
    }

    $('insp-pin-btn').textContent = node.pinned ? '📌 取消固定' : '📌 固定';

    const notesEl = $('insp-notes');
    if (node.notes) {
      notesEl.textContent = node.notes;
      notesEl.style.display = 'block';
    } else {
      notesEl.style.display = 'none';
    }

    const tagsBlock = $('insp-tags-block');
    const tagsEl = $('insp-tags');
    if (node.tags && node.tags.length > 0) {
      tagsBlock.style.display = 'flex';
      tagsEl.innerHTML = node.tags.map((t) => `<span class="tag-pill"># ${escapeHtml(t)}</span>`).join('');
    } else {
      tagsBlock.style.display = 'none';
    }

    const propsBlock = $('insp-props-block');
    const propsEl = $('insp-props');
    if (node.properties && node.properties.length > 0) {
      propsBlock.style.display = 'flex';
      propsEl.innerHTML = node.properties
        .slice(0, 10)
        .map(
          (p) =>
            `<div class="prop-row"><span class="prop-key">${escapeHtml(p.name)}</span><span class="prop-val">${escapeHtml(p.value)}</span></div>`
        )
        .join('');
    } else {
      propsBlock.style.display = 'none';
    }

    const bodyBlock = $('insp-body-block');
    const bodyEl = $('insp-body-preview');
    if (node.bodyPreview && node.bodyPreview.trim()) {
      bodyBlock.style.display = 'flex';
      bodyEl.textContent = node.bodyPreview.trim();
    } else {
      bodyBlock.style.display = 'none';
      bodyEl.textContent = '';
    }

    // Connected relations with edit/delete mini-actions
    const related = [];
    for (const e of graph.edges) {
      if (e.source === node.id) {
        related.push({ edge: e, other: e.targetNode, dir: '→', label: e.label || edgeTypeLabel(e.type) });
      } else if (e.target === node.id) {
        related.push({ edge: e, other: e.sourceNode, dir: '←', label: e.label || edgeTypeLabel(e.type) });
      }
    }

    $('insp-rel-count').textContent = String(related.length);
    const relList = $('insp-relations');
    relList.innerHTML = '';

    if (related.length === 0) {
      relList.innerHTML =
        '<div style="font-size:12.5px;color:var(--text-muted);padding:4px 0;">暂时还没有和其他节点连线，点击上方「🔗 牵线」或按住 Shift 拖动节点即可连线。</div>';
    } else {
      for (const item of related) {
        const row = document.createElement('div');
        row.className = 'rel-row';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'rel-item';
        const badgeStyle = item.edge.color ? `style="color:${escapeHtml(item.edge.color)};border:1px solid ${escapeHtml(item.edge.color)}44;"` : '';
        btn.innerHTML = `
          <span class="rel-left">
            <span>${escapeHtml(item.other.emoji || '📄')}</span>
            <span class="rel-name">${escapeHtml(item.other.label)}</span>
          </span>
          <span class="rel-badge" ${badgeStyle}>${item.dir} ${escapeHtml(item.label)}</span>
        `;
        btn.addEventListener('click', () => {
          graph.selectNode(item.other.id, { flyTo: true });
        });
        row.appendChild(btn);

        if (!state.embedMode && item.edge.type !== 'tag') {
          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'rel-mini-btn';
          editBtn.title = '编辑这条关系连线';
          editBtn.textContent = '✏️';
          editBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            openEdgeEditModal(item.edge.id);
          });

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'rel-mini-btn danger';
          delBtn.title = '断开此连线';
          delBtn.textContent = '✕';
          delBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            deleteEdgeById(item.edge.id);
          });

          row.appendChild(editBtn);
          row.appendChild(delBtn);
        }

        relList.appendChild(row);
      }
    }

    const isVirtualTag = node.kind === 'tag';
    $('insp-edit-btn').style.display = isVirtualTag ? 'none' : 'inline-flex';
    $('insp-delete-btn').style.display = isVirtualTag ? 'none' : 'inline-flex';
    $('insp-add-edge-btn').style.display = isVirtualTag ? 'none' : 'inline-flex';
  }

  // =========================================================================
  // Full Existing Node DIY Editor Modal
  // =========================================================================
  function buildColorSwatches(containerId, currentVal, onSelect) {
    const wrap = $(containerId);
    wrap.innerHTML = '';
    PALETTE.forEach((col) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch' + (col.toUpperCase() === (currentVal || '').toUpperCase() ? ' selected' : '');
      btn.style.background = col;
      btn.addEventListener('click', () => {
        onSelect(col);
        wrap.querySelectorAll('.swatch').forEach((s) => s.classList.remove('selected'));
        btn.classList.add('selected');
        customPicker.value = col;
      });
      wrap.appendChild(btn);
    });

    const customPicker = document.createElement('input');
    customPicker.type = 'color';
    customPicker.className = 'diy-color-picker';
    customPicker.title = '自定义任意颜色';
    customPicker.value = /^#[0-9a-f]{6}$/i.test(currentVal || '') ? currentVal : PALETTE[0];
    customPicker.addEventListener('input', (e) => {
      onSelect(e.target.value);
      wrap.querySelectorAll('.swatch').forEach((s) => s.classList.remove('selected'));
    });
    wrap.appendChild(customPicker);
  }

  function updateAvatarPreview(previewEl, url) {
    if (url && url.trim()) {
      previewEl.src = url.trim();
      previewEl.style.display = 'block';
      previewEl.onerror = () => {
        previewEl.style.display = 'none';
      };
    } else {
      previewEl.removeAttribute('src');
      previewEl.style.display = 'none';
    }
  }

  function openNodeEditModal(nodeId) {
    const raw = state.rawNodes.find((n) => n.id === nodeId);
    if (!raw) return;
    state.editingNodeId = nodeId;
    const isGhost = raw.kind === 'ghost';
    state.editSelectedColor = isGhost ? PALETTE[0] : (raw.color || PALETTE[0]);

    const ghostWrap = $('edit-ghost-convert-wrap');
    if (ghostWrap) {
      ghostWrap.style.display = isGhost ? 'block' : 'none';
      $('edit-convert-ghost').checked = isGhost;
    }

    $('edit-node-label').value = raw.label || '';
    $('edit-node-emoji').value = isGhost && raw.emoji === '👻' ? '📝' : (raw.emoji || '🌟');
    $('edit-node-shape').value = raw.shape || '';
    const scale = isGhost ? 1 : (typeof raw.sizeScale === 'number' ? raw.sizeScale : 1);
    $('edit-node-size').value = String(scale);
    $('edit-node-size-val').textContent = Number(scale).toFixed(2).replace(/\.00$/, '.0');
    $('edit-node-avatar').value = raw.avatar || '';
    updateAvatarPreview($('edit-node-avatar-preview'), raw.avatar || '');
    $('edit-node-group').value = isGhost && raw.group === '待创建双链' ? '新建笔记' : (raw.group || '');
    $('edit-node-tags').value = (raw.tags || []).join(', ');
    $('edit-node-url').value = raw.url || '';
    $('edit-node-notes').value = isGhost && raw.notes && raw.notes.includes('尚未创建对应的 Markdown 文件') ? '' : (raw.notes || '');

    buildColorSwatches('edit-color-swatches', state.editSelectedColor, (col) => {
      state.editSelectedColor = col;
    });

    openModal('modal-node-edit');
    setTimeout(() => $('edit-node-label').focus(), 40);
  }

  $('edit-node-size').addEventListener('input', (e) => {
    $('edit-node-size-val').textContent = Number(e.target.value).toFixed(2).replace(/\.00$/, '.0');
  });
  $('edit-node-avatar').addEventListener('input', (e) => {
    updateAvatarPreview($('edit-node-avatar-preview'), e.target.value);
  });
  $('btn-edit-upload-avatar').addEventListener('click', () => $('file-edit-avatar').click());
  $('btn-edit-clear-avatar').addEventListener('click', () => {
    $('edit-node-avatar').value = '';
    updateAvatarPreview($('edit-node-avatar-preview'), '');
  });
  $('file-edit-avatar').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !DiyStudio) return;
    try {
      const dataUrl = await DiyStudio.resizeImageFile(file, 256, 0.82);
      $('edit-node-avatar').value = dataUrl;
      updateAvatarPreview($('edit-node-avatar-preview'), dataUrl);
      showToast('🖼️ 头像已压缩加载，点保存即可生效');
    } catch (err) {
      showToast(`上传头像失败：${err.message}`);
    }
  });

  $('insp-edit-btn').addEventListener('click', () => {
    if (graph.selectedNode && graph.selectedNode.kind !== 'tag') {
      openNodeEditModal(graph.selectedNode.id);
    }
  });

  $('btn-save-node-edit').addEventListener('click', () => {
    const raw = state.rawNodes.find((n) => n.id === state.editingNodeId);
    if (!raw) return;
    const label = $('edit-node-label').value.trim();
    if (!label) {
      showToast('节点名称不能为空哦');
      return;
    }

    pushHistory(`编辑节点「${raw.label}」`);

    const convertedGhost = raw.kind === 'ghost' && $('edit-convert-ghost')?.checked;
    if (convertedGhost) {
      raw.kind = 'page';
      if (Array.isArray(raw.properties)) {
        raw.properties = raw.properties.filter((p) => !(p.name === '状态' && p.value === '待创建双链'));
      }
    }

    raw.label = label;
    raw.emoji = $('edit-node-emoji').value.trim() || '🌟';
    raw.shape = $('edit-node-shape').value || undefined;
    raw.sizeScale = Number($('edit-node-size').value) || 1;
    raw.avatar = $('edit-node-avatar').value.trim() || '';
    raw.group = $('edit-node-group').value.trim() || '自定义分组';
    raw.color = state.editSelectedColor || PALETTE[0];
    raw.tags = $('edit-node-tags')
      .value.split(/[,，、]/)
      .map((s) => s.trim())
      .filter(Boolean);
    raw.url = $('edit-node-url').value.trim();
    raw.notes = $('edit-node-notes').value.trim();

    saveCustomBackup();
    rebuildVisibleGraph({ preservePositions: true, fit: false });
    graph.selectNode(raw.id);
    closeModal('modal-node-edit');
    showToast(convertedGhost ? `✨ 已将「${label}」转为正式节点！` : `✨ 已更新节点「${label}」`);
  });

  // =========================================================================
  // Edge Edit Modal & Delete Edge
  // =========================================================================
  function openEdgeEditModal(edgeId) {
    const rawEdge = state.rawEdges.find((e) => e.id === edgeId);
    if (!rawEdge) return;
    state.editingEdgeId = edgeId;

    const src = state.rawNodes.find((n) => n.id === rawEdge.source);
    const tgt = state.rawNodes.find((n) => n.id === rawEdge.target);
    $('edge-edit-endpoints').textContent = `${src ? (src.emoji || '📄') + ' ' + src.label : rawEdge.source}  →  ${tgt ? (tgt.emoji || '📄') + ' ' + tgt.label : rawEdge.target}`;
    $('edit-edge-label').value = rawEdge.label || '';
    $('edit-edge-line-style').value = rawEdge.lineStyle || '';
    $('edit-edge-type').value = rawEdge.type || 'relation';
    $('edit-edge-use-color').checked = Boolean(rawEdge.color);
    $('edit-edge-color').value = /^#[0-9a-f]{6}$/i.test(rawEdge.color || '') ? rawEdge.color : '#F48FB1';

    openModal('modal-edge-edit');
    setTimeout(() => $('edit-edge-label').focus(), 40);
  }

  function deleteEdgeById(edgeId) {
    const target = state.rawEdges.find((e) => e.id === edgeId);
    if (!target) return;
    pushHistory(`删除连线「${target.label || '关系'}」`);
    state.rawEdges = state.rawEdges.filter((e) => e.id !== edgeId);
    saveCustomBackup();
    const selId = graph.selectedNode ? graph.selectedNode.id : null;
    rebuildVisibleGraph({ preservePositions: true, fit: false });
    if (selId && graph.nodeById.has(selId)) {
      graph.selectNode(selId);
    }
    showToast('已断开该条关系连线');
  }

  $('btn-save-edge-edit').addEventListener('click', () => {
    const rawEdge = state.rawEdges.find((e) => e.id === state.editingEdgeId);
    if (!rawEdge) return;
    pushHistory(`编辑连线「${rawEdge.label || '关系'}」`);
    rawEdge.label = $('edit-edge-label').value.trim();
    rawEdge.lineStyle = $('edit-edge-line-style').value || undefined;
    rawEdge.type = $('edit-edge-type').value || 'relation';
    rawEdge.color = $('edit-edge-use-color').checked ? $('edit-edge-color').value : undefined;

    saveCustomBackup();
    const selId = graph.selectedNode ? graph.selectedNode.id : null;
    rebuildVisibleGraph({ preservePositions: true, fit: false });
    if (selId && graph.nodeById.has(selId)) {
      graph.selectNode(selId);
    }
    closeModal('modal-edge-edit');
    showToast('🔗 关系连线已更新');
  });

  $('btn-delete-edge-in-modal').addEventListener('click', () => {
    if (!state.editingEdgeId) return;
    const id = state.editingEdgeId;
    closeModal('modal-edge-edit');
    deleteEdgeById(id);
  });

  // =========================================================================
  // Right-Click Context Menu (Canvas & Nodes)
  // =========================================================================
  const contextMenuEl = $('context-menu');

  function closeContextMenu() {
    contextMenuEl.classList.remove('open');
    contextMenuEl.innerHTML = '';
  }

  function addMenuItem({ icon, label, shortcut = '', danger = false, onClick }) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'context-menu-item' + (danger ? ' danger' : '');
    btn.innerHTML = `
      <span class="context-menu-left">
        <span class="context-menu-icon">${icon}</span>
        <span>${escapeHtml(label)}</span>
      </span>
      ${shortcut ? `<span class="context-menu-shortcut">${escapeHtml(shortcut)}</span>` : ''}
    `;
    btn.addEventListener('click', () => {
      closeContextMenu();
      onClick();
    });
    contextMenuEl.appendChild(btn);
  }

  function addMenuDivider() {
    const div = document.createElement('div');
    div.className = 'context-menu-divider';
    contextMenuEl.appendChild(div);
  }

  function duplicateNode(node) {
    const raw = state.rawNodes.find((n) => n.id === node.id);
    if (!raw) return;
    pushHistory(`复制节点「${raw.label}」`);
    const copy = {
      ...raw,
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: `${raw.label}（副本）`,
      x: (node.x || 0) + 54,
      y: (node.y || 0) + 46,
      pinned: false,
      tags: Array.isArray(raw.tags) ? [...raw.tags] : [],
      properties: Array.isArray(raw.properties) ? raw.properties.map((p) => ({ ...p })) : [],
    };
    state.rawNodes.push(copy);
    saveCustomBackup();
    rebuildVisibleGraph({ preservePositions: true, fit: false });
    graph.selectNode(copy.id, { flyTo: true });
    showToast(`📋 已复制节点「${copy.label}」`);
  }

  function deleteNodeById(nodeId) {
    const raw = state.rawNodes.find((n) => n.id === nodeId);
    if (!raw) return;
    pushHistory(`删除节点「${raw.label}」`);
    state.rawNodes = state.rawNodes.filter((n) => n.id !== nodeId);
    state.rawEdges = state.rawEdges.filter((e) => e.source !== nodeId && e.target !== nodeId);
    saveCustomBackup();
    graph.selectNode(null);
    rebuildVisibleGraph({ preservePositions: true, fit: false });
    showToast(`已移除节点「${raw.label}」（可按 Ctrl+Z 撤销）`);
  }

  function openContextMenu(info) {
    closeQuickLinkPopover();
    contextMenuEl.innerHTML = '';

    if (info.type === 'node' && info.node) {
      const node = info.node;
      const isTag = node.kind === 'tag';
      const header = document.createElement('div');
      header.className = 'context-menu-header';
      header.textContent = `${node.emoji || '📄'} ${node.label}`;
      contextMenuEl.appendChild(header);

      if (!isTag) {
        addMenuItem({
          icon: '✏️',
          label: '编辑节点',
          onClick: () => openNodeEditModal(node.id),
        });
      }
      addMenuItem({
        icon: '◉',
        label: '以此为中心展开星轨',
        onClick: () => {
          graph.selectNode(node.id);
          setLayoutMode('radial', { fitAfter: true });
          showToast(`◉ 已以「${node.label}」为中心展开同心星轨`);
        },
      });
      if (!isTag) {
        addMenuItem({
          icon: '🔗',
          label: '开始牵线',
          shortcut: 'Shift+拖',
          onClick: () => {
            graph.startLinkMode(node.id);
            showToast(`🔗 请点击目标节点完成牵线（按 Esc 取消）`, 3200);
          },
        });
      }
      addMenuItem({
        icon: '📌',
        label: node.pinned ? '取消固定位置' : '固定节点位置',
        shortcut: '双击',
        onClick: () => {
          node.pinned = !node.pinned;
          const raw = state.rawNodes.find((n) => n.id === node.id);
          if (raw) {
            raw.pinned = node.pinned;
            raw.x = node.x;
            raw.y = node.y;
          }
          if (graph.selectedNode && graph.selectedNode.id === node.id) renderInspector(node);
          showToast(node.pinned ? `📌 已固定「${node.label}」` : `已解除「${node.label}」固定`);
        },
      });
      if (!isTag) {
        addMenuItem({
          icon: '📋',
          label: '复制节点',
          onClick: () => duplicateNode(node),
        });
        addMenuDivider();
        addMenuItem({
          icon: '🗑️',
          label: '删除节点',
          danger: true,
          onClick: () => deleteNodeById(node.id),
        });
      }
    } else {
      const header = document.createElement('div');
      header.className = 'context-menu-header';
      header.textContent = '✨ 画布快捷操作';
      contextMenuEl.appendChild(header);

      addMenuItem({
        icon: '＋',
        label: '在此处新建节点',
        onClick: () => {
          state.pendingNewNodeWorldPos = { x: info.worldX, y: info.worldY };
          switchStudioTab('node');
          openModal('modal-studio');
          setTimeout(() => $('studio-node-label').focus(), 40);
        },
      });
      addMenuItem({
        icon: '⊡',
        label: '适应全屏',
        onClick: () => graph.fitToView(true),
      });
      addMenuDivider();
      addMenuItem({
        icon: '📷',
        label: '导出高清 PNG',
        onClick: () => {
          graph.exportPNG(`${state.workspaceTitle || 'notion-graph'}.png`);
          showToast('📷 已保存高清 PNG 图片');
        },
      });
      addMenuItem({
        icon: '📐',
        label: '导出矢量 SVG',
        onClick: () => {
          graph.exportSVG(`${state.workspaceTitle || 'notion-graph'}.svg`);
          showToast('📐 已导出矢量 SVG 图像');
        },
      });
    }

    contextMenuEl.classList.add('open');
    const menuRect = contextMenuEl.getBoundingClientRect();
    const pad = 10;
    const maxLeft = Math.max(pad, window.innerWidth - menuRect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - menuRect.height - pad);
    const x = Math.max(pad, Math.min(info.screenX, maxLeft));
    const y = Math.max(pad, Math.min(info.screenY, maxTop));
    contextMenuEl.style.left = `${x}px`;
    contextMenuEl.style.top = `${y}px`;
  }

  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#context-menu')) {
      closeContextMenu();
    }
    if (!e.target.closest('#quick-link-popover') && state.pendingLinkPair) {
      // Allow clicking cancel or outside to dismiss cleanly
      if (!e.target.closest('#graph-canvas')) {
        closeQuickLinkPopover();
      }
    }
  });

  // =========================================================================
  // Shift+Drag / Link-Mode Quick Link Popover
  // =========================================================================
  const quickLinkEl = $('quick-link-popover');

  function worldToScreenPos(wx, wy) {
    const rect = canvas.getBoundingClientRect();
    const sx = (wx + graph.camera.x) * graph.camera.scale + graph.width / 2 + rect.left;
    const sy = (wy + graph.camera.y) * graph.camera.scale + graph.height / 2 + rect.top;
    return { x: sx, y: sy };
  }

  function openQuickLinkPopover(sourceNode, targetNode) {
    closeContextMenu();
    state.pendingLinkPair = { sourceId: sourceNode.id, targetId: targetNode.id };
    $('quick-link-title').textContent = `🔗 ${sourceNode.label} → ${targetNode.label}`;
    $('quick-link-label').value = '';
    $('quick-link-line-style').value = 'solid';
    $('quick-link-use-color').checked = false;

    const mid = worldToScreenPos((sourceNode.x + targetNode.x) / 2, (sourceNode.y + targetNode.y) / 2);
    quickLinkEl.classList.add('open');
    const popRect = quickLinkEl.getBoundingClientRect();
    const minTop = window.innerWidth <= 600 ? 92 : 66;
    const maxLeft = Math.max(12, window.innerWidth - popRect.width - 12);
    const maxTop = Math.max(12, window.innerHeight - popRect.height - 16);
    const left = Math.max(12, Math.min(mid.x - popRect.width / 2, maxLeft));
    const top = Math.max(Math.min(minTop, maxTop), Math.min(mid.y - popRect.height / 2, maxTop));
    quickLinkEl.style.left = `${left}px`;
    quickLinkEl.style.top = `${top}px`;

    setTimeout(() => $('quick-link-label').focus(), 20);
  }

  function closeQuickLinkPopover() {
    state.pendingLinkPair = null;
    quickLinkEl.classList.remove('open');
  }

  function commitQuickLink() {
    if (!state.pendingLinkPair) return;
    const { sourceId, targetId } = state.pendingLinkPair;
    const label = $('quick-link-label').value.trim() || '关联';
    const lineStyle = $('quick-link-line-style').value || 'solid';
    const color = $('quick-link-use-color').checked ? $('quick-link-color').value : undefined;

    pushHistory(`建立连线「${label}」`);
    state.rawEdges.push({
      id: `edge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      source: sourceId,
      target: targetId,
      type: 'relation',
      label,
      lineStyle,
      color,
    });
    saveCustomBackup();
    closeQuickLinkPopover();
    rebuildVisibleGraph({ preservePositions: true, fit: false });
    graph.reheat(0.45);
    if (graph.selectedNode && (graph.selectedNode.id === sourceId || graph.selectedNode.id === targetId)) {
      renderInspector(graph.selectedNode);
    }
    showToast(`🔗 已建立关系「${label}」`);
  }

  $('btn-quick-link-confirm').addEventListener('click', commitQuickLink);
  $('btn-quick-link-cancel').addEventListener('click', closeQuickLinkPopover);
  $('quick-link-label').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitQuickLink();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeQuickLinkPopover();
    }
  });

  // =========================================================================
  // Shortest Path Finder (关系路径探测器)
  // =========================================================================
  function populatePathSelects(keepSelection = false) {
    const sSel = $('path-source');
    const tSel = $('path-target');
    const prevS = keepSelection ? sSel.value : '';
    const prevT = keepSelection ? tSel.value : '';

    const nodes = graph.nodes.filter((n) => n.kind !== 'tag');
    const options = nodes
      .map((n) => `<option value="${escapeHtml(n.id)}">${escapeHtml((n.emoji || '📄') + ' ' + n.label)}</option>`)
      .join('');
    sSel.innerHTML = options;
    tSel.innerHTML = options;

    if (prevS && nodes.some((n) => n.id === prevS)) {
      sSel.value = prevS;
    } else if (graph.selectedNode && graph.selectedNode.kind !== 'tag') {
      sSel.value = graph.selectedNode.id;
    }

    if (prevT && nodes.some((n) => n.id === prevT)) {
      tSel.value = prevT;
    } else if (nodes.length >= 2) {
      const idx = sSel.selectedIndex === 0 ? Math.min(nodes.length - 1, 3) : 0;
      tSel.selectedIndex = idx === sSel.selectedIndex ? (idx + 1) % nodes.length : idx;
    }
  }

  function runShortestPathFinder() {
    const startId = $('path-source').value;
    const endId = $('path-target').value;
    const chainEl = $('path-chain');

    if (!startId || !endId) {
      showToast('请先选择起点和终点节点');
      return;
    }
    if (startId === endId) {
      graph.setHighlightPath([startId], []);
      chainEl.style.display = 'flex';
      const n = graph.nodeById.get(startId);
      chainEl.innerHTML = `<span class="path-empty">起点和终点是同一个节点：${escapeHtml((n?.emoji || '') + ' ' + (n?.label || ''))}</span>`;
      return;
    }

    const res = graph.findShortestPath(startId, endId);
    chainEl.style.display = 'flex';
    chainEl.innerHTML = '';

    if (!res) {
      graph.clearHighlightPath();
      chainEl.innerHTML = '<span class="path-empty">这两个节点之间暂时没有连通的关系路径哦（可尝试开启更多关系筛选类型）。</span>';
      showToast('未找到连通的关系路径');
      return;
    }

    graph.setHighlightPath(res.nodeIds, res.edgeIds);

    res.nodeIds.forEach((nid, i) => {
      const node = graph.nodeById.get(nid);
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'path-node-pill';
      pill.textContent = `${node?.emoji || '📄'} ${node?.label || nid}`;
      pill.addEventListener('click', () => graph.selectNode(nid, { flyTo: true }));
      chainEl.appendChild(pill);

      if (i < res.edgeIds.length) {
        const edge = graph.edgeById.get(res.edgeIds[i]);
        const arrow = document.createElement('span');
        arrow.className = 'path-edge-arrow';
        const label = edge?.label || edgeTypeLabel(edge?.type);
        arrow.textContent = `→ ${label} →`;
        chainEl.appendChild(arrow);
      }
    });

    const hops = res.edgeIds.length;
    showToast(`🧭 找到最短关系路径：共 ${hops} 步联结！`);
  }

  function setPathBannerOpen(open) {
    state.pathBannerOpen = Boolean(open);
    $('path-banner').classList.toggle('open', state.pathBannerOpen);
    $('btn-toggle-path').classList.toggle('active', state.pathBannerOpen);
    if (state.pathBannerOpen) {
      populatePathSelects(false);
    } else {
      graph.clearHighlightPath();
      $('path-chain').style.display = 'none';
    }
  }

  $('btn-toggle-path').addEventListener('click', () => setPathBannerOpen(!state.pathBannerOpen));
  $('btn-close-path').addEventListener('click', () => setPathBannerOpen(false));
  $('btn-find-path').addEventListener('click', runShortestPathFinder);
  $('btn-swap-path').addEventListener('click', () => {
    const a = $('path-source').value;
    $('path-source').value = $('path-target').value;
    $('path-target').value = a;
    if ($('path-chain').style.display !== 'none') {
      runShortestPathFinder();
    }
  });
  $('btn-clear-path').addEventListener('click', () => {
    graph.clearHighlightPath();
    $('path-chain').style.display = 'none';
    showToast('已清除路径高亮');
  });

  // =========================================================================
  // Toggleable Mini-Map (driven by smooth RAF when visible)
  // =========================================================================
  const minimapCanvas = $('minimap-canvas');
  let minimapRafId = null;
  let minimapDragging = false;

  function tickMinimap() {
    if (!state.minimapOpen) {
      minimapRafId = null;
      return;
    }
    graph.renderMinimap(minimapCanvas);
    minimapRafId = requestAnimationFrame(tickMinimap);
  }

  function setMinimapOpen(open) {
    state.minimapOpen = Boolean(open);
    $('minimap-widget').classList.toggle('open', state.minimapOpen);
    $('btn-toggle-minimap').classList.toggle('active', state.minimapOpen);
    if (state.minimapOpen && !minimapRafId) {
      tickMinimap();
    } else if (!state.minimapOpen && minimapRafId) {
      cancelAnimationFrame(minimapRafId);
      minimapRafId = null;
    }
  }

  function panFromMinimapEvent(e) {
    const rect = minimapCanvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * minimapCanvas.width;
    const my = ((e.clientY - rect.top) / rect.height) * minimapCanvas.height;
    const world = graph.minimapToWorld(minimapCanvas, mx, my);
    graph.panToWorld(world.x, world.y, false);
  }

  minimapCanvas.addEventListener('pointerdown', (e) => {
    minimapDragging = true;
    minimapCanvas.setPointerCapture(e.pointerId);
    panFromMinimapEvent(e);
  });
  minimapCanvas.addEventListener('pointermove', (e) => {
    if (minimapDragging) panFromMinimapEvent(e);
  });
  minimapCanvas.addEventListener('pointerup', () => {
    minimapDragging = false;
  });
  minimapCanvas.addEventListener('pointercancel', () => {
    minimapDragging = false;
  });

  $('btn-toggle-minimap').addEventListener('click', () => setMinimapOpen(!state.minimapOpen));
  $('btn-close-minimap').addEventListener('click', () => setMinimapOpen(false));

  // =========================================================================
  // Search & Global Keyboard Shortcuts
  // =========================================================================
  const searchInput = $('search-input');
  const searchResults = $('search-results');
  const searchClear = $('search-clear');

  function updateSearch() {
    const q = searchInput.value.trim().toLowerCase();
    searchClear.style.display = q ? 'block' : 'none';
    if (!q) {
      searchResults.style.display = 'none';
      return;
    }

    const matches = graph.nodes
      .filter((n) => {
        const hay = `${n.label} ${n.group || ''} ${(n.tags || []).join(' ')} ${n.notes || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 10);

    if (matches.length === 0) {
      searchResults.innerHTML = '<div style="padding:10px 12px;font-size:12.5px;color:var(--text-muted);">没有找到匹配的节点</div>';
    } else {
      searchResults.innerHTML = '';
      for (const n of matches) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-item';
        btn.innerHTML = `
          <span>${escapeHtml(n.emoji || '📄')}</span>
          <span class="search-item-title">${escapeHtml(n.label)}</span>
          <span class="search-item-group">${escapeHtml(n.group || '')}</span>
        `;
        btn.addEventListener('click', () => {
          graph.selectNode(n.id, { flyTo: true });
          searchResults.style.display = 'none';
          searchInput.blur();
        });
        searchResults.appendChild(btn);
      }
    }
    searchResults.style.display = 'block';
  }

  searchInput.addEventListener('input', updateSearch);
  searchInput.addEventListener('focus', updateSearch);
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    updateSearch();
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) {
      searchResults.style.display = 'none';
    }
  });

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;

    if (e.key === '/' && !isTyping) {
      e.preventDefault();
      searchInput.focus();
      return;
    }

    if (e.key === 'Escape') {
      closeAllModals();
      closeContextMenu();
      closeQuickLinkPopover();
      searchResults.style.display = 'none';
      return;
    }

    if (!isTyping && !state.embedMode && (e.ctrlKey || e.metaKey)) {
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        performUndo();
      } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
        e.preventDefault();
        performRedo();
      }
    }
  });

  // =========================================================================
  // Modal Helpers
  // =========================================================================
  function openModal(id) {
    closeContextMenu();
    closeQuickLinkPopover();
    $(id).style.display = 'flex';
  }
  function closeModal(id) {
    $(id).style.display = 'none';
  }
  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach((m) => (m.style.display = 'none'));
  }

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.style.display = 'none';
    });
  });

  // =========================================================================
  // Notion API Sync + Multi-DB + DIY Property Mapping
  // =========================================================================
  function parseEdgeColorMapString(str) {
    const map = {};
    if (!str || !str.trim()) return map;
    for (const part of str.split(/[,，;\n]+/)) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k && v) map[k] = v;
    }
    return map;
  }

  function formatEdgeColorMap(map) {
    if (!map || typeof map !== 'object') return '';
    return Object.entries(map)
      .filter(([k, v]) => k && v)
      .map(([k, v]) => `${k}=${v}`)
      .join(', ');
  }

  function readMappingFromForm() {
    const relWhitelist = $('map-rel-whitelist')
      .value.split(/[,，、\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      groupByProperty: $('map-group-prop').value.trim(),
      avatarProperty: $('map-avatar-prop').value.trim(),
      includePageCoverAsAvatar: $('map-cover-avatar').checked,
      sizeProperty: $('map-size-prop').value.trim(),
      notesProperty: $('map-notes-prop').value.trim(),
      relationWhitelist: relWhitelist,
      edgeColorMap: parseEdgeColorMapString($('map-edge-colors').value),
    };
  }

  function writeMappingToForm(mapping) {
    if (!mapping || typeof mapping !== 'object') return;
    state.notionMapping = {
      groupByProperty: mapping.groupByProperty || '',
      avatarProperty: mapping.avatarProperty || '',
      includePageCoverAsAvatar: Boolean(mapping.includePageCoverAsAvatar),
      sizeProperty: mapping.sizeProperty || '',
      notesProperty: mapping.notesProperty || '',
      relationWhitelist: Array.isArray(mapping.relationWhitelist) ? mapping.relationWhitelist : [],
      edgeColorMap: mapping.edgeColorMap && typeof mapping.edgeColorMap === 'object' ? mapping.edgeColorMap : {},
    };
    $('map-group-prop').value = state.notionMapping.groupByProperty;
    $('map-avatar-prop').value = state.notionMapping.avatarProperty;
    $('map-cover-avatar').checked = state.notionMapping.includePageCoverAsAvatar;
    $('map-size-prop').value = state.notionMapping.sizeProperty;
    $('map-notes-prop').value = state.notionMapping.notesProperty;
    $('map-rel-whitelist').value = state.notionMapping.relationWhitelist.join(', ');
    $('map-edge-colors').value = formatEdgeColorMap(state.notionMapping.edgeColorMap);
  }

  function populateAvailablePropertyDatalists(avail) {
    if (!avail || typeof avail !== 'object') return;
    state.availableProperties = avail;
    const fill = (id, list) => {
      const dl = $(id);
      if (!dl) return;
      dl.innerHTML = (list || []).map((name) => `<option value="${escapeHtml(name)}"></option>`).join('');
    };
    fill('dl-prop-groupable', avail.groupable);
    fill('dl-prop-imageable', avail.imageable);
    fill('dl-prop-numeric', avail.numeric);
    fill('dl-prop-text', avail.text);
    fill('dl-prop-relations', avail.relations);

    const total =
      (avail.groupable?.length || 0) +
      (avail.imageable?.length || 0) +
      (avail.numeric?.length || 0) +
      (avail.text?.length || 0) +
      (avail.relations?.length || 0);
    if (total > 0) {
      $('mapping-props-hint').textContent = `✨ 已自动识别你的 Notion 字段：${avail.groupable?.length || 0} 个分组字段、${avail.imageable?.length || 0} 个图片字段、${avail.numeric?.length || 0} 个数值字段、${avail.relations?.length || 0} 个关联字段，点击输入框即可下拉选择！`;
    }
  }

  async function checkServerCapabilities() {
    if (window.location.protocol === 'file:') {
      state.serverCapabilities.online = false;
      state.serverCapabilities.supportsLocalMarkdown = false;
      $('offline-notice').style.display = 'block';
      updateMarkdownCapabilitiesUI();
      return;
    }
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        const data = await res.json();
        state.serverCapabilities.online = Boolean(data.ok);
        state.serverCapabilities.hasEnvToken = Boolean(data.hasEnvToken);
        state.serverCapabilities.hasEnvDatabaseId = Boolean(data.hasEnvDatabaseId);
        state.serverCapabilities.supportsDiyProfile = Boolean(data.supportsDiyProfile);
        state.serverCapabilities.supportsLocalMarkdown = Boolean(data.supportsLocalMarkdown);
        if (data.hasEnvToken) {
          $('env-token-banner').style.display = 'block';
        }
      }
    } catch {
      state.serverCapabilities.online = false;
      state.serverCapabilities.supportsLocalMarkdown = false;
      $('offline-notice').style.display = 'block';
    }
    updateMarkdownCapabilitiesUI();
  }

  async function hydrateServerDiyProfile(hasUrlThemeOverride) {
    if (!state.serverCapabilities.online || !state.serverCapabilities.supportsDiyProfile || state.embedMode) {
      return;
    }
    try {
      const res = await fetch('/api/diy-profile');
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok || !data.exists || !data.profile) return;
      if (data.profile.notionMapping) {
        writeMappingToForm(data.profile.notionMapping);
      }
      if (!hasUrlThemeOverride && data.profile.theme && DiyStudio) {
        applyDiyConfig(data.profile.theme, { persist: false, syncPanel: true, silent: true });
      }
    } catch {
      // Ignore quietly
    }
  }

  async function syncFromNotion({ token = '', databaseId = '', includeMentions = false, mapping = null, silent = false } = {}) {
    const errEl = $('connect-error');
    const btn = $('btn-sync-notion');
    const btnText = $('sync-btn-text');

    errEl.style.display = 'none';
    btn.disabled = true;
    btnText.textContent = includeMentions ? '✦ 正在同步多库页面与正文提及…' : '✦ 正在连接 Notion 星图…';

    try {
      const activeMapping = mapping || readMappingFromForm();
      state.notionMapping = activeMapping;
      try {
        localStorage.setItem(STORAGE_KEY_MAPPING, JSON.stringify(activeMapping));
      } catch {
        // Ignore
      }
      scheduleSaveServerProfile();

      const res = await fetch('/api/notion-graph', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: token || undefined,
          databaseId: databaseId || undefined,
          includeMentions,
          mapping: activeMapping,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '同步 Notion 失败，请检查配置。');
      }

      if (data.meta?.availableProperties) {
        populateAvailablePropertyDatalists(data.meta.availableProperties);
      }

      if (data.meta?.emptyHint) {
        errEl.textContent = data.meta.emptyHint;
        errEl.style.display = 'block';
        if (!silent) showToast('已连上 Notion，但还没有授权任何页面');
        return false;
      }

      const title =
        data.meta?.groups?.length === 1
          ? `${data.meta.groups[0].name} · 关系网`
          : '我的 Notion 关系网';

      state.notionCache = {
        title,
        nodes: data.nodes,
        edges: data.edges,
      };

      if ($('chk-auto-tags').checked) {
        state.filters.tags = true;
        $('filter-tags').checked = true;
      }

      loadDataset({
        title,
        nodes: data.nodes,
        edges: data.edges,
        mode: 'notion',
        fit: true,
        clearHistory: true,
      });

      closeModal('modal-connect');
      if (!silent) {
        const warnNote = data.meta?.warnings?.length ? `（${data.meta.warnings.length} 条提示）` : '';
        showToast(`✨ 同步成功！已点亮 ${data.nodes.length} 个 Notion 节点与 ${data.edges.length} 条关系${warnNote}`);
      }
      return true;
    } catch (err) {
      errEl.textContent = err.message || '连接 Notion 失败。';
      errEl.style.display = 'block';
      if (!silent) showToast(err.message || '同步失败');
      return false;
    } finally {
      btn.disabled = false;
      btnText.textContent = '✦ 开始同步并点亮关系网';
    }
  }

  $('btn-open-connect').addEventListener('click', () => {
    $('connect-error').style.display = 'none';
    openModal('modal-connect');
  });

  $('btn-toggle-token-vis').addEventListener('click', () => {
    const input = $('input-notion-token');
    input.type = input.type === 'password' ? 'text' : 'password';
  });

  $('btn-sync-notion').addEventListener('click', async () => {
    if (!state.serverCapabilities.online) {
      $('connect-error').textContent =
        '当前是纯静态离线打开模式。请先双击文件夹里的「启动Notion关系网.bat」启动本地服务，或部署到 Vercel 后再同步真实 Notion！';
      $('connect-error').style.display = 'block';
      return;
    }
    const token = $('input-notion-token').value.trim();
    const databaseId = $('input-database-id').value.trim();
    const includeMentions = $('chk-include-mentions').checked;

    if (!token && !state.serverCapabilities.hasEnvToken) {
      $('connect-error').textContent = '请先粘贴你的 Notion Integration Token（ntn_ 或 secret_ 开头）。';
      $('connect-error').style.display = 'block';
      return;
    }

    if ($('chk-remember-token').checked && token) {
      localStorage.setItem(STORAGE_KEY_TOKEN, token);
      localStorage.setItem(STORAGE_KEY_DB, databaseId);
    } else if (!$('chk-remember-token').checked) {
      localStorage.removeItem(STORAGE_KEY_TOKEN);
      localStorage.removeItem(STORAGE_KEY_DB);
    }

    await syncFromNotion({ token, databaseId, includeMentions });
  });

  // =========================================================================
  // Obsidian & Markdown Studio (Import, Local Sync, Drag-Drop & Migration)
  // =========================================================================
  function getMarkdownParseOptions() {
    return {
      includeGhostNodes: $('chk-md-ghost-nodes') ? $('chk-md-ghost-nodes').checked : true,
      includeFolderNodes: $('chk-md-folder-nodes') ? $('chk-md-folder-nodes').checked : false,
      parseFrontmatterRelations: $('chk-md-fm-relations') ? $('chk-md-fm-relations').checked : true,
    };
  }

  function updateMarkdownCapabilitiesUI() {
    const canLocal = Boolean(state.serverCapabilities.supportsLocalMarkdown);
    const offlineHint = $('md-local-offline-hint');
    const dirInput = $('input-md-dir-path');
    const syncBtn = $('btn-md-sync-local');
    const localExportSec = $('md-local-export-section');

    if (offlineHint) offlineHint.style.display = canLocal ? 'none' : 'block';
    if (dirInput) dirInput.disabled = !canLocal;
    if (syncBtn) syncBtn.disabled = !canLocal;
    if (localExportSec) localExportSec.style.display = canLocal ? 'flex' : 'none';

    updateMarkdownExportContext();
  }

  function updateMarkdownExportContext() {
    const summaryEl = $('md-export-summary');
    const realNodes = state.rawNodes.filter((n) => n.kind !== 'tag');
    if (summaryEl) {
      const sourceBadge =
        state.sourceMode === 'notion'
          ? '⚡ Notion 空间'
          : state.sourceMode === 'markdown'
            ? '📂 本地笔记库'
            : '✨ 星图画布';
      summaryEl.textContent = `当前画布：${sourceBadge}「${state.workspaceTitle}」（${realNodes.length} 个节点 · ${state.rawEdges.length} 条关系）`;
    }

    const notionBodyWrap = $('md-notion-body-wrap');
    if (notionBodyWrap) {
      const showNotionBody = state.sourceMode === 'notion' && state.serverCapabilities.online;
      notionBodyWrap.style.display = showNotionBody ? 'block' : 'none';
    }

    const badge = $('md-local-format-badge');
    if (badge) {
      badge.textContent = state.exportFormat === 'markdown' ? '当前格式：标准 Markdown' : '当前格式：Obsidian';
    }

    const reparseBar = $('md-reparse-bar');
    if (reparseBar) {
      const hasLoadedMd = Boolean(state.markdownBundleCache || state.markdownCache?.dirPath);
      reparseBar.style.display = hasLoadedMd ? 'flex' : 'none';
    }
  }

  function switchMarkdownTab(tabName) {
    document.querySelectorAll('.md-tabs .tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mdTab === tabName);
    });
    document.querySelectorAll('.md-pane').forEach((p) => {
      p.classList.toggle('active', p.id === `md-pane-${tabName}`);
    });
    if (tabName === 'export') {
      updateMarkdownExportContext();
      $('md-export-error').style.display = 'none';
      $('md-export-success').style.display = 'none';
    }
  }

  function selectExportFormat(format) {
    state.exportFormat = format === 'markdown' ? 'markdown' : 'obsidian';
    document.querySelectorAll('.md-format-card').forEach((card) => {
      const isSelected = card.dataset.exportFormat === state.exportFormat;
      card.classList.toggle('active', isSelected);
      card.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    });
    updateMarkdownExportContext();
  }

  function applyParsedMarkdownGraph(data, { dirPath = '', fromLabel = '' } = {}) {
    if (!data || !Array.isArray(data.nodes) || data.nodes.length === 0) {
      const msg = data?.meta?.emptyHint || '未在所选内容中找到任何 Markdown（.md / .markdown）笔记文件。';
      $('md-import-error').textContent = msg;
      $('md-import-error').style.display = 'block';
      showToast(msg);
      return false;
    }

    $('md-import-error').style.display = 'none';
    const vaultName = data.meta?.vaultName || fromLabel || '本地笔记库';
    const source = data.meta?.source === 'obsidian' ? 'obsidian' : 'markdown';
    const title = vaultName;

    state.markdownCache = {
      title,
      vaultName,
      source,
      dirPath: dirPath || '',
      fileCount: data.meta?.fileCount || data.nodes.length,
      ghostCount: data.meta?.ghostCount || 0,
      nodes: data.nodes,
      edges: data.edges || [],
    };

    loadDataset({
      title,
      nodes: data.nodes,
      edges: data.edges || [],
      mode: 'markdown',
      fit: true,
      clearHistory: true,
    });

    updateMarkdownExportContext();
    closeModal('modal-markdown');

    const icon = source === 'obsidian' ? '🟣' : '📝';
    const kindLabel = source === 'obsidian' ? 'Obsidian 仓库' : 'Markdown 笔记库';
    const ghostNote = data.meta?.ghostCount ? `（含 ${data.meta.ghostCount} 个待创建双链）` : '';
    showToast(`${icon} 已导入 ${kindLabel}「${vaultName}」：${data.nodes.length} 节点 · ${(data.edges || []).length} 条关系${ghostNote}`, 3400);
    return true;
  }

  async function importMarkdownFromBrowserFiles(fileList) {
    if (!MdIO) {
      showToast('Markdown 解析引擎未加载，请刷新页面重试');
      return;
    }
    $('md-import-error').style.display = 'none';
    try {
      const bundle = await MdIO.readBrowserFileList(fileList);
      if (!bundle.fileEntries || bundle.fileEntries.length === 0) {
        const msg = '未在所选文件中发现 .md / .markdown 笔记文件。';
        $('md-import-error').textContent = msg;
        $('md-import-error').style.display = 'block';
        showToast(msg);
        return;
      }
      state.markdownBundleCache = bundle;
      const parsed = MdIO.parseMarkdownFiles(bundle, getMarkdownParseOptions());
      applyParsedMarkdownGraph(parsed, { fromLabel: bundle.vaultName });
    } catch (err) {
      const msg = err.message || '解析本地 Markdown 文件失败';
      $('md-import-error').textContent = msg;
      $('md-import-error').style.display = 'block';
      showToast(msg);
    }
  }

  async function importMarkdownFromDataTransfer(dataTransfer) {
    if (!MdIO) {
      showToast('Markdown 解析引擎未加载，请刷新页面重试');
      return;
    }
    $('md-import-error').style.display = 'none';
    try {
      const bundle = await MdIO.readDataTransfer(dataTransfer);
      if (!bundle.fileEntries || bundle.fileEntries.length === 0) {
        showToast('未检测到 .md / .markdown 笔记文件（如需导入 JSON 备份请用左侧控制台）');
        return;
      }
      state.markdownBundleCache = bundle;
      const parsed = MdIO.parseMarkdownFiles(bundle, getMarkdownParseOptions());
      applyParsedMarkdownGraph(parsed, { fromLabel: bundle.vaultName });
    } catch (err) {
      showToast(`拖入解析失败：${err.message || '未知错误'}`);
    }
  }

  async function syncLocalMarkdownDirectory(dirPath) {
    const cleanPath = String(dirPath || '').trim();
    const errEl = $('md-import-error');
    const btn = $('btn-md-sync-local');
    const btnText = $('md-sync-btn-text');

    errEl.style.display = 'none';
    if (!state.serverCapabilities.supportsLocalMarkdown) {
      errEl.textContent = '当前环境未启用本地文件夹直连，请使用上方的「方式一」拖拽或选择文件夹！';
      errEl.style.display = 'block';
      return;
    }
    if (!cleanPath) {
      errEl.textContent = '请先输入本地 Obsidian 仓库或 Markdown 文件夹的路径。';
      errEl.style.display = 'block';
      return;
    }

    try {
      localStorage.setItem(STORAGE_KEY_MD_DIR, cleanPath);
    } catch {
      // Ignore storage errors
    }

    btn.disabled = true;
    btnText.textContent = '🔄 正在扫描笔记库…';
    try {
      const opts = getMarkdownParseOptions();
      const res = await fetch('/api/markdown-graph', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dirPath: cleanPath,
          includeGhostNodes: opts.includeGhostNodes,
          includeFolderNodes: opts.includeFolderNodes,
          parseFrontmatterRelations: opts.parseFrontmatterRelations,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '读取本地文件夹失败，请检查路径是否存在。');
      }
      state.markdownBundleCache = null;
      applyParsedMarkdownGraph(data, { dirPath: cleanPath });
    } catch (err) {
      errEl.textContent = err.message || '读取本地文件夹失败。';
      errEl.style.display = 'block';
      showToast(err.message || '读取本地文件夹失败');
    } finally {
      btn.disabled = !state.serverCapabilities.supportsLocalMarkdown;
      btnText.textContent = '🔄 读取本地文件夹';
    }
  }

  function buildExportGraphPayload() {
    syncLivePositionsToRaw();
    return {
      title: state.workspaceTitle || '我的关系网',
      meta: {
        source: state.sourceMode === 'notion' ? 'notion' : state.sourceMode === 'markdown' ? 'obsidian' : 'custom',
      },
      nodes: state.rawNodes,
      edges: state.rawEdges,
    };
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);
  }

  async function handleExportZip(format) {
    selectExportFormat(format);
    const errEl = $('md-export-error');
    const successEl = $('md-export-success');
    errEl.style.display = 'none';
    if (successEl) successEl.style.display = 'none';

    const realNodes = state.rawNodes.filter((n) => n.kind !== 'tag' && n.kind !== 'ghost');
    if (realNodes.length === 0) {
      showToast('当前画布还没有可导出的正式节点哦');
      return;
    }

    const wantNotionBody =
      Boolean($('chk-export-notion-body')?.checked) &&
      state.sourceMode === 'notion' &&
      state.serverCapabilities.online;

    const graphPayload = buildExportGraphPayload();
    const labelName = format === 'markdown' ? '标准 Markdown' : 'Obsidian 仓库';

    if (wantNotionBody) {
      const obBtn = $('btn-export-obsidian-zip');
      const mdBtn = $('btn-export-markdown-zip');
      const prevOb = obBtn.textContent;
      const prevMd = mdBtn.textContent;
      obBtn.disabled = true;
      mdBtn.disabled = true;
      if (format === 'obsidian') obBtn.textContent = '⏳ 正在抓取 Notion 正文并打包…';
      else mdBtn.textContent = '⏳ 正在抓取 Notion 正文并打包…';

      try {
        const res = await fetch('/api/export-markdown', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            graph: graphPayload,
            format,
            workspaceTitle: state.workspaceTitle,
            includeNotionBody: true,
            notionToken: $('input-notion-token').value.trim() || undefined,
          }),
        });
        if (!res.ok) {
          let errMsg = '导出迁移压缩包失败';
          try {
            const errJson = await res.json();
            errMsg = errJson.error || errMsg;
          } catch {
            // Keep default message
          }
          throw new Error(errMsg);
        }
        const blob = await res.blob();
        const fileCount = res.headers.get('X-Export-File-Count') || String(realNodes.length + 1);
        const enrichedCount = Number(res.headers.get('X-Markdown-Enriched-Count') || 0);
        const safeBase = MdIO ? MdIO.sanitizeFilename(state.workspaceTitle, 'notion-graph') : 'notion-graph';
        const suffix = format === 'markdown' ? 'markdown' : 'obsidian-vault';
        triggerBlobDownload(blob, `${safeBase}-${suffix}.zip`);
        const bodyNote = enrichedCount > 0 ? `（含 ${enrichedCount} 篇 Notion 正文）` : '';
        showToast(`📦 已导出 ${labelName} 压缩包：共 ${fileCount} 个文件${bodyNote}！`, 3400);
      } catch (err) {
        errEl.textContent = err.message || '导出失败，请稍后重试。';
        errEl.style.display = 'block';
        showToast(err.message || '导出失败');
      } finally {
        obBtn.disabled = false;
        mdBtn.disabled = false;
        obBtn.textContent = prevOb;
        mdBtn.textContent = prevMd;
      }
      return;
    }

    // Fast zero-server browser-side PKZIP download
    if (!MdIO) {
      errEl.textContent = 'Markdown 导出引擎未加载，请刷新页面后重试。';
      errEl.style.display = 'block';
      return;
    }
    try {
      const result = MdIO.downloadGraphAsZip(graphPayload, {
        format,
        workspaceTitle: state.workspaceTitle,
      });
      showToast(`📦 已下载 ${labelName} 压缩包「${result.filename}」（共 ${result.fileCount} 个文件）！`, 3200);
    } catch (err) {
      errEl.textContent = err.message || '打包下载失败。';
      errEl.style.display = 'block';
      showToast(`打包失败：${err.message || '未知错误'}`);
    }
  }

  async function handleExportToLocalDir() {
    const targetDir = $('input-md-export-dir').value.trim();
    const errEl = $('md-export-error');
    const successEl = $('md-export-success');
    const btn = $('btn-export-local-dir');
    const btnText = $('md-export-dir-btn-text');

    errEl.style.display = 'none';
    successEl.style.display = 'none';

    if (!state.serverCapabilities.supportsLocalMarkdown) {
      errEl.textContent = '当前不是本地服务模式，请使用上方的「.zip 下载」按钮。';
      errEl.style.display = 'block';
      return;
    }
    if (!targetDir) {
      errEl.textContent = '请先填写目标本地文件夹路径，例如 D:\\Notes\\MyMigratedVault';
      errEl.style.display = 'block';
      return;
    }

    const realNodes = state.rawNodes.filter((n) => n.kind !== 'tag' && n.kind !== 'ghost');
    if (realNodes.length === 0) {
      showToast('当前画布还没有可导出的正式节点哦');
      return;
    }

    try {
      localStorage.setItem(STORAGE_KEY_MD_EXPORT_DIR, targetDir);
    } catch {
      // Ignore
    }

    const includeNotionBody =
      Boolean($('chk-export-notion-body')?.checked) &&
      state.sourceMode === 'notion';

    btn.disabled = true;
    btnText.textContent = includeNotionBody ? '⏳ 正在抓取正文并写入…' : '⏳ 正在写入本地文件夹…';

    try {
      const res = await fetch('/api/export-markdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          graph: buildExportGraphPayload(),
          format: state.exportFormat,
          targetDir,
          workspaceTitle: state.workspaceTitle,
          includeNotionBody,
          notionToken: $('input-notion-token').value.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '写入本地文件夹失败。');
      }
      const enrichedNote = data.markdownEnrichedCount ? `（含 ${data.markdownEnrichedCount} 篇 Notion 正文）` : '';
      const msg = `✅ 已成功写入 ${data.fileCount} 个 Markdown 文件到：${data.targetDir}${enrichedNote}`;
      successEl.textContent = msg;
      successEl.style.display = 'block';
      showToast(`📁 已成功导出 ${data.fileCount} 篇笔记到本地文件夹！`, 3400);
    } catch (err) {
      errEl.textContent = err.message || '写入本地文件夹失败。';
      errEl.style.display = 'block';
      showToast(err.message || '写入本地文件夹失败');
    } finally {
      btn.disabled = false;
      btnText.textContent = '📁 直接写入本地文件夹';
    }
  }

  // Wire Obsidian & Markdown Studio Modal controls
  $('btn-open-markdown').addEventListener('click', () => {
    $('md-import-error').style.display = 'none';
    $('md-export-error').style.display = 'none';
    $('md-export-success').style.display = 'none';
    updateMarkdownCapabilitiesUI();
    openModal('modal-markdown');
  });

  document.querySelectorAll('.md-tabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchMarkdownTab(btn.dataset.mdTab));
  });

  $('btn-md-pick-folder').addEventListener('click', (e) => {
    e.stopPropagation();
    $('input-md-folder').click();
  });
  $('btn-md-pick-files').addEventListener('click', (e) => {
    e.stopPropagation();
    $('input-md-files').click();
  });
  $('md-dropzone').addEventListener('click', () => $('input-md-folder').click());
  $('md-dropzone').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      $('input-md-folder').click();
    }
  });

  $('input-md-folder').addEventListener('change', (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      importMarkdownFromBrowserFiles(files);
    }
    e.target.value = '';
  });
  $('input-md-files').addEventListener('change', (e) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      importMarkdownFromBrowserFiles(files);
    }
    e.target.value = '';
  });

  const mdDropzone = $('md-dropzone');
  mdDropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.stopPropagation();
    mdDropzone.classList.add('dragover');
  });
  mdDropzone.addEventListener('dragleave', (e) => {
    e.preventDefault();
    e.stopPropagation();
    mdDropzone.classList.remove('dragover');
  });
  mdDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    mdDropzone.classList.remove('dragover');
    $('canvas-drop-overlay').classList.remove('active');
    canvasDragDepth = 0;
    if (e.dataTransfer) {
      importMarkdownFromDataTransfer(e.dataTransfer);
    }
  });

  $('btn-md-sync-local').addEventListener('click', () => {
    syncLocalMarkdownDirectory($('input-md-dir-path').value);
  });
  $('input-md-dir-path').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      syncLocalMarkdownDirectory($('input-md-dir-path').value);
    }
  });

  $('btn-md-reparse').addEventListener('click', () => {
    if (state.markdownBundleCache && MdIO) {
      const parsed = MdIO.parseMarkdownFiles(state.markdownBundleCache, getMarkdownParseOptions());
      applyParsedMarkdownGraph(parsed, { fromLabel: state.markdownBundleCache.vaultName });
    } else if (state.markdownCache?.dirPath) {
      syncLocalMarkdownDirectory(state.markdownCache.dirPath);
    }
  });

  document.querySelectorAll('.md-format-card').forEach((card) => {
    card.addEventListener('click', () => selectExportFormat(card.dataset.exportFormat));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectExportFormat(card.dataset.exportFormat);
      }
    });
  });

  $('btn-export-obsidian-zip').addEventListener('click', () => handleExportZip('obsidian'));
  $('btn-export-markdown-zip').addEventListener('click', () => handleExportZip('markdown'));
  $('btn-export-local-dir').addEventListener('click', handleExportToLocalDir);

  // Full-Canvas Drag-and-Drop .md / Obsidian Vault Support
  const canvasDropOverlay = $('canvas-drop-overlay');
  let canvasDragDepth = 0;

  function hasDraggedFiles(e) {
    return Boolean(e.dataTransfer && e.dataTransfer.types && Array.from(e.dataTransfer.types).includes('Files'));
  }

  window.addEventListener('dragenter', (e) => {
    if (state.embedMode || !hasDraggedFiles(e)) return;
    if (e.target && e.target.closest && e.target.closest('#md-dropzone')) return;
    e.preventDefault();
    canvasDragDepth++;
    canvasDropOverlay.classList.add('active');
  });

  window.addEventListener('dragover', (e) => {
    if (state.embedMode || !hasDraggedFiles(e)) return;
    if (e.target && e.target.closest && e.target.closest('#md-dropzone')) return;
    e.preventDefault();
  });

  window.addEventListener('dragleave', (e) => {
    if (state.embedMode || !hasDraggedFiles(e)) return;
    canvasDragDepth = Math.max(0, canvasDragDepth - 1);
    if (canvasDragDepth === 0) {
      canvasDropOverlay.classList.remove('active');
    }
  });

  window.addEventListener('drop', (e) => {
    if (state.embedMode || !hasDraggedFiles(e)) return;
    if (e.target && e.target.closest && e.target.closest('#md-dropzone')) return;
    e.preventDefault();
    canvasDragDepth = 0;
    canvasDropOverlay.classList.remove('active');
    if (e.dataTransfer) {
      importMarkdownFromDataTransfer(e.dataTransfer);
    }
  });

  // =========================================================================
  // Studio Modal (Add Node / Add Edge / Blank Canvas)
  // =========================================================================
  function initStudioSwatches() {
    buildColorSwatches('studio-color-swatches', state.selectedColor, (col) => {
      state.selectedColor = col;
    });
  }

  $('studio-node-size').addEventListener('input', (e) => {
    $('studio-node-size-val').textContent = Number(e.target.value).toFixed(2).replace(/\.00$/, '.0');
  });
  $('studio-node-avatar').addEventListener('input', (e) => {
    updateAvatarPreview($('studio-node-avatar-preview'), e.target.value);
  });
  $('btn-studio-upload-avatar').addEventListener('click', () => $('file-studio-avatar').click());
  $('file-studio-avatar').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !DiyStudio) return;
    try {
      const dataUrl = await DiyStudio.resizeImageFile(file, 256, 0.82);
      $('studio-node-avatar').value = dataUrl;
      updateAvatarPreview($('studio-node-avatar-preview'), dataUrl);
      showToast('🖼️ 头像已加载');
    } catch (err) {
      showToast(`上传头像失败：${err.message}`);
    }
  });

  function populateEdgeSelects(preselectSourceId = '') {
    const sSel = $('studio-edge-source');
    const tSel = $('studio-edge-target');
    const options = state.rawNodes
      .map((n) => `<option value="${escapeHtml(n.id)}">${escapeHtml((n.emoji || '📄') + ' ' + n.label)}</option>`)
      .join('');
    sSel.innerHTML = options;
    tSel.innerHTML = options;
    if (preselectSourceId) {
      sSel.value = preselectSourceId;
    }
    if (state.rawNodes.length >= 2 && sSel.value === tSel.value) {
      tSel.selectedIndex = sSel.selectedIndex === 0 ? 1 : 0;
    }
  }

  function switchStudioTab(tabName) {
    document.querySelectorAll('#modal-studio .studio-tabs .tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.studioTab === tabName);
    });
    document.querySelectorAll('.studio-pane').forEach((p) => {
      p.classList.toggle('active', p.id === `pane-${tabName}`);
    });
    if (tabName === 'edge') {
      populateEdgeSelects(graph.selectedNode?.id || '');
    }
  }

  document.querySelectorAll('#modal-studio .studio-tabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchStudioTab(btn.dataset.studioTab));
  });

  $('btn-open-studio').addEventListener('click', () => {
    state.pendingNewNodeWorldPos = null;
    populateEdgeSelects(graph.selectedNode?.id || '');
    openModal('modal-studio');
  });

  $('insp-add-edge-btn').addEventListener('click', () => {
    switchStudioTab('edge');
    populateEdgeSelects(graph.selectedNode?.id || '');
    openModal('modal-studio');
  });

  $('btn-studio-create-node').addEventListener('click', () => {
    const label = $('studio-node-label').value.trim();
    if (!label) {
      showToast('请先输入节点名称');
      return;
    }

    pushHistory(`添加节点「${label}」`);

    const emoji = $('studio-node-emoji').value.trim() || '🌟';
    const shape = $('studio-node-shape').value || undefined;
    const sizeScale = Number($('studio-node-size').value) || 1;
    const avatar = $('studio-node-avatar').value.trim() || '';
    const group = $('studio-node-group').value.trim() || '自定义分组';
    const tags = $('studio-node-tags')
      .value.split(/[,，、]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const url = $('studio-node-url').value.trim();
    const notes = $('studio-node-notes').value.trim();

    const newNode = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      kind: 'page',
      emoji,
      shape,
      sizeScale,
      avatar,
      group,
      color: state.selectedColor,
      url,
      tags,
      notes,
      properties: [],
    };

    if (state.pendingNewNodeWorldPos) {
      newNode.x = state.pendingNewNodeWorldPos.x;
      newNode.y = state.pendingNewNodeWorldPos.y;
      state.pendingNewNodeWorldPos = null;
    }

    state.rawNodes.push(newNode);
    saveCustomBackup();
    rebuildVisibleGraph({ preservePositions: true, fit: false });
    graph.selectNode(newNode.id, { flyTo: true });

    $('studio-node-label').value = '';
    $('studio-node-avatar').value = '';
    updateAvatarPreview($('studio-node-avatar-preview'), '');
    $('studio-node-notes').value = '';
    $('studio-node-url').value = '';
    closeModal('modal-studio');
    showToast(`✨ 已添加节点「${label}」`);
  });

  $('btn-studio-create-edge').addEventListener('click', () => {
    const source = $('studio-edge-source').value;
    const target = $('studio-edge-target').value;
    const label = $('studio-edge-label').value.trim() || '关联';
    const type = $('studio-edge-type').value;
    const lineStyle = $('studio-edge-line-style').value || 'solid';
    const color = $('studio-edge-use-color').checked ? $('studio-edge-color').value : undefined;

    if (!source || !target || source === target) {
      showToast('请选择两个不同的节点来建立关系');
      return;
    }

    pushHistory(`建立连线「${label}」`);

    state.rawEdges.push({
      id: `edge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      source,
      target,
      type,
      lineStyle,
      color,
      label,
    });

    saveCustomBackup();
    rebuildVisibleGraph({ preservePositions: true, fit: false });
    graph.reheat(0.5);
    $('studio-edge-label').value = '';
    closeModal('modal-studio');
    showToast(`🔗 已建立关系「${label}」`);
  });

  $('btn-studio-reset-blank').addEventListener('click', () => {
    pushHistory('新建空白画布');
    const name = $('studio-canvas-name').value.trim() || '我的专属关系网';
    loadDataset({ title: name, nodes: [], edges: [], mode: 'custom', fit: true });
    saveCustomBackup();
    switchStudioTab('node');
    showToast('已创建空白画布，快添加第一个节点吧 ✨');
  });

  $('insp-delete-btn').addEventListener('click', () => {
    const node = graph.selectedNode;
    if (!node || node.kind === 'tag') return;
    deleteNodeById(node.id);
  });

  $('insp-pin-btn').addEventListener('click', () => {
    const node = graph.selectedNode;
    if (!node) return;
    node.pinned = !node.pinned;
    const raw = state.rawNodes.find((n) => n.id === node.id);
    if (raw) {
      raw.pinned = node.pinned;
      raw.x = node.x;
      raw.y = node.y;
    }
    renderInspector(node);
    showToast(node.pinned ? '📌 已固定节点位置' : '已解除节点固定');
  });

  $('btn-close-inspector').addEventListener('click', () => graph.selectNode(null));

  function saveCustomBackup() {
    try {
      localStorage.setItem(
        STORAGE_KEY_CUSTOM,
        JSON.stringify({
          title: state.workspaceTitle,
          nodes: state.rawNodes,
          edges: state.rawEdges,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }

  // =========================================================================
  // Export & Import Full DIY JSON Bundle (backward-compatible with {nodes, edges})
  // =========================================================================
  $('btn-export-json').addEventListener('click', () => {
    syncLivePositionsToRaw();
    const payload = {
      version: 2,
      title: state.workspaceTitle,
      exportedAt: new Date().toISOString(),
      layout: state.layout,
      diyTheme: state.diyConfig,
      nodes: state.rawNodes,
      edges: state.rawEdges,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.workspaceTitle || 'notion-graph'}-diy-bundle.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('📦 已导出全量 JSON 备份（含图谱数据与 DIY 装扮）');
  });

  $('btn-import-json').addEventListener('click', () => $('file-import-json').click());
  $('file-import-json').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
          throw new Error('JSON 缺少 nodes 或 edges 字段');
        }
        pushHistory('导入 JSON 文件');
        loadDataset({
          title: parsed.title || file.name.replace(/\.json$/i, ''),
          nodes: parsed.nodes,
          edges: parsed.edges,
          mode: 'custom',
          fit: true,
        });
        if (parsed.layout && VALID_LAYOUTS.includes(parsed.layout)) {
          setLayoutMode(parsed.layout, { fitAfter: true });
        }
        if (DiyStudio && (parsed.diyTheme || parsed.config)) {
          applyDiyConfig(parsed.diyTheme || parsed.config, { persist: true, syncPanel: true, silent: true });
          showToast(`✨ 成功导入 ${parsed.nodes.length} 个节点并恢复了 DIY 装扮！`);
        } else {
          showToast(`✨ 成功导入 ${parsed.nodes.length} 个节点`);
        }
      } catch (err) {
        showToast(`导入失败：${err.message}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // =========================================================================
  // Share & Embed Modal Generator (Skin + Layout + Decor + Watermark + Live Preview)
  // =========================================================================
  function getShareBaseUrl() {
    return window.location.protocol === 'file:'
      ? 'https://你的项目域名.vercel.app/'
      : `${window.location.origin}${window.location.pathname}`;
  }

  function encodeSnapshotPayload(payload) {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeSnapshotPayload(encoded) {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 ? '='.repeat(4 - (normalized.length % 4)) : '';
    const binary = atob(normalized + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function copyTextToClipboard(text, fallbackInput, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg),
        () => {
          if (fallbackInput) {
            fallbackInput.select();
            document.execCommand('copy');
          }
          showToast(successMsg);
        }
      );
    } else {
      if (fallbackInput) {
        fallbackInput.select();
        document.execCommand('copy');
      }
      showToast(successMsg);
    }
  }

  function initEmbedSkinOptions() {
    const sel = $('embed-skin');
    if (!sel || !DiyStudio) return;
    sel.innerHTML = DiyStudio.PRESETS_LIST.map(
      (p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.icon + ' ' + p.name)}</option>`
    ).join('');
  }

  function updateEmbedUrl() {
    const base = getShareBaseUrl();
    $('invite-url-output').value = `${base}?welcome=1`;

    const skinVal = $('embed-skin').value || state.diyConfig.skin || 'nebula';
    const layoutVal = $('embed-layout').value || state.layout || 'force';
    const decorVal = $('embed-decor').value;
    const wmVal = $('embed-watermark').value.trim();

    const params = new URLSearchParams();
    params.set('embed', '1');
    params.set('skin', skinVal);
    params.set('layout', layoutVal);
    if (decorVal) params.set('decor', decorVal);
    if (state.diyConfig?.nodeShape && DiyStudio) {
      const basePreset = DiyStudio.getPresetConfig(skinVal);
      if (state.diyConfig.nodeShape !== basePreset.nodeShape) {
        params.set('shape', state.diyConfig.nodeShape);
      }
    }
    if (wmVal) params.set('wm', wmVal);
    if (state.filters.tags) params.set('tags', '1');

    // Include current demo template if not synced with live Notion
    if (state.sourceMode !== 'notion' && state.sourceMode !== 'custom') {
      params.set('demo', state.sourceMode);
    }
    const dbVal = $('input-database-id').value.trim();
    if (dbVal) params.set('databaseId', dbVal);
    if ($('chk-include-mentions').checked) params.set('mentions', '1');

    const fullUrl = `${base}?${params.toString()}`;
    $('embed-url-output').value = fullUrl;
    const previewLink = $('btn-preview-embed');
    if (previewLink) {
      previewLink.href = window.location.protocol === 'file:' ? `?${params.toString()}` : fullUrl;
    }
  }

  function switchShareTab(tabName) {
    document.querySelectorAll('.share-tabs .tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.shareTab === tabName);
    });
    document.querySelectorAll('.share-pane').forEach((p) => {
      p.classList.toggle('active', p.id === `share-pane-${tabName}`);
    });
  }

  document.querySelectorAll('.share-tabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchShareTab(btn.dataset.shareTab));
  });

  $('btn-open-embed').addEventListener('click', () => {
    $('embed-skin').value = state.diyConfig.skin || 'nebula';
    $('embed-layout').value = state.layout || 'force';
    $('embed-decor').value = '';
    $('embed-watermark').value = state.diyConfig.showWatermark ? state.diyConfig.watermarkText || '' : '';
    updateEmbedUrl();
    $('snapshot-url-output').value = '';
    openModal('modal-embed');
  });

  ['embed-skin', 'embed-layout', 'embed-decor'].forEach((id) => {
    $(id).addEventListener('change', updateEmbedUrl);
  });
  $('embed-watermark').addEventListener('input', updateEmbedUrl);

  $('btn-copy-invite').addEventListener('click', () => {
    const val = $('invite-url-output').value;
    copyTextToClipboard(val, $('invite-url-output'), '💌 已复制朋友邀请链接！发给朋友点开就有新手引导');
  });

  $('btn-copy-snapshot').addEventListener('click', () => {
    const compact = {
      t: state.workspaceTitle,
      sk: state.diyConfig.skin || 'nebula',
      ly: state.layout || 'force',
      n: state.rawNodes.map((n) => ({
        i: n.id,
        l: n.label,
        k: n.kind,
        e: n.emoji,
        g: n.group,
        c: n.color,
        sh: n.shape || '',
        sz: n.sizeScale && n.sizeScale !== 1 ? n.sizeScale : undefined,
        av: n.avatar && !n.avatar.startsWith('data:') ? n.avatar : '',
        u: n.url || '',
        tg: n.tags || [],
        no: (n.notes || '').slice(0, 120),
      })),
      e: state.rawEdges.map((e) => ({
        s: e.source,
        t: e.target,
        y: e.type,
        l: e.label || '',
        c: e.color || '',
        ls: e.lineStyle || '',
      })),
    };
    try {
      const encoded = encodeSnapshotPayload(compact);
      if (encoded.length > 14000) {
        $('snapshot-status-tip').textContent =
          '⚠️ 当前星图节点较多，链接会过长。建议打开左侧「图谱控制台」点击「导出 JSON」，直接把文件发给朋友导入哦！';
        showToast('星图较大，建议改用「导出 JSON」分享');
        return;
      }
      const shareUrl = `${getShareBaseUrl()}#share=${encoded}`;
      $('snapshot-url-output').value = shareUrl;
      $('snapshot-status-tip').textContent =
        '✨ 快照链接已生成！朋友点开这条链接，就能直接看到并互动你当前的这张关系网与皮肤。';
      copyTextToClipboard(shareUrl, $('snapshot-url-output'), '✨ 已生成并复制星图快照链接！');
    } catch {
      showToast('生成快照链接失败，请尝试导出 JSON 分享');
    }
  });

  $('btn-copy-embed').addEventListener('click', () => {
    const val = $('embed-url-output').value;
    copyTextToClipboard(val, $('embed-url-output'), '✨ 嵌入链接已复制！去 Notion 输入 /embed 粘贴吧');
  });

  // =========================================================================
  // Interactive 3-Step Onboarding Guide
  // =========================================================================
  let onboardStep = 0;
  const ONBOARD_TOTAL = 3;

  function setOnboardStep(stepIndex) {
    onboardStep = Math.max(0, Math.min(ONBOARD_TOTAL - 1, stepIndex));
    document.querySelectorAll('[data-step-pane]').forEach((pane) => {
      pane.classList.toggle('active', Number(pane.dataset.stepPane) === onboardStep);
    });
    document.querySelectorAll('#onboard-dots .step-dot').forEach((dot) => {
      dot.classList.toggle('active', Number(dot.dataset.step) === onboardStep);
    });
    $('btn-onboard-prev').style.visibility = onboardStep === 0 ? 'hidden' : 'visible';
    $('btn-onboard-next').textContent = onboardStep === ONBOARD_TOTAL - 1 ? '✨ 开始探索' : '下一步 →';
  }

  function finishOnboarding() {
    if ($('chk-onboard-dont-show').checked) {
      localStorage.setItem(STORAGE_KEY_ONBOARD, '1');
    }
    closeModal('modal-onboarding');
  }

  function openOnboarding(startAt = 0) {
    setOnboardStep(startAt);
    openModal('modal-onboarding');
  }

  $('btn-open-guide').addEventListener('click', () => openOnboarding(0));
  $('btn-skip-onboard').addEventListener('click', finishOnboarding);
  $('btn-onboard-prev').addEventListener('click', () => setOnboardStep(onboardStep - 1));
  $('btn-onboard-next').addEventListener('click', () => {
    if (onboardStep < ONBOARD_TOTAL - 1) {
      setOnboardStep(onboardStep + 1);
    } else {
      finishOnboarding();
    }
  });
  document.querySelectorAll('#onboard-dots .step-dot').forEach((dot) => {
    dot.addEventListener('click', () => setOnboardStep(Number(dot.dataset.step)));
  });

  $('btn-onboard-diy').addEventListener('click', () => {
    finishOnboarding();
    setDiyDrawerOpen(true);
  });
  $('btn-onboard-connect').addEventListener('click', () => {
    finishOnboarding();
    openModal('modal-connect');
  });
  $('btn-onboard-markdown').addEventListener('click', () => {
    finishOnboarding();
    updateMarkdownCapabilitiesUI();
    openModal('modal-markdown');
  });
  $('btn-onboard-explore').addEventListener('click', finishOnboarding);

  // =========================================================================
  // Drawers, Filter Controls & Bottom Dock Bindings
  // =========================================================================
  $('btn-toggle-diy').addEventListener('click', () => setDiyDrawerOpen(!state.diyDrawerOpen));
  $('btn-close-diy').addEventListener('click', () => setDiyDrawerOpen(false));

  $('btn-toggle-sidebar').addEventListener('click', () => {
    const isCurrentlyOpen = $('sidebar-drawer').classList.contains('open');
    setSidebarDrawerOpen(!isCurrentlyOpen);
  });
  $('btn-close-sidebar').addEventListener('click', () => {
    setSidebarDrawerOpen(false);
  });

  ['relation', 'hierarchy', 'mention', 'tags'].forEach((key) => {
    $(`filter-${key}`).addEventListener('change', (e) => {
      state.filters[key] = e.target.checked;
      rebuildVisibleGraph({ preservePositions: true, fit: false });
    });
  });

  $('btn-reset-groups').addEventListener('click', () => {
    state.filters.hiddenGroups.clear();
    rebuildVisibleGraph({ preservePositions: true, fit: false });
  });

  // 1-hop / 2-hop Highlight Depth toggle
  document.querySelectorAll('.depth-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const depth = Number(btn.dataset.depth) === 2 ? 2 : 1;
      state.highlightDepth = depth;
      document.querySelectorAll('.depth-btn').forEach((b) => b.classList.toggle('active', b === btn));
      graph.setOptions({ highlightDepth: depth });
      showToast(depth === 2 ? '✨ 已开启 2 跳二度关系高亮扩散' : '已切换为 1 跳直接关系高亮');
    });
  });

  $('opt-labels').addEventListener('change', (e) => graph.setOptions({ showLabels: e.target.checked }));
  $('opt-edge-labels').addEventListener('change', (e) => graph.setOptions({ showEdgeLabels: e.target.checked }));
  $('opt-arrows').addEventListener('change', (e) => graph.setOptions({ showArrows: e.target.checked }));
  $('opt-particles').addEventListener('change', (e) => graph.setOptions({ animateParticles: e.target.checked }));

  $('slider-repulsion').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $('val-repulsion').textContent = String(v);
    graph.setOptions({ repulsion: v });
  });
  $('slider-distance').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $('val-distance').textContent = String(v);
    graph.setOptions({ linkDistance: v });
  });
  $('slider-cluster').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $('val-cluster').textContent = v.toFixed(2);
    graph.setOptions({ clusterStrength: v });
  });

  // Quick Skin Cycle Button (cycles all 8 curated skins!)
  $('btn-cycle-theme').addEventListener('click', () => {
    if (!DiyStudio) return;
    const list = DiyStudio.PRESETS_LIST;
    const curIdx = list.findIndex((p) => p.id === state.diyConfig.skin);
    const nextPreset = list[(curIdx + 1) % list.length];
    const nextCfg = {
      ...DiyStudio.getPresetConfig(nextPreset.id),
      watermarkText: state.diyConfig.watermarkText,
      showWatermark: state.diyConfig.showWatermark,
      workspaceTitle: state.diyConfig.workspaceTitle,
    };
    applyDiyConfig(nextCfg, { persist: true, syncPanel: true, silent: false });
  });

  // Bottom Dock Layouts & Actions
  document.querySelectorAll('.bottom-dock .dock-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setLayoutMode(btn.dataset.layout, { fitAfter: true });
    });
  });

  $('btn-undo').addEventListener('click', performUndo);
  $('btn-redo').addEventListener('click', performRedo);
  $('btn-zoom-in').addEventListener('click', () => graph.zoomBy(1.28));
  $('btn-zoom-out').addEventListener('click', () => graph.zoomBy(0.78));
  $('btn-fit').addEventListener('click', () => graph.fitToView(true));
  $('btn-reheat').addEventListener('click', () => {
    graph.reheat(0.95);
    showToast('✦ 已重新舒展星图');
  });
  $('btn-export-png').addEventListener('click', () => {
    graph.exportPNG(`${state.workspaceTitle || 'notion-constellation'}.png`);
    showToast('📷 已保存高清 PNG 关系网图片');
  });
  $('btn-export-svg').addEventListener('click', () => {
    graph.exportSVG(`${state.workspaceTitle || 'notion-constellation'}.svg`);
    showToast('📐 已导出无损矢量 SVG 图像');
  });

  // =========================================================================
  // Startup Initialization
  // =========================================================================
  async function init() {
    initStudioSwatches();
    initEmbedSkinOptions();

    const params = new URLSearchParams(window.location.search);
    if (params.get('embed') === '1') {
      state.embedMode = true;
      document.body.classList.add('embed-mode');
    }

    // 1. Resolve initial DIY Theme config (URL params > saved localStorage > embed default)
    let hasUrlThemeOverride = false;
    let initialCfg = DiyStudio ? DiyStudio.loadConfig() : { skin: 'nebula' };

    if (DiyStudio) {
      const urlOverrides = DiyStudio.decodeFromUrlParams(params);
      if (Object.keys(urlOverrides).length > 0) {
        hasUrlThemeOverride = true;
        initialCfg = DiyStudio.sanitizeConfig({ ...initialCfg, ...urlOverrides });
      } else if (state.embedMode) {
        const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        initialCfg = DiyStudio.getPresetConfig(prefersDark ? 'dark' : 'light');
      }
      applyDiyConfig(initialCfg, { persist: false, syncPanel: false, silent: true });
      initDiyDrawer();
    }

    // 2. Restore saved Notion credentials, DIY mapping & local Obsidian/MD paths
    const savedToken = localStorage.getItem(STORAGE_KEY_TOKEN) || '';
    const savedDb = localStorage.getItem(STORAGE_KEY_DB) || '';
    if (savedToken) $('input-notion-token').value = savedToken;
    if (savedDb) $('input-database-id').value = savedDb;
    const savedMdDir = localStorage.getItem(STORAGE_KEY_MD_DIR) || '';
    const savedMdExportDir = localStorage.getItem(STORAGE_KEY_MD_EXPORT_DIR) || '';
    if (savedMdDir && $('input-md-dir-path')) $('input-md-dir-path').value = savedMdDir;
    if (savedMdExportDir && $('input-md-export-dir')) $('input-md-export-dir').value = savedMdExportDir;
    try {
      const savedMapping = JSON.parse(localStorage.getItem(STORAGE_KEY_MAPPING) || 'null');
      if (savedMapping) writeMappingToForm(savedMapping);
    } catch {
      // Ignore malformed cache
    }

    // 3. Load Shared Snapshot (#share=...) OR Requested Demo Template (?demo=...)
    let loadedSnapshot = false;
    if (window.location.hash && window.location.hash.startsWith('#share=')) {
      try {
        const decoded = decodeSnapshotPayload(window.location.hash.slice('#share='.length));
        if (decoded && Array.isArray(decoded.n) && Array.isArray(decoded.e)) {
          const snapNodes = decoded.n.map((x) => ({
            id: x.i,
            label: x.l,
            kind: x.k || 'page',
            emoji: x.e || '🌟',
            group: x.g || '分享分组',
            color: x.c || PALETTE[0],
            shape: x.sh || undefined,
            sizeScale: x.sz || 1,
            avatar: x.av || '',
            url: x.u || '',
            tags: x.tg || [],
            notes: x.no || '',
            properties: [],
          }));
          const snapEdges = decoded.e.map((x, idx) => ({
            id: `sh_${idx}`,
            source: x.s,
            target: x.t,
            type: x.y || 'relation',
            label: x.l || '',
            color: x.c || undefined,
            lineStyle: x.ls || undefined,
          }));
          if (!hasUrlThemeOverride && decoded.sk && DiyStudio && DiyStudio.PRESETS[decoded.sk]) {
            applyDiyConfig(DiyStudio.getPresetConfig(decoded.sk), { persist: false, syncPanel: true, silent: true });
          }
          loadDataset({
            title: decoded.t || '朋友分享的关系网',
            nodes: snapNodes,
            edges: snapEdges,
            mode: 'custom',
            fit: true,
            clearHistory: true,
          });
          if (decoded.ly && VALID_LAYOUTS.includes(decoded.ly)) {
            setLayoutMode(decoded.ly, { fitAfter: true });
          }
          loadedSnapshot = true;
          showToast(`💌 已打开朋友分享的关系网：「${decoded.t || '星图'}」`, 3600);
        }
      } catch {
        // Fallback to template if hash is malformed
      }
    }

    if (!loadedSnapshot) {
      const demoParam = params.get('demo') || 'knowledge';
      const tpl = getTemplateById(demoParam);
      loadDataset({
        title: state.diyConfig?.workspaceTitle || tpl.title,
        nodes: tpl.nodes,
        edges: tpl.edges,
        mode: tpl.id,
        fit: true,
        clearHistory: true,
      });
      if (tpl.recommendedLayout && !params.get('layout')) {
        setLayoutMode(tpl.recommendedLayout, { fitAfter: false });
      }
    }

    // 4. Apply explicit URL layout & tags overrides
    const queryLayout = params.get('layout');
    if (queryLayout && VALID_LAYOUTS.includes(queryLayout)) {
      setLayoutMode(queryLayout, { fitAfter: true });
    }
    if (params.get('tags') === '1') {
      state.filters.tags = true;
      $('filter-tags').checked = true;
      rebuildVisibleGraph({ preservePositions: true, fit: true });
    }

    // 5. Check backend capabilities & hydrate local DIY profile
    await checkServerCapabilities();
    await hydrateServerDiyProfile(hasUrlThemeOverride);

    // 6. Auto-sync live Notion data if server has NOTION_TOKEN configured
    if (!loadedSnapshot && state.serverCapabilities.online && state.serverCapabilities.hasEnvToken) {
      await syncFromNotion({
        databaseId: params.get('databaseId') || '',
        includeMentions: params.get('mentions') === '1',
        silent: state.embedMode,
      });
    }

    // 7. Show welcoming 3-step onboarding guide for first-time visitors (never in embed mode)
    const forceWelcome = params.get('welcome') === '1';
    const hasSeenOnboard = localStorage.getItem(STORAGE_KEY_ONBOARD) === '1';
    if (!state.embedMode && !loadedSnapshot && (forceWelcome || !hasSeenOnboard)) {
      setTimeout(() => openOnboarding(0), 420);
    }
  }

  init();
})();
