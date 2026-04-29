import type {
  TSurveyBlock,
  TSurveyBlockLogic,
  TSurveyBlockLogicAction,
} from "@formbricks/types/surveys/blocks";
import type { TSurveyElement } from "@formbricks/types/surveys/elements";
import type { TSurvey, TSurveyEnding } from "@formbricks/types/surveys/types";

export type TPathNodeType = "block" | "element" | "ending";

export interface TPathNode {
  id: string;
  type: TPathNodeType;
  name?: string;
  elementType?: string;
  blockIndex?: number;
  elementIndex?: number;
}

export type TPathIssueType = "cycle" | "invalidJump" | "missingTarget";

export interface TPathIssue {
  type: TPathIssueType;
  message: string;
  sourceBlockId?: string;
  targetId?: string;
  path?: TPathNode[];
}

export interface TPathPreviewResult {
  path: TPathNode[];
  issues: TPathIssue[];
  reachesEnding: boolean;
  endingId?: string;
}

export interface TAllPathsPreviewResult {
  paths: TPathPreviewResult[];
  allIssues: TPathIssue[];
  hasCycles: boolean;
  hasInvalidJumps: boolean;
}

const findJumpToBlockActions = (actions: TSurveyBlockLogicAction[]): string[] => {
  return actions.filter((action) => action.objective === "jumpToBlock").map((action) => action.target);
};

const isValidBlockId = (blocks: TSurveyBlock[], blockId: string): boolean => {
  return blocks.some((block) => block.id === blockId);
};

const isValidEndingId = (endings: TSurveyEnding[], endingId: string): boolean => {
  return endings.some((ending) => ending.id === endingId);
};

const getBlockById = (blocks: TSurveyBlock[], blockId: string): TSurveyBlock | undefined => {
  return blocks.find((block) => block.id === blockId);
};

const getEndingById = (endings: TSurveyEnding[], endingId: string): TSurveyEnding | undefined => {
  return endings.find((ending) => ending.id === endingId);
};

const getNextBlockIndex = (blocks: TSurveyBlock[], currentBlockId: string): number => {
  const currentIndex = blocks.findIndex((block) => block.id === currentBlockId);
  return currentIndex + 1;
};

const createPathNodeFromBlock = (block: TSurveyBlock, blockIndex: number): TPathNode => ({
  id: block.id,
  type: "block",
  name: block.name,
  blockIndex,
});

const createPathNodeFromElement = (
  element: TSurveyElement,
  blockIndex: number,
  elementIndex: number
): TPathNode => ({
  id: element.id,
  type: "element",
  name: element.headline?.default || element.type,
  elementType: element.type,
  blockIndex,
  elementIndex,
});

const createPathNodeFromEnding = (ending: TSurveyEnding): TPathNode => {
  let name = "Ending";
  if (ending.type === "endScreen") {
    name = ending.headline?.default || "End Screen";
  } else if (ending.type === "redirectToUrl") {
    name = ending.label || "Redirect";
  }
  return {
    id: ending.id,
    type: "ending",
    name,
  };
};

interface IPathPreviewContext {
  blocks: TSurveyBlock[];
  endings: TSurveyEnding[];
  visitedBlocks: Set<string>;
  path: TPathNode[];
  issues: TPathIssue[];
}

const tracePathFromBlock = (
  context: IPathPreviewContext,
  blockId: string,
  logicIndex?: number
): TPathPreviewResult => {
  const { blocks, endings, visitedBlocks, path, issues } = context;

  if (visitedBlocks.has(blockId)) {
    const cycleIssue: TPathIssue = {
      type: "cycle",
      message: `Cycle detected: block "${blockId}" is visited more than once`,
      sourceBlockId: blockId,
      path: [...path],
    };
    return {
      path: [...path],
      issues: [...issues, cycleIssue],
      reachesEnding: false,
    };
  }

  const block = getBlockById(blocks, blockId);
  if (!block) {
    const invalidJumpIssue: TPathIssue = {
      type: "invalidJump",
      message: `Invalid jump target: block "${blockId}" does not exist`,
      targetId: blockId,
      path: [...path],
    };
    return {
      path: [...path],
      issues: [...issues, invalidJumpIssue],
      reachesEnding: false,
    };
  }

  const blockIndex = blocks.findIndex((b) => b.id === blockId);
  const newPath = [...path, createPathNodeFromBlock(block, blockIndex)];
  const newVisitedBlocks = new Set(visitedBlocks);
  newVisitedBlocks.add(blockId);

  block.elements.forEach((element, elementIndex) => {
    newPath.push(createPathNodeFromElement(element, blockIndex, elementIndex));
  });

  const newIssues = [...issues];

  let targetId: string | undefined;

  if (block.logic && block.logic.length > 0) {
    if (logicIndex !== undefined && logicIndex >= 0 && logicIndex < block.logic.length) {
      const logicItem = block.logic[logicIndex];
      const jumpTargets = findJumpToBlockActions(logicItem.actions);
      if (jumpTargets.length > 0) {
        targetId = jumpTargets[0];
      }
    } else {
      for (const logicItem of block.logic) {
        const jumpTargets = findJumpToBlockActions(logicItem.actions);
        if (jumpTargets.length > 0) {
          targetId = jumpTargets[0];
          break;
        }
      }
    }
  }

  if (!targetId && block.logicFallback) {
    targetId = block.logicFallback;
  }

  if (!targetId) {
    const nextBlockIndex = getNextBlockIndex(blocks, blockId);
    if (nextBlockIndex < blocks.length) {
      targetId = blocks[nextBlockIndex].id;
    }
  }

  if (!targetId) {
    return {
      path: newPath,
      issues: newIssues,
      reachesEnding: false,
    };
  }

  if (isValidBlockId(blocks, targetId)) {
    return tracePathFromBlock(
      {
        blocks,
        endings,
        visitedBlocks: newVisitedBlocks,
        path: newPath,
        issues: newIssues,
      },
      targetId
    );
  }

  if (isValidEndingId(endings, targetId)) {
    const ending = getEndingById(endings, targetId);
    if (ending) {
      newPath.push(createPathNodeFromEnding(ending));
    }
    return {
      path: newPath,
      issues: newIssues,
      reachesEnding: true,
      endingId: targetId,
    };
  }

  const missingTargetIssue: TPathIssue = {
    type: "missingTarget",
    message: `Jump target "${targetId}" is neither a valid block nor an ending`,
    targetId,
    sourceBlockId: blockId,
    path: newPath,
  };

  return {
    path: newPath,
    issues: [...newIssues, missingTargetIssue],
    reachesEnding: false,
  };
};

