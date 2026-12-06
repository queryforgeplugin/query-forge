// React is provided by WordPress via wp-element (available globally)
const { useState, useCallback, useEffect } = React;
import ReactFlow, {
  useNodesState,
  useEdgesState,
  addEdge,
  Background,
  Controls,
  MiniMap,
} from 'reactflow';
import 'reactflow/dist/style.css';

import SourceNode from './nodes/SourceNode';
import FilterNode from './nodes/FilterNode';
import SortNode from './nodes/SortNode';
import InclusionExclusionNode from './nodes/InclusionExclusionNode';
import LogicNode from './nodes/LogicNode';
import TargetNode from './nodes/TargetNode';
import NodeSettingsPanel from './NodeSettingsPanel';
import UpsellModal from './UpsellModal';
import QfProFeatureModal from './QfProFeatureModal';
import { __, sprintf } from '@wordpress/i18n';
import { validateGraph } from '../utils/validator';
import { transformToSchema } from '../utils/schemaTransformer';
import { isLegacyFilterNodeShape } from '../utils/normalizeFilterNode.js';
import { convertLegacyFiltersOnCanvas } from '../utils/migrateFilterCanvas.js';

const QF_PRO_PRICING_URL = 'https://queryforgeplugin.com/#pricing';
const QF_FOUNDERS_CHECKOUT_URL =
  'https://store.queryforgeplugin.com/checkout/buy/9fc349c3-0d2e-4d13-97a8-05abc1a9f205';

/** 16 standard + 8 founders (each founders message duplicated) → ~33% founders on random pick. */
const QUERY_BUILDER_PRO_BANNER_ENTRIES = [
  {
    variant: 'standard',
    message: 'Want to show users, comments, or data from external sources?',
    feature: 'Use a Pro Source Node with Advanced Sources.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'See exactly what your query returns while you build it. No saving. No guessing.',
    feature: 'Use the Preview Node in Pro Mode!',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Sort your results by price, rating, or any custom field, not just date.',
    feature: 'Use Meta Value Sort in the Pro Version.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Want to combine posts, pages, and different custom post types into one data source?',
    feature: 'Combine Multiple Source Nodes with the Pro Version.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Load more results elegantly, without a page refresh?',
    feature: 'Use our lazy load AJAX Pagination in the Pro Version.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Show different content based on who is logged in?',
    feature: 'Dynamic Context Tags are the Answer in the Pro Version.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Worried about server load with query results on large sets?',
    feature: 'Use our custom Query Result Caching in the Pro Version.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Do you have off-server SQL tables and/or APIs, want to query them?',
    feature: 'You can use them with External Data Sources in the Pro Version.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Building a property listing site? Filter by price, bedrooms, and availability without writing a line of PHP.',
    feature: 'Query Forge Pro has you covered.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Got a staff directory that needs filtering by department and location?',
    feature: 'Wire it up visually with Query Forge Pro.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Running a WooCommerce store and need a filtered product grid?',
    feature: 'Query Forge Pro handles it without code.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Need to display upcoming events filtered by date, location, and type?',
    feature: 'Event listings are a breeze with Query Forge Pro.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Building a member directory with role-based filtering?',
    feature: 'Query Forge Pro makes it visual and code-free.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Got a course or resource library that needs filtering by topic or level?',
    feature: 'Query Forge Pro has the tools to build it.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Running a restaurant and need a filterable menu by category or dietary requirement?',
    feature: 'Query Forge Pro serves it up without PHP.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'standard',
    message: 'Real estate agency needing property searches by suburb, price, and status?',
    feature: 'Query Forge Pro is built for exactly that.',
    ctaLabel: 'Upgrade to Pro',
    href: QF_PRO_PRICING_URL,
  },
  {
    variant: 'founders',
    message: 'Get all the Pro features, forever. Only 50 Founders Edition licenses exist. One payment, no renewals.',
    feature: 'Founders Edition',
    ctaLabel: 'See the Deal',
    href: QF_FOUNDERS_CHECKOUT_URL,
  },
  {
    variant: 'founders',
    message: 'Get all the Pro features, forever. Only 50 Founders Edition licenses exist. One payment, no renewals.',
    feature: 'Founders Edition',
    ctaLabel: 'See the Deal',
    href: QF_FOUNDERS_CHECKOUT_URL,
  },
  {
    variant: 'founders',
    message: 'Skip the annual fee. One payment gets you Query Forge Pro for life. Only 50 units available.',
    feature: 'Founders Edition',
    ctaLabel: 'See the Deal',
    href: QF_FOUNDERS_CHECKOUT_URL,
  },
  {
    variant: 'founders',
    message: 'Skip the annual fee. One payment gets you Query Forge Pro for life. Only 50 units available.',
    feature: 'Founders Edition',
    ctaLabel: 'See the Deal',
    href: QF_FOUNDERS_CHECKOUT_URL,
  },
  {
    variant: 'founders',
    message: 'The Founders Edition. Every Pro feature, one payment, yours forever. Limited to 50 units.',
    feature: 'Founders Edition',
    ctaLabel: 'See the Deal',
    href: QF_FOUNDERS_CHECKOUT_URL,
  },
  {
    variant: 'founders',
    message: 'The Founders Edition. Every Pro feature, one payment, yours forever. Limited to 50 units.',
    feature: 'Founders Edition',
    ctaLabel: 'See the Deal',
    href: QF_FOUNDERS_CHECKOUT_URL,
  },
  {
    variant: 'founders',
    message: 'Go Founders Edition Today, Yours FOREVER! Only 50 units exist. No annual renewals!',
    feature: 'Founders Edition',
    ctaLabel: 'See the Deal',
    href: QF_FOUNDERS_CHECKOUT_URL,
  },
  {
    variant: 'founders',
    message: 'Go Founders Edition Today, Yours FOREVER! Only 50 units exist. No annual renewals!',
    feature: 'Founders Edition',
    ctaLabel: 'See the Deal',
    href: QF_FOUNDERS_CHECKOUT_URL,
  },
];

// Derive label and style for each edge. Filter→Filter: solid, no label. Filter→Output: implicit OR only when standalone filters and schema has no query.paths.
function applyImplicitEdgeLabels(nodes, edges, schema) {
  const hasPaths = Array.isArray(schema?.query?.paths) && schema.query.paths.length > 0;
  const filterIdsInPipeline = new Set(
    edges
      .filter((e) => nodes.find((n) => n.id === e.source)?.type === 'filter' && nodes.find((n) => n.id === e.target)?.type === 'filter')
      .map((e) => e.target)
  );
  const outputNodeId = nodes.find((n) => n.type === 'target')?.id;

  return edges.map((edge) => {
    const sourceNode = nodes.find((n) => n.id === edge.source);
    const targetNode = nodes.find((n) => n.id === edge.target);
    let label = '';
    let style = { stroke: '#555' };

    if (sourceNode?.type === 'filter' && targetNode?.type === 'filter') {
      label = '';
      style = { stroke: '#555' };
    } else if (sourceNode?.type === 'filter' && targetNode?.type === 'target') {
      // No operator when schema has query.paths — clean solid, no label. Otherwise implicit OR when 2+ standalone filters.
      if (!hasPaths) {
        const isStandaloneFilter = !filterIdsInPipeline.has(edge.source);
        const standaloneCountToThisOutput = edges.filter(
          (e) =>
            e.target === outputNodeId &&
            nodes.find((n) => n.id === e.source)?.type === 'filter' &&
            !filterIdsInPipeline.has(e.source)
        ).length;
        if (isStandaloneFilter && standaloneCountToThisOutput >= 2) {
          label = 'implicit OR';
          style = { stroke: '#555', strokeDasharray: '5,5' };
        }
      }
    }

    return {
      ...edge,
      label,
      labelStyle: label ? { fill: '#888', fontSize: 10 } : undefined,
      labelBgStyle: label ? { fill: 'transparent' } : undefined,
      style,
    };
  });
}

/**
 * Replace CPT placeholder from starter preset with first public CPT or "post".
 *
 * @param {Array} nodes React Flow nodes from imported graphState.
 * @returns {Array}
 */
function resolveFirstCptPlaceholder(nodes) {
  const pts = typeof window !== 'undefined' ? window.QueryForgeConfig?.postTypes || [] : [];
  const excluded = new Set(['post', 'page', 'attachment', 'revision', 'nav_menu_item']);
  const first = pts.find((p) => p && p.name && !excluded.has(p.name));
  const resolved = first ? first.name : 'post';
  return nodes.map((node) => {
    if (node.type === 'source' && node.data?.postType === '__first_cpt__') {
      return {
        ...node,
        data: {
          ...node.data,
          sourceType: 'cpts',
          postType: resolved,
        },
      };
    }
    return node;
  });
}

function stripNeedsValidationFromNodes(nodeList) {
  return nodeList.map((node) => {
    if (
      node.type !== 'filter' ||
      !node.data ||
      !Object.prototype.hasOwnProperty.call(node.data, '_needsValidation')
    ) {
      return node;
    }
    const { _needsValidation, ...rest } = node.data;
    return { ...node, data: rest };
  });
}