export const previewPathFromBlock = (
  survey: TSurvey,
  startBlockId: string,
  logicIndex?: number
): TPathPreviewResult => {
  const context: IPathPreviewContext = {
    blocks: survey.blocks,
    endings: survey.endings,
    visitedBlocks: new Set(),
    path: [],
    issues: [],
  };

  return tracePathFromBlock(context, startBlockId, logicIndex);
};

export const previewAllPaths = (survey: TSurvey): TAllPathsPreviewResult => {
  const paths: TPathPreviewResult[] = [];
  const allIssues: TPathIssue[] = [];
  let hasCycles = false;
  let hasInvalidJumps = false;

  if (survey.blocks.length === 0) {
    return {
      paths: [],
      allIssues: [],
      hasCycles: false,
      hasInvalidJumps: false,
    };
  }

  const traverseBlock = (blockId: string, visitedBlocks: Set<string>) => {
    if (visitedBlocks.has(blockId)) {
      return;
    }

    const block = getBlockById(survey.blocks, blockId);
    if (!block) return;

    const newVisitedBlocks = new Set(visitedBlocks);
    newVisitedBlocks.add(blockId);

    if (block.logic && block.logic.length > 0) {
      block.logic.forEach((logicItem, logicIndex) => {
        const jumpTargets = findJumpToBlockActions(logicItem.actions);
        if (jumpTargets.length > 0) {
          const result = previewPathFromBlock(survey, blockId, logicIndex);
          paths.push(result);
          allIssues.push(...result.issues);

          if (result.issues.some((i) => i.type === "cycle")) {
            hasCycles = true;
          }
          if (result.issues.some((i) => i.type === "invalidJump" || i.type === "missingTarget")) {
            hasInvalidJumps = true;
          }

          jumpTargets.forEach((targetId) => {
            if (isValidBlockId(survey.blocks, targetId)) {
              traverseBlock(targetId, newVisitedBlocks);
            }
          });
        }
      });
    }

    if (block.logicFallback) {
      const fallbackResult = previewPathFromBlock(survey, blockId);
      const hasFallbackPath = paths.some(
        (p) => JSON.stringify(p.path) === JSON.stringify(fallbackResult.path)
      );
      if (!hasFallbackPath) {
        paths.push(fallbackResult);
        allIssues.push(...fallbackResult.issues);

        if (fallbackResult.issues.some((i) => i.type === "cycle")) {
          hasCycles = true;
        }
        if (fallbackResult.issues.some((i) => i.type === "invalidJump" || i.type === "missingTarget")) {
          hasInvalidJumps = true;
        }
      }

      if (isValidBlockId(survey.blocks, block.logicFallback)) {
        traverseBlock(block.logicFallback, newVisitedBlocks);
      }
    }

    if (!block.logicFallback && (!block.logic || block.logic.length === 0)) {
      const nextBlockIndex = getNextBlockIndex(survey.blocks, blockId);
      if (nextBlockIndex < survey.blocks.length) {
        const defaultResult = previewPathFromBlock(survey, blockId);
        const hasDefaultPath = paths.some(
          (p) => JSON.stringify(p.path) === JSON.stringify(defaultResult.path)
        );
        if (!hasDefaultPath) {
          paths.push(defaultResult);
          allIssues.push(...defaultResult.issues);
        }

        traverseBlock(survey.blocks[nextBlockIndex].id, newVisitedBlocks);
      }
    }
  };

  traverseBlock(survey.blocks[0].id, new Set());

  return {
    paths,
    allIssues,
    hasCycles,
    hasInvalidJumps,
  };
};

export const validateSurveyPaths = (survey: TSurvey): TPathIssue[] => {
  const result = previewAllPaths(survey);
  return result.allIssues;
};

export const getLogicTargetsForBlock = (block: TSurveyBlock): { logicIndex: number; targetId: string }[] => {
  const targets: { logicIndex: number; targetId: string }[] = [];

  if (block.logic) {
    block.logic.forEach((logicItem, logicIndex) => {
      const jumpTargets = findJumpToBlockActions(logicItem.actions);
      jumpTargets.forEach((targetId) => {
        targets.push({ logicIndex, targetId });
      });
    });
  }

  if (block.logicFallback) {
    targets.push({ logicIndex: -1, targetId: block.logicFallback });
  }

  return targets;
};