const QueryBuilderModal = ({ initialData, onSave, onClose, backupContextLabel = '' }) => {
  // Parse initial data or create default nodes.
  const getInitialNodes = () => {
    if (initialData) {
      try {
        const parsed = typeof initialData === 'string' ? JSON.parse(initialData) : initialData;
        if (parsed.nodes && Array.isArray(parsed.nodes)) {
          return parsed.nodes;
        }
      } catch (e) {
        // Fall through to default nodes on parse error.
      }
    }
    // Default: Source + Target nodes.
    return [
      {
        id: 'source-1',
        type: 'source',
        data: { sourceType: 'post_type', postType: 'post', label: 'Source' },
        position: { x: 100, y: 200 },
      },
      {
        id: 'target-1',
        type: 'target',
        data: {
          postsPerPage: 10,
          orderBy: 'date',
          order: 'DESC',
          cacheDuration: 0,
          label: 'Query Output',
        },
        position: { x: 600, y: 200 },
      },
    ];
  };

  const getInitialEdges = () => {
    if (initialData) {
      try {
        const parsed = typeof initialData === 'string' ? JSON.parse(initialData) : initialData;
        if (parsed.edges && Array.isArray(parsed.edges)) {
          return parsed.edges;
        }
      } catch (e) {
        // Fall through to default edges on parse error.
      }
    }
    return [
      {
        id: 'reactflow__edge-source-1-target-1',
        source: 'source-1',
        target: 'target-1',
      },
    ];
  };

  const [nodes, setNodes, onNodesChange] = useNodesState(getInitialNodes());
  const [edges, setEdges, onEdgesChange] = useEdgesState(getInitialEdges());
  const [selectedNode, setSelectedNode] = useState(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [addMenuPosition, setAddMenuPosition] = useState({ x: 0, y: 0 });
  const [validationErrors, setValidationErrors] = useState([]);
  const [savedQueries, setSavedQueries] = useState([]);
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [upsellModal, setUpsellModal] = useState({ isOpen: false, featureName: '', description: '' });
  const [proFeatureModal, setProFeatureModal] = useState(null);
  const [showOnboarding, setShowOnboarding] = useState(!!window.QueryForgeConfig?.showOnboarding);
  /** Hide legacy migration card until modal/canvas reload (unmount or import replaces graph). */
  const [legacyMigrationOverlayDismissed, setLegacyMigrationOverlayDismissed] = useState(false);

  const [proBannerPick] = useState(() => {
    const list = QUERY_BUILDER_PRO_BANNER_ENTRIES;
    return list[Math.floor(Math.random() * list.length)];
  });
  const [proBannerCtaHover, setProBannerCtaHover] = useState(false);

  const dismissProFeatureModal = useCallback(() => setProFeatureModal(null), []);

  const completeOnboarding = useCallback(async () => {
    const ajaxUrl = window.QueryForgeConfig?.ajaxUrl;
    const nonce = window.QueryForgeConfig?.nonce || '';
    if (ajaxUrl && nonce) {
      try {
        await fetch(ajaxUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ action: 'qf_complete_onboarding', nonce }),
        });
      } catch (e) {
        // Still close modal if network fails.
      }
    }
    setShowOnboarding(false);
  }, []);

  // Telemetry checkpoint: record the first time the builder is opened.
  // The server only transmits if the site has opted in; this call never blocks the UI.
  useEffect(() => {
    const config = window.QueryForgeConfig || {};
    if (!config.telemetryBuilderOpenedPending || !config.ajaxUrl || !config.nonce) {
      return;
    }
    fetch(config.ajaxUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ action: 'query_forge_telemetry_builder_opened', nonce: config.nonce }),
    }).catch(() => {});
    config.telemetryBuilderOpenedPending = false;
  }, []);

  useEffect(() => {
    if (!showOnboarding) {
      return undefined;
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        completeOnboarding();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showOnboarding, completeOnboarding]);

  // Free version - Pro features are not available

  const onConnect = useCallback(
    (params) => {
      setEdges((eds) => {
        const withNew = addEdge(params, eds);
        const sourceNode = nodes.find((n) => n.id === params.source);
        const targetNode = nodes.find((n) => n.id === params.target);
        // When connecting a filter to a Logic node, remove any direct edge from that filter to a target node.
        if (sourceNode?.type === 'filter' && targetNode?.type === 'logic') {
          return withNew.filter((e) => {
            const target = nodes.find((n) => n.id === e.target);
            return !(e.source === params.source && target?.type === 'target');
          });
        }
        return withNew;
      });
    },
    [setEdges, nodes]
  );

  // Single forward-walk transform: { schema, unconnectedNodeIds }; used for save and for unconnected UX.
  const transformResult = React.useMemo(
    () => transformToSchema(nodes, edges),
    [nodes, edges]
  );

  const showFilterMigrationBanner = React.useMemo(() => {
    const hasLegacy = nodes.some((n) => n.type === 'filter' && isLegacyFilterNodeShape(n.data));
    const needsReview = nodes.some(
      (n) => n.type === 'filter' && n.data && n.data._migrationReviewPending === true
    );
    return hasLegacy || needsReview;
  }, [nodes]);

  const showLegacyMigrationOverlay =
    showFilterMigrationBanner && !legacyMigrationOverlayDismissed;

  const pingFilterAutoupgradeAjax = useCallback(() => {
    const ajaxUrl = window.QueryForgeConfig?.ajaxUrl;
    const nonce = window.QueryForgeConfig?.nonce || '';
    if (!ajaxUrl || !nonce) {
      return;
    }
    fetch(ajaxUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        action: 'query_forge_filter_autoupgrade_complete',
        nonce,
      }),
    })
      .then(() => {
        if (typeof window !== 'undefined' && window.QueryForgeConfig) {
          window.QueryForgeConfig.legacyFilterAutoupgradePending = false;
        }
      })
      .catch(() => {});
  }, []);

  const handleCreateBackup = useCallback(async () => {
    const ajaxUrl = window.QueryForgeConfig?.ajaxUrl;
    const nonce = window.QueryForgeConfig?.nonce || '';
    if (!ajaxUrl || !nonce) {
      alert(__('Missing editor configuration. Cannot save backup.', 'query-forge'));
      return false;
    }
    const label = String(backupContextLabel || '').trim() || __('Page', 'query-forge');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const name = `${label} backup ${stamp}`;
    const graphState = JSON.stringify({ nodes, edges });
    const { schema } = transformToSchema(nodes, edges);
    const logicJson = JSON.stringify(schema);
    try {
      const res = await fetch(ajaxUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          action: 'query_forge_backup_builder_canvas',
          nonce,
          query_data: JSON.stringify({
            name,
            date: new Date().toISOString(),
            graphState,
            logicJson,
          }),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        alert(data.data?.message || __('Backup failed.', 'query-forge'));
        return false;
      }
      alert(data.data?.message || __('Backup saved to Saved Queries.', 'query-forge'));
      return true;
    } catch (err) {
      alert(__('Network error while saving backup.', 'query-forge'));
      return false;
    }
  }, [nodes, edges, backupContextLabel]);

  const handleConvertLegacyFilters = useCallback(() => {
    if (
      !window.confirm(
        __(
          'Convert legacy filters to the new format now? Use Create Backup first if you need a restore point in Saved Queries.',
          'query-forge'
        )
      )
    ) {
      return;
    }
    const { nodes: nn, edges: ne } = convertLegacyFiltersOnCanvas(nodes, edges);
    setNodes(nn);
    setEdges(ne);
    setSelectedNode((sel) => {
      if (!sel) {
        return null;
      }
      return nn.some((x) => x.id === sel.id) ? sel : null;
    });
    pingFilterAutoupgradeAjax();
  }, [nodes, edges, pingFilterAutoupgradeAjax, setNodes, setEdges]);

  const handleDeferLegacyMigration = useCallback(() => {
    alert(
      __(
        'No changes were made. This reminder will appear again the next time you open the Query Builder. Legacy filter layouts remain supported for two more plugin releases; after that they will upgrade automatically when you open the builder. Use Create Backup first so you can restore from Saved Queries.',
        'query-forge'
      )
    );
    setLegacyMigrationOverlayDismissed(true);
  }, []);

  // Derive edge labels from full graph state; pass schema so query.paths disables implicit OR.
  const displayEdges = React.useMemo(
    () => applyImplicitEdgeLabels(nodes, edges, transformResult.schema),
    [nodes, edges, transformResult.schema]
  );

  // Nodes with data.unconnected set for those not on any path to Output (subtle indicator in node components).
  // outputLogicSummary: display-only; computed here for Target node (never persisted).
  const displayNodes = React.useMemo(() => {
    const unconnectedSet = new Set(transformResult.unconnectedNodeIds || []);

    const targetNode = nodes.find((n) => n.type === 'target');
    const targetNodeId = targetNode?.id;

    let outputLogicSummary = null;

    if (targetNodeId) {
      const allIncoming = edges.filter((e) => e.target === targetNodeId);
      const seen = new Set();
      const incomingEdges = allIncoming.filter((e) => {
        if (seen.has(e.source)) {
          return false;
        }
        seen.add(e.source);
        return true;
      });

      const incomingNodes = incomingEdges
        .map((e) => nodes.find((n) => n.id === e.source))
        .filter(Boolean);

      const incomingNonSourceRaw = incomingNodes.filter((n) => n.type !== 'source');
      const nonSourceIncoming = incomingNonSourceRaw.filter((n) => !unconnectedSet.has(n.id));

      if (incomingEdges.length === 0) {
        outputLogicSummary = {
          label: null,
          message: __(
            'Nothing is connected to this output. Connect Source or a filter path to build results.',
            'query-forge'
          ),
        };
      } else if (nonSourceIncoming.length === 0) {
        // Distinguish: only Source(s) vs. non-source node(s) present but all unconnected / not in query.
        if (incomingNonSourceRaw.length === 0) {
          outputLogicSummary = {
            label: null,
            message: __(
              'No filters applied. All posts from the source are returned.',
              'query-forge'
            ),
          };
        } else {
          outputLogicSummary = {
            label: null,
            message: __(
              'Incoming filters are incomplete or not in the query. Finish the filter node settings or connect Source only.',
              'query-forge'
            ),
          };
        }
      } else {
        const logicIncoming = nonSourceIncoming.filter((n) => n.type === 'logic');
        const filterIncoming = nonSourceIncoming.filter((n) => n.type !== 'logic');

        if (logicIncoming.length >= 1 && filterIncoming.length >= 1) {
          outputLogicSummary = {
            label: 'AND',
            message: __(
              'A Logic node result and one or more direct filter paths are all required (AND).',
              'query-forge'
            ),
          };
        } else if (logicIncoming.length > 1 && filterIncoming.length === 0) {
          outputLogicSummary = {
            label: 'AND',
            message: __(
              'Multiple Logic node results are all required (AND).',
              'query-forge'
            ),
          };
        } else if (logicIncoming.length === 1 && filterIncoming.length === 0) {
          const rawRelation = logicIncoming[0].data?.relation || 'AND';
          let relation = rawRelation.toString().toUpperCase().trim().replace(/\s+/g, ' ');
          const relationMap = {
            AND: {
              label: 'AND',
              message: __(
                'Results must match all conditions (AND). Posts must satisfy every incoming branch.',
                'query-forge'
              ),
            },
            OR: {
              label: 'OR',
              message: __(
                'Results match any condition (OR). Posts satisfying at least one incoming branch are included, duplicates removed.',
                'query-forge'
              ),
            },
            UNION: {
              label: 'UNION',
              message: __(
                'Results from all branches are combined (UNION). Duplicates removed.',
                'query-forge'
              ),
            },
            'UNION ALL': {
              label: 'UNION ALL',
              message: __(
                'Results from all branches are combined (UNION ALL). Duplicates kept.',
                'query-forge'
              ),
            },
          };
          outputLogicSummary = relationMap[relation] || relationMap.AND;
        } else if (filterIncoming.length > 1 && logicIncoming.length === 0) {
          outputLogicSummary = {
            label: 'AND',
            message: __(
              'Results must match all conditions (AND). To combine with OR instead, connect your filter paths through a Logic node.',
              'query-forge'
            ),
          };
        } else if (filterIncoming.length === 1 && logicIncoming.length === 0) {
          outputLogicSummary = {
            label: null,
            message: __('Results are filtered by one condition.', 'query-forge'),
          };
        }
      }

      // Advisory: configured filters with empty value
      if (
        outputLogicSummary &&
        nonSourceIncoming.some(
          (n) =>
            n.type === 'filter' &&
            typeof n.data?.field === 'string' &&
            n.data.field.trim() !== '' &&
            (n.data?.value === undefined || n.data?.value === '')
        )
      ) {
        outputLogicSummary = {
          ...outputLogicSummary,
          advisory: __(
            'Note: one or more filters have no value set — this may be intentional if you are querying for empty or null values.',
            'query-forge'
          ),
        };
      }
    }

    return nodes.map((n) => {
      const isUnconnected = unconnectedSet.has(n.id);
      if (n.type === 'target') {
        return {
          ...n,
          data: {
            ...n.data,
            unconnected: isUnconnected,
            outputLogicSummary,
          },
        };
      }
      return {
        ...n,
        data: {
          ...n.data,
          unconnected: isUnconnected,
        },
      };
    });
  }, [nodes, edges, transformResult.unconnectedNodeIds]);

  const onNodeClick = useCallback((event, node) => {
    event.stopPropagation();
    setSelectedNode(node);
  }, []);

  const onPaneClick = useCallback((event) => {
    // Don't close settings panel if clicking inside it
    if (event.target.closest('[data-qf-settings-panel]')) {
      return;
    }
    // Only close settings panel if clicking on the canvas background
    if (event.target.classList.contains('react-flow__pane')) {
      setSelectedNode(null);
      setShowAddMenu(false);
    }
  }, []);

  const onNodeDoubleClick = useCallback((event, node) => {
    event.stopPropagation();
    event.preventDefault();
    setSelectedNode(node);
  }, []);

  const handleAddNode = (type, position) => {
    // Join nodes are PRO-only - not available in Free version
    if (type === 'join') {
      return; // Do not allow Join nodes in Free version
    }
    // Free version: only one Source node per query
    if (type === 'source' && nodes.some(n => n.type === 'source')) {
      return;
    }

    const newNodeId = `${type}-${Date.now()}`;
    const defaultData = {
      source: { sourceType: 'post_type', postType: 'post', userRole: '', commentPostType: '', commentStatus: 'approve', label: 'Source' },
      filter: {
        label: 'Filter',
        relation: 'AND',
        conditions: [{ field: '', operator: '=', value: '', valueType: 'CHAR' }],
      },
      sort: { field: 'date', direction: 'DESC', label: 'Sort' },
      inclusionExclusion: { postIn: '', postNotIn: '', authorIn: '', authorNotIn: '', ignoreStickyPosts: true, label: 'Include/Exclude' },
      logic: { relation: 'AND', label: 'Logic' },
      target: {
        postsPerPage: 10,
        orderBy: 'date',
        order: 'DESC',
        label: 'Query Output',
      },
    };

    const newNode = {
      id: newNodeId,
      type,
      data: defaultData[type] || { label: type },
      position: position || { x: 300, y: 200 },
    };

    setNodes((nds) => [...nds, newNode]);
    setShowAddMenu(false);
  };

  const handleContextMenu = useCallback((event) => {
    event.preventDefault();
    setAddMenuPosition({ x: event.clientX, y: event.clientY });
    setShowAddMenu(true);
  }, []);

  const handleUpdateNode = useCallback((nodeId, newData) => {
    setNodes((nds) =>
      nds.map((node) =>
        node.id === nodeId ? { ...node, data: { ...node.data, ...newData } } : node
      )
    );
  }, [setNodes]);

  const handleDeleteNode = useCallback((nodeId) => {
    setNodes((nds) => nds.filter((node) => node.id !== nodeId));
    setEdges((eds) => eds.filter((edge) => edge.source !== nodeId && edge.target !== nodeId));
    if (selectedNode?.id === nodeId) {
      setSelectedNode(null);
    }
  }, [setNodes, setEdges, selectedNode]);

  // Update sort order numbers when sort nodes or edges change.
  React.useEffect(() => {
    // Find all sort nodes connected to target (including chained Sort nodes).
    const targetNode = nodes.find(n => n.type === 'target');
    if (!targetNode) return;

    // Traverse backwards from Target to find all Sort nodes in the chain.
    // This handles both direct connections (Sort → Target) and chained connections (Sort → Sort → Target).
    const findSortNodesInChain = (targetId, visited = new Set()) => {
      const sortNodesInOrder = [];
      
      // Find all edges that connect TO this target
      const incomingEdges = edges.filter(e => e.target === targetId);
      
      for (const edge of incomingEdges) {
        const sourceNode = nodes.find(n => n.id === edge.source);
        
        if (sourceNode && sourceNode.type === 'sort') {
          // Found a Sort node connected to this target
          // Recursively find Sort nodes connected to this Sort node
          if (!visited.has(sourceNode.id)) {
            visited.add(sourceNode.id);
            const previousSortNodes = findSortNodesInChain(sourceNode.id, visited);
            // Add previous Sort nodes first (they come before this one)
            sortNodesInOrder.push(...previousSortNodes);
            // Then add this Sort node
            sortNodesInOrder.push(sourceNode);
          }
        }
      }
      
      return sortNodesInOrder;
    };

    // Get all Sort nodes in order (first in chain = index 0, last = highest index)
    const sortNodesInOrder = findSortNodesInChain(targetNode.id);

    // Update sort order on sort nodes.
    setNodes((nds) =>
      nds.map((node) => {
        if (node.type === 'sort') {
          const sortIndex = sortNodesInOrder.findIndex(sn => sn.id === node.id);
          return {
            ...node,
            data: {
              ...node.data,
              sortOrder: sortIndex >= 0 ? sortIndex + 1 : null,
            },
          };
        }
        return node;
      })
    );
  }, [edges, nodes.length]);

  // Create node types with delete and update handlers
  const nodeTypes = React.useMemo(() => ({
    source: (props) => React.createElement(SourceNode, { ...props, onDelete: handleDeleteNode }),
    filter: (props) => React.createElement(FilterNode, { ...props, onDelete: handleDeleteNode }),
    sort: (props) => React.createElement(SortNode, { ...props, onDelete: handleDeleteNode }),
    inclusionExclusion: (props) => React.createElement(InclusionExclusionNode, { ...props, onDelete: handleDeleteNode }),
    logic: (props) => React.createElement(LogicNode, { ...props, onDelete: handleDeleteNode, onUpdate: handleUpdateNode }),
    target: TargetNode,
  }), [handleDeleteNode, handleUpdateNode]);

  const handleSave = () => {
    // Validate graph.
    const validation = validateGraph(nodes, edges);
    
    if (!validation.valid) {
      setValidationErrors(validation.errors);
      // Show toast/alert with better formatting.
      const errorMessage = 'Please fix the following issues:\n\n' + validation.errors.join('\n');
      alert(errorMessage);
      return;
    }

    setValidationErrors([]);

    const persistedNodes = stripNeedsValidationFromNodes(nodes);
    const { schema } = transformToSchema(persistedNodes, edges);
    const graphState = JSON.stringify({ nodes: persistedNodes, edges });
    const logicJson = JSON.stringify(schema);
    onSave({ graphState, logicJson });
  };

  const handleSaveAs = () => {
    // Validate first.
    const validation = validateGraph(nodes, edges);
    if (!validation.valid) {
      const errorMessage = 'Please fix the following issues:\n\n' + validation.errors.join('\n');
      alert(errorMessage);
      return;
    }

    // Prompt for name.
    const queryName = prompt('Enter a name for this query:');
    if (!queryName || queryName.trim() === '') {
      return;
    }

    const persistedNodes = stripNeedsValidationFromNodes(nodes);
    const { schema } = transformToSchema(persistedNodes, edges);
    const graphState = JSON.stringify({ nodes: persistedNodes, edges });
    const logicJson = JSON.stringify(schema);

    // Get display settings from widget (we'll need to pass this from parent).
    // For now, save query structure.
    const queryData = {
      name: queryName.trim(),
      date: new Date().toISOString(),
      graphState,
      logicJson,
      // displaySettings: {} // Will be added when we have access to widget settings
    };

    // Save via AJAX. Use only the URL and nonce from wp_localize_script (QueryForgeConfig).
    const ajaxUrl = window.QueryForgeConfig?.ajaxUrl;
    const nonce = window.QueryForgeConfig?.nonce || '';
    if (!ajaxUrl) {
      alert('Error: Query Forge configuration is missing. Please refresh the page.');
      return;
    }
    fetch(ajaxUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        action: 'query_forge_save_query',
        nonce,
        query_data: JSON.stringify(queryData),
      }),
    })
      .then(response => response.json())
      .then(data => {
        if (data.success) {
          alert('Query saved successfully!');
        } else {
          alert('Error saving query: ' + (data.data?.message || 'Unknown error'));
        }
      })
      .catch(error => {
        // Error handling is done via alert in the catch block
        alert('Error saving query. Please try again.');
      });
  };

  const handleImport = () => {
    const ajaxUrl = window.QueryForgeConfig?.ajaxUrl;
    const nonce = window.QueryForgeConfig?.nonce || '';
    if (!ajaxUrl) {
      alert('Error: Query Forge configuration is missing. Please refresh the page.');
      return;
    }
    fetch(ajaxUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        action: 'query_forge_get_saved_queries',
        nonce,
      }),
    })
      .then(response => response.json())
      .then(data => {
        if (data.success && data.data.queries) {
          // Convert object to array for easier iteration
          const queriesArray = Object.values(data.data.queries);
          setSavedQueries(queriesArray);
          setShowImportPanel(true);
        } else {
          alert('No saved queries found.');
        }
      })
      .catch(error => {
        alert('Error loading saved queries.');
      });
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.85)',
        zIndex: 99999,
        display: 'flex',
      }}
    >
      <div
        style={{
          width: '95%',
          height: '95%',
          margin: 'auto',
          background: '#1e1e1e',
          borderRadius: '8px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          color: '#fff',
          position: 'relative',
        }}
        onContextMenu={handleContextMenu}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px',
            borderBottom: '1px solid #333',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h3
            style={{
              margin: 0,
              display: 'flex',
              alignItems: 'baseline',
              flexWrap: 'wrap',
              gap: '0.35em',
              fontWeight: 600,
            }}
          >
            <span>{__('Query Forge Free', 'query-forge')}</span>
            {typeof window !== 'undefined' && window.QueryForgeConfig?.version && (
              <span
                style={{
                  fontWeight: 'normal',
                  fontSize: '0.92em',
                  color: 'rgba(255,255,255,0.88)',
                }}
              >
                {sprintf(
                  __('(version %s)', 'query-forge'),
                  window.QueryForgeConfig.version
                )}
              </span>
            )}
          </h3>
          <div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                const hasSource = nodes.some((n) => n.type === 'source');
                if (hasSource) {
                  setProFeatureModal({
                    title: 'Multiple Sources — Pro Feature',
                    body:
                      'Combine posts, users, comments, SQL tables, and REST API sources into a single merged query. Available in Query Forge Pro. Pro also includes Field Mapping — map any data field from users, SQL tables, or REST APIs directly to your card layout without writing code.',
                    ctaLabel: 'See Pro Features',
                    ctaUrl: QF_PRO_PRICING_URL,
                  });
                  return;
                }
                handleAddNode('source', {
                  x: 200 + nodes.filter((n) => n.type === 'source').length * 50,
                  y: 150 + nodes.filter((n) => n.type === 'source').length * 100,
                });
              }}
              style={{
                marginRight: '10px',
                background: nodes.some((n) => n.type === 'source') ? '#1a202c' : '#2d3748',
                border: '1px solid #444',
                color: nodes.some((n) => n.type === 'source') ? '#718096' : '#fff',
                padding: '8px 15px',
                borderRadius: '4px',
                cursor: 'pointer',
                opacity: nodes.some((n) => n.type === 'source') ? 0.7 : 1,
              }}
              title={
                nodes.some((n) => n.type === 'source')
                  ? 'Multiple sources are available in Query Forge Pro.'
                  : 'Add Source node'
              }
            >
              + Source
            </button>
            <button
              onClick={() => handleAddNode('filter', { x: 400, y: 150 })}
              style={{
                marginRight: '10px',
                background: '#2d3748',
                border: '1px solid #444',
                color: '#fff',
                padding: '8px 15px',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              + Filter
            </button>
            <button
              onClick={() => handleAddNode('sort', { x: 450, y: 150 })}
              style={{
                marginRight: '10px',
                background: '#2d3748',
                border: '1px solid #444',
                color: '#fff',
                padding: '8px 15px',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              + Sort
            </button>
            <button
              onClick={() => handleAddNode('inclusionExclusion', { x: 475, y: 150 })}
              style={{
                marginRight: '10px',
                background: '#2d3748',
                border: '1px solid #444',
                color: '#fff',
                padding: '8px 15px',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              + Include/Exclude
            </button>
            <button
              onClick={() => handleAddNode('logic', { x: 525, y: 150 })}
              style={{
                marginRight: '10px',
                background: '#2d3748',
                border: '1px solid #444',
                color: '#fff',
                padding: '8px 15px',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              + Logic
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setProFeatureModal({
                  title: 'Join Node — Pro Feature',
                  body:
                    'Join nodes let you connect database tables to filter posts by related data without writing a single SQL query. Available in Query Forge Pro.',
                  ctaLabel: 'See Pro Features',
                  ctaUrl: QF_PRO_PRICING_URL,
                });
              }}
              style={{
                marginRight: '10px',
                background: '#2d3748',
                border: '1px solid #444',
                color: '#fff',
                padding: '8px 15px',
                borderRadius: '4px',
                cursor: 'not-allowed',
                opacity: 0.55,
              }}
              title="Join nodes — Query Forge Pro"
            >
              + Join 🔒
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setProFeatureModal({
                  title: 'Preview Node — Pro Feature',
                  body:
                    'Drop a Preview node onto the canvas and see live post titles, IDs, and result counts updating in real time as you build. No saving, no reloading. Available in Query Forge Pro.',
                  ctaLabel: 'See Pro Features',
                  ctaUrl: QF_PRO_PRICING_URL,
                });
              }}
              style={{
                marginRight: '10px',
                background: '#2d3748',
                border: '1px solid #444',
                color: '#fff',
                padding: '8px 15px',
                borderRadius: '4px',
                cursor: 'not-allowed',
                opacity: 0.55,
              }}
              title="Preview node — Query Forge Pro"
            >
              + Preview 🔒
            </button>
            <button
              onClick={handleImport}
              style={{
                marginRight: '10px',
                background: '#2d3748',
                border: '1px solid #444',
                color: '#fff',
                padding: '8px 15px',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Import
            </button>
            <button
              onClick={handleSaveAs}
              style={{
                marginRight: '10px',
                background: '#2d3748',
                border: '1px solid #444',
                color: '#fff',
                padding: '8px 15px',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Save As
            </button>
            <button
              onClick={onClose}
              style={{
                marginRight: '10px',
                background: 'transparent',
                border: '1px solid #444',
                color: '#fff',
                padding: '8px 15px',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              style={{
                background: '#5c4bde',
                color: '#fff',
                padding: '8px 20px',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Save Logic
            </button>
          </div>
        </div>

        {/* Canvas */}
        <div style={{ flex: 1, position: 'relative' }}>
          {showLegacyMigrationOverlay && (
            <div
              role="status"
              style={{
                position: 'absolute',
                left: '50%',
                top: '16px',
                transform: 'translateX(-50%)',
                zIndex: 40,
                width: 'min(520px, calc(100% - 32px))',
                maxWidth: '520px',
                padding: '16px 18px',
                borderRadius: '10px',
                border: '1px solid #d69e2e',
                background: '#744210',
                color: '#fff',
                fontSize: '13px',
                boxShadow: '0 12px 40px rgba(0,0,0,0.45)',
                pointerEvents: 'auto',
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: '8px', fontSize: '14px' }}>
                {__('Legacy Filter Nodes Detected', 'query-forge')}
              </div>
              <div style={{ lineHeight: 1.55, marginBottom: '14px' }}>
                {__(
                  'Steps: 1) Create Backup if you want a snapshot in Saved Queries 2) Convert Legacy Filters 3) Save Logic.',
                  'query-forge'
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => {
                    handleCreateBackup();
                  }}
                  style={{
                    background: '#2d3748',
                    color: '#fff',
                    border: '1px solid #4a5568',
                    borderRadius: '6px',
                    padding: '8px 16px',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  {__('Create Backup', 'query-forge')}
                </button>
                <button
                  type="button"
                  onClick={() => handleConvertLegacyFilters()}
                  style={{
                    background: '#2d3748',
                    color: '#fff',
                    border: '1px solid #4a5568',
                    borderRadius: '6px',
                    padding: '8px 16px',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  {__('Convert Legacy Filters', 'query-forge')}
                </button>
                <button
                  type="button"
                  onClick={handleDeferLegacyMigration}
                  style={{
                    background: 'transparent',
                    color: '#fefcbf',
                    border: '1px solid rgba(254,252,191,0.5)',
                    borderRadius: '6px',
                    padding: '8px 14px',
                    cursor: 'pointer',
                    fontSize: '12px',
                  }}
                >
                  {__('Not now', 'query-forge')}
                </button>
              </div>
              {typeof window !== 'undefined' && window.QueryForgeConfig?.legacyFilterSunsetNote ? (
                <div style={{ marginTop: '12px', fontSize: '11px', opacity: 0.92, lineHeight: 1.45 }}>
                  {window.QueryForgeConfig.legacyFilterSunsetNote}
                </div>
              ) : null}
            </div>
          )}

          <ReactFlow
            nodes={displayNodes}
            edges={displayEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            onNodeDoubleClick={onNodeDoubleClick}
            nodeTypes={nodeTypes}
            fitView
            deleteKeyCode={['Delete', 'Backspace']}
            onNodesDelete={(nodesToDelete) => {
              nodesToDelete.forEach((node) => {
                handleDeleteNode(node.id);
              });
            }}
            preventScrolling={false}
          >
            <Background color="#333" gap={16} />
            <Controls />
            <MiniMap />
          </ReactFlow>

          {/* Node Settings Panel */}
          {selectedNode && (
            <NodeSettingsPanel
              node={selectedNode}
              onUpdate={handleUpdateNode}
              onClose={() => setSelectedNode(null)}
              sourceNodes={nodes.filter(n => n.type === 'source')}
              currentLogicJson={JSON.stringify(transformResult.schema)}
            />
          )}

          {/* Import Panel */}
          {showImportPanel && (
            <div
              style={{
                position: 'absolute',
                right: '20px',
                top: '20px',
                width: '400px',
                maxHeight: '80vh',
                background: '#1e1e1e',
                border: '1px solid #333',
                borderRadius: '8px',
                padding: '20px',
                color: '#fff',
                zIndex: 1000,
                overflowY: 'auto',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
                <h3 style={{ margin: 0 }}>Import Saved Query</h3>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowImportPanel(false);
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#fff',
                    cursor: 'pointer',
                    fontSize: '20px',
                    lineHeight: '1',
                    padding: '0',
                    width: '24px',
                    height: '24px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  title="Close"
                >
                  ×
                </button>
              </div>
              {!savedQueries || savedQueries.length === 0 ? (
                <p>No saved queries found.</p>
              ) : (
                <div>
                  {savedQueries.map((query) => (
                    <div
                      key={query.id}
                      style={{
                        padding: '15px',
                        marginBottom: '10px',
                        background: '#2d3748',
                        borderRadius: '4px',
                        border: '1px solid #444',
                      }}
                    >
                      <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>{query.name}</div>
                      <div style={{ fontSize: '12px', color: '#999', marginBottom: '10px' }}>
                        {new Date(query.date).toLocaleDateString()}
                      </div>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button
                          onClick={() => {
                            // Import query.
                            try {
                              // Get graphState and logicJson from saved query.
                              const graphState = query.graphState || '';
                              const logicJson = query.logicJson || '';

                              if (!graphState && !logicJson) {
                                alert('Error: Saved query has no data to import.');
                                return;
                              }

                              // Import uses graphState only; logicJson is ignored so the canvas rebuilds schema from nodes/edges.
                              let graphData = null;
                              if (graphState) {
                                try {
                                  graphData = typeof graphState === 'string' ? JSON.parse(graphState) : graphState;
                                } catch (e) {
                                  // Silently handle parse errors
                                }
                              }

                              // NOTE: We do NOT call onSave here - user must click "Save Logic" to persist changes.
                              if (graphData && graphData.nodes && graphData.edges) {
                                const withCpt = resolveFirstCptPlaceholder(graphData.nodes);
                                setLegacyMigrationOverlayDismissed(false);
                                setNodes(withCpt);
                                setEdges(graphData.edges);
                              }
                              
                              setShowImportPanel(false);
                              alert('Query imported successfully! Click "Save Logic" to apply changes.');
                            } catch (e) {
                              alert('Error importing query: ' + (e.message || 'Unknown error'));
                            }
                          }}
                          style={{
                            flex: 1,
                            padding: '8px',
                            background: '#5c4bde',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                          }}
                        >
                          Import
                        </button>
                        <button
                          onClick={() => {
                            if (confirm('Delete this saved query?')) {
                              const ajaxUrl = window.QueryForgeConfig?.ajaxUrl;
                              const nonce = window.QueryForgeConfig?.nonce || '';
                              if (!ajaxUrl) {
                                alert('Error: Query Forge configuration is missing. Please refresh the page.');
                                return;
                              }
                              fetch(ajaxUrl, {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/x-www-form-urlencoded',
                                },
                                body: new URLSearchParams({
                                  action: 'query_forge_delete_query',
                                  nonce,
                                  query_id: query.id,
                                }),
                              })
                                .then(response => response.json())
                                .then(data => {
                                  if (data.success) {
                                    setSavedQueries(savedQueries.filter(q => q.id !== query.id));
                                  } else {
                                    alert('Error deleting query.');
                                  }
                                });
                            }
                          }}
                          style={{
                            padding: '8px 15px',
                            background: '#e53e3e',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Context Menu */}
          {showAddMenu && (
            <div
              style={{
                position: 'fixed',
                left: addMenuPosition.x,
                top: addMenuPosition.y,
                background: '#2d3748',
                border: '1px solid #444',
                borderRadius: '4px',
                padding: '10px',
                zIndex: 10000,
              }}
            >
              <button
                onClick={() => {
                  if (!nodes.some(n => n.type === 'source')) {
                    handleAddNode('source', { x: addMenuPosition.x - 400, y: addMenuPosition.y - 200 });
                  }
                }}
                style={{
                  display: 'block',
                  width: '100%',
                  padding: '8px',
                  background: 'transparent',
                  border: 'none',
                  color: nodes.some(n => n.type === 'source') ? '#718096' : '#fff',
                  cursor: nodes.some(n => n.type === 'source') ? 'not-allowed' : 'pointer',
                  textAlign: 'left',
                  opacity: nodes.some(n => n.type === 'source') ? 0.7 : 1,
                }}
                title={nodes.some(n => n.type === 'source') ? 'One source per query in the free version. Need more? Go Pro.' : 'Add Source node'}
              >
                Add Source Node
              </button>
              <button
                onClick={() => handleAddNode('filter', { x: addMenuPosition.x - 400, y: addMenuPosition.y - 200 })}
                style={{
                  display: 'block',
                  width: '100%',
                  padding: '8px',
                  background: 'transparent',
                  border: 'none',
                  color: '#fff',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                Add Filter Node
              </button>
              <button
                onClick={() => handleAddNode('sort', { x: addMenuPosition.x - 400, y: addMenuPosition.y - 200 })}
                style={{
                  display: 'block',
                  width: '100%',
                  padding: '8px',
                  background: 'transparent',
                  border: 'none',
                  color: '#fff',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                Add Sort Node
              </button>
              <button
                onClick={() => handleAddNode('inclusionExclusion', { x: addMenuPosition.x - 400, y: addMenuPosition.y - 200 })}
                style={{
                  display: 'block',
                  width: '100%',
                  padding: '8px',
                  background: 'transparent',
                  border: 'none',
                  color: '#fff',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                Add Include/Exclude Node
              </button>
              <button
                onClick={() => handleAddNode('logic', { x: addMenuPosition.x - 400, y: addMenuPosition.y - 200 })}
                style={{
                  display: 'block',
                  width: '100%',
                  padding: '8px',
                  background: 'transparent',
                  border: 'none',
                  color: '#fff',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                Add Logic Node
              </button>
            </div>
          )}
        </div>
        
        {/* Rotating Pro upsell banner */}
        <div
          style={{
            flexShrink: 0,
            minHeight: '40px',
            padding: '0 16px',
            borderTop: '1px solid #333',
            background: '#3c3489',
            zIndex: 10045,
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
            width: '100%',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              maxWidth: '90%',
              margin: '0 auto',
              boxSizing: 'border-box',
              columnGap: '12px',
              rowGap: '8px',
            }}
          >
            <span
              title={proBannerPick.message}
              style={{
                flex: '0 1 auto',
                maxWidth: '100%',
                textAlign: 'center',
                color: proBannerPick.variant === 'founders' ? '#FFD700' : '#f0f0f0',
                fontSize: '16px',
                lineHeight: 1.35,
              }}
            >
              {proBannerPick.message}
            </span>
            <span
              style={{
                fontWeight: 700,
                color: '#FFD700',
                flexShrink: 0,
                whiteSpace: 'nowrap',
                fontSize: '16px',
                maxWidth: 'fit-content',
              }}
            >
              {`\u00A0> ${proBannerPick.feature}`}
            </span>
            <a
              href={proBannerPick.href}
              target="_blank"
              rel="noopener noreferrer"
              onMouseEnter={() => setProBannerCtaHover(true)}
              onMouseLeave={() => setProBannerCtaHover(false)}
              style={{
                flexShrink: 0,
                whiteSpace: 'nowrap',
                background: proBannerCtaHover ? '#e67e22' : '#1a6fd4',
                color: '#FFD700',
                padding: '7px 14px',
                borderRadius: '5px',
                fontWeight: 700,
                fontSize: '13px',
                textDecoration: 'none',
                boxShadow: proBannerCtaHover ? '0 1px 0 #b8570f' : '0 3px 0 #14529e',
                transform: proBannerCtaHover ? 'translateY(2px)' : 'translateY(0)',
                transition: 'all 0.15s ease',
              }}
            >
              {proBannerPick.ctaLabel}
            </a>
          </div>
        </div>
      </div>
      
      {/* Upsell Modal */}
      <UpsellModal
        isOpen={upsellModal.isOpen}
        onClose={() => setUpsellModal({ isOpen: false, featureName: '', description: '' })}
        featureName={upsellModal.featureName}
        description={upsellModal.description}
      />
      {proFeatureModal && (
        <QfProFeatureModal
          title={proFeatureModal.title}
          body={proFeatureModal.body}
          ctaLabel={proFeatureModal.ctaLabel}
          ctaUrl={proFeatureModal.ctaUrl}
          onClose={dismissProFeatureModal}
        />
      )}

      {showOnboarding && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qf-onboarding-title"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100000,
            backgroundColor: 'rgba(26, 32, 44, 0.92)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
          }}
        >
          <div
            style={{
              background: '#fff',
              color: '#1a202c',
              borderRadius: '8px',
              maxWidth: '640px',
              width: '100%',
              padding: '28px',
              boxShadow: '0 8px 32px rgba(0,0,0,0.35)',
            }}
          >
            <h2 id="qf-onboarding-title" style={{ marginTop: 0, marginBottom: '16px', fontSize: '1.35rem' }}>
              {__('Build Your First Query', 'query-forge')}
            </h2>
            <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, marginBottom: '16px' }}>
              <iframe
                title={__('Build Your First Query — Query Forge walkthrough', 'query-forge')}
                width="560"
                height="315"
                src="https://www.youtube.com/embed/LXRdUDTOogA"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  border: 0,
                }}
                allowFullScreen
              />
            </div>
            <p style={{ marginBottom: '20px', fontSize: '14px', lineHeight: 1.5 }}>
              {__(
                'Your 4 starter queries are ready — find them under Import on the canvas.',
                'query-forge'
              )}
            </p>
            <button
              type="button"
              onClick={() => completeOnboarding()}
              style={{
                background: '#5c4bde',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                padding: '10px 22px',
                fontSize: '15px',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              {__('Got it', 'query-forge')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default QueryBuilderModal;
