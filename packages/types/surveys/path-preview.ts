import type {
  TSurveyBlock,
  TSurveyBlockLogic,
  TSurveyBlockLogicAction,
} from "@formbricks/types/surveys/blocks";
import type { TSurveyElement } from "@formbricks/types/surveys/elements";
import type { TConditionGroup, TSingleCondition } from "@formbricks/types/surveys/logic";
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

export type TAnswerValueType = string | number | string[];

export interface TAnswerChoice {
  elementId: string;
  choiceId?: string;
  choiceLabel?: string;
  value?: TAnswerValueType;
}

export interface TAnswerCombination {
  id: string;
  choices: TAnswerChoice[];
  description: string;
}

export interface TConditionAnalysis {
  conditionId: string;
  elementId: string;
  operator: string;
  possibleChoiceIds?: string[];
  possibleValues?: TAnswerValueType[];
  description: string;
}

export interface TLogicAnalysis {
  logicIndex: number;
  targetId: string;
  conditionAnalyses: TConditionAnalysis[];
  connector: "and" | "or";
  triggeringCombinations: TAnswerCombination[];
  description: string;
}

export interface TPathBranch {
  branchId: string;
  answerChoices: TAnswerChoice[];
  description: string;
  logicIndex: number | -1;
  logicDescription?: string;
  path: TPathNode[];
  issues: TPathIssue[];
  reachesEnding: boolean;
  endingId?: string;
}

export interface TAnswerLevelPathPreviewResult {
  blockId: string;
  elementId: string;
  branches: TPathBranch[];
  allIssues: TPathIssue[];
  hasCycles: boolean;
  hasInvalidJumps: boolean;
  logicAnalyses: TLogicAnalysis[];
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

const getElementById = (survey: TSurvey, elementId: string): TSurveyElement | undefined => {
  for (const block of survey.blocks) {
    const element = block.elements.find((e) => e.id === elementId);
    if (element) return element;
  }
  return undefined;
};

const getChoiceLabel = (element: TSurveyElement, choiceId: string, languageCode: string = "default"): string => {
  if (element.type !== "multipleChoiceSingle" && element.type !== "multipleChoiceMulti") {
    return choiceId;
  }

  const choice = element.choices.find((c) => c.id === choiceId);
  if (!choice) return choiceId;

  const label = choice.label[languageCode as keyof typeof choice.label] || choice.label.default;
  return typeof label === "string" ? label : choiceId;
};

const analyzeSingleCondition = (
  survey: TSurvey,
  condition: TSingleCondition,
  languageCode: string = "default"
): TConditionAnalysis | null => {
  const { leftOperand, operator, rightOperand } = condition;

  if (leftOperand.type !== "element") {
    return null;
  }

  const elementId = leftOperand.value;
  const element = getElementById(survey, elementId);

  if (!element) {
    return {
      conditionId: condition.id,
      elementId,
      operator,
      description: `Element "${elementId}" not found`,
    };
  }

  let possibleChoiceIds: string[] | undefined;
  let possibleValues: TAnswerValueType[] | undefined;
  let description = "";

  if (
    (element.type === "multipleChoiceSingle" || element.type === "multipleChoiceMulti") &&
    rightOperand?.type === "static"
  ) {
    const rightValue = rightOperand.value;

    switch (operator) {
      case "equals":
        if (typeof rightValue === "string") {
          possibleChoiceIds = [rightValue];
          const label = getChoiceLabel(element, rightValue, languageCode);
          description = `equals "${label}"`;
        }
        break;

      case "doesNotEqual":
        if (typeof rightValue === "string") {
          possibleChoiceIds = element.choices
            .map((c) => c.id)
            .filter((id) => id !== rightValue && id !== "other");
          const label = getChoiceLabel(element, rightValue, languageCode);
          description = `does not equal "${label}"`;
        }
        break;

      case "equalsOneOf":
      case "isAnyOf":
        if (Array.isArray(rightValue)) {
          possibleChoiceIds = rightValue;
          const labels = rightValue.map((id) => getChoiceLabel(element, id, languageCode)).join('", "');
          description = `equals one of "${labels}"`;
        }
        break;

      case "includesOneOf":
        if (Array.isArray(rightValue)) {
          possibleChoiceIds = rightValue;
          const labels = rightValue.map((id) => getChoiceLabel(element, id, languageCode)).join('", "');
          description = `includes one of "${labels}"`;
        }
        break;

      case "includesAllOf":
        if (Array.isArray(rightValue)) {
          possibleChoiceIds = rightValue;
          possibleValues = [rightValue];
          const labels = rightValue.map((id) => getChoiceLabel(element, id, languageCode)).join('", "');
          description = `includes all of "${labels}"`;
        }
        break;

      case "doesNotIncludeOneOf":
        if (Array.isArray(rightValue)) {
          possibleChoiceIds = element.choices
            .map((c) => c.id)
            .filter((id) => !rightValue.includes(id) && id !== "other");
          const labels = rightValue.map((id) => getChoiceLabel(element, id, languageCode)).join('", "');
          description = `does not include one of "${labels}"`;
        }
        break;

      case "isSubmitted":
        possibleChoiceIds = element.choices.map((c) => c.id).filter((id) => id !== "other");
        description = "is submitted";
        break;

      case "isSkipped":
        possibleValues = [""];
        description = "is skipped";
        break;

      default:
        description = `${operator}`;
    }
  } else if (element.type === "openText" && rightOperand?.type === "static") {
    const rightValue = rightOperand.value;
    possibleValues = [typeof rightValue === "string" ? rightValue : String(rightValue)];
    description = `${operator} "${rightValue}"`;
  } else {
    description = `${operator}`;
  }

  return {
    conditionId: condition.id,
    elementId,
    operator,
    possibleChoiceIds,
    possibleValues,
    description,
  };
};

const analyzeConditionGroup = (
  survey: TSurvey,
  group: TConditionGroup,
  languageCode: string = "default"
): { analyses: TConditionAnalysis[]; connector: "and" | "or" } => {
  const analyses: TConditionAnalysis[] = [];

  group.conditions.forEach((condition) => {
    if ("connector" in condition) {
      const nestedResult = analyzeConditionGroup(survey, condition as TConditionGroup, languageCode);
      analyses.push(...nestedResult.analyses);
    } else {
      const analysis = analyzeSingleCondition(survey, condition as TSingleCondition, languageCode);
      if (analysis) {
        analyses.push(analysis);
      }
    }
  });

  return { analyses, connector: group.connector };
};

export const analyzeLogicRule = (
  survey: TSurvey,
  blockId: string,
  logicIndex: number,
  languageCode: string = "default"
): TLogicAnalysis | null => {
  const block = getBlockById(survey.blocks, blockId);
  if (!block || !block.logic || logicIndex < 0 || logicIndex >= block.logic.length) {
    return null;
  }

  const logicItem = block.logic[logicIndex];
  const jumpTargets = findJumpToBlockActions(logicItem.actions);

  if (jumpTargets.length === 0) {
    return null;
  }

  const targetId = jumpTargets[0];
  const { analyses, connector } = analyzeConditionGroup(survey, logicItem.conditions, languageCode);

  const descriptions = analyses.map((a) => a.description);
  const description =
    descriptions.length > 0
      ? descriptions.join(connector === "and" ? " and " : " or ")
      : "Always true";

  const elementAnalyses = analyses.filter((a) => a.possibleChoiceIds && a.possibleChoiceIds.length > 0);

  let triggeringCombinations: TAnswerCombination[] = [];

  if (elementAnalyses.length > 0) {
    triggeringCombinations = generateAnswerCombinationsForLogic(elementAnalyses, connector, languageCode);
  } else {
    triggeringCombinations = [
      {
        id: `logic-${logicIndex}-default`,
        choices: [],
        description: "No specific answer selection",
      },
    ];
  }

  return {
    logicIndex,
    targetId,
    conditionAnalyses: analyses,
    connector,
    triggeringCombinations,
    description,
  };
};

const generateAnswerCombinationsForLogic = (
  elementAnalyses: TConditionAnalysis[],
  connector: "and" | "or",
  languageCode: string = "default"
): TAnswerCombination[] => {
  if (elementAnalyses.length === 0) {
    return [];
  }

  if (connector === "or") {
    const combinations: TAnswerCombination[] = [];
    elementAnalyses.forEach((analysis, analysisIndex) => {
      if (analysis.possibleChoiceIds) {
        analysis.possibleChoiceIds.forEach((choiceId) => {
          combinations.push({
            id: `or-${analysisIndex}-${choiceId}`,
            choices: [
              {
                elementId: analysis.elementId,
                choiceId,
                choiceLabel: `Choice ${choiceId}`,
              },
            ],
            description: `Selects option ${choiceId} for element ${analysis.elementId}`,
          });
        });
      }
    });
    return combinations;
  }

  const allChoiceSets = elementAnalyses.map((analysis) => {
    if (analysis.possibleChoiceIds) {
      return analysis.possibleChoiceIds.map((choiceId) => ({
        elementId: analysis.elementId,
        choiceId,
        choiceLabel: `Choice ${choiceId}`,
      }));
    }
    return [];
  });

  return cartesianProduct(allChoiceSets).map((choices, index) => ({
    id: `and-${index}`,
    choices,
    description: `Combination ${index + 1}`,
  }));
};

const cartesianProduct = <T>(arrays: T[][]): T[][] => {
  if (arrays.length === 0) return [];
  if (arrays.length === 1) return arrays[0].map((item) => [item]);

  const [first, ...rest] = arrays;
  const restProduct = cartesianProduct(rest);

  const result: T[][] = [];
  for (const item of first) {
    for (const combination of restProduct) {
      result.push([item, ...combination]);
    }
  }
  return result;
};

const generatePowerSet = <T>(items: T[]): T[][] => {
  const result: T[][] = [[]];

  for (const item of items) {
    const currentLength = result.length;
    for (let i = 0; i < currentLength; i++) {
      result.push([...result[i], item]);
    }
  }

  return result.filter((set) => set.length > 0);
};

export const generateAllAnswerCombinationsForElement = (
  survey: TSurvey,
  elementId: string,
  languageCode: string = "default"
): TAnswerCombination[] => {
  const element = getElementById(survey, elementId);
  if (!element) {
    return [];
  }

  if (element.type === "multipleChoiceMulti") {
    const choiceIds = element.choices.map((c) => c.id).filter((id) => id !== "other");
    const powerSet = generatePowerSet(choiceIds);

    return powerSet.map((choices, index) => {
      const labels = choices.map((id) => getChoiceLabel(element, id, languageCode)).join(", ");
      return {
        id: `multi-${index}`,
        choices: choices.map((choiceId) => ({
          elementId,
          choiceId,
          choiceLabel: getChoiceLabel(element, choiceId, languageCode),
        })),
        description: labels || "No selection",
      };
    });
  }

  if (element.type === "multipleChoiceSingle") {
    const choiceIds = element.choices.map((c) => c.id).filter((id) => id !== "other");

    return choiceIds.map((choiceId, index) => ({
      id: `single-${index}`,
      choices: [
        {
          elementId,
          choiceId,
          choiceLabel: getChoiceLabel(element, choiceId, languageCode),
        },
      ],
      description: getChoiceLabel(element, choiceId, languageCode),
    }));
  }

  return [];
};

const evaluateCombinationAgainstLogic = (
  combination: TAnswerCombination,
  logicAnalysis: TLogicAnalysis
): boolean => {
  if (logicAnalysis.connector === "or") {
    return logicAnalysis.conditionAnalyses.some((analysis) => {
      if (!analysis.possibleChoiceIds) return false;

      const selectedChoiceIds = combination.choices
        .filter((c) => c.elementId === analysis.elementId)
        .map((c) => c.choiceId)
        .filter(Boolean) as string[];

      return selectedChoiceIds.some((choiceId) => analysis.possibleChoiceIds?.includes(choiceId));
    });
  }

  return logicAnalysis.conditionAnalyses.every((analysis) => {
    if (!analysis.possibleChoiceIds) return true;

    const selectedChoiceIds = combination.choices
      .filter((c) => c.elementId === analysis.elementId)
      .map((c) => c.choiceId)
      .filter(Boolean) as string[];

    if (analysis.operator === "includesAllOf") {
      return analysis.possibleChoiceIds.every((id) => selectedChoiceIds.includes(id));
    }

    return selectedChoiceIds.some((choiceId) => analysis.possibleChoiceIds?.includes(choiceId));
  });
};

export const previewAllAnswerBranches = (
  survey: TSurvey,
  blockId: string,
  languageCode: string = "default"
): TAnswerLevelPathPreviewResult => {
  const block = getBlockById(survey.blocks, blockId);
  if (!block) {
    return {
      blockId,
      elementId: "",
      branches: [],
      allIssues: [],
      hasCycles: false,
      hasInvalidJumps: false,
      logicAnalyses: [],
    };
  }

  const elementId = block.elements.length > 0 ? block.elements[0].id : "";

  const logicAnalyses: TLogicAnalysis[] = [];

  if (block.logic && block.logic.length > 0) {
    block.logic.forEach((_, logicIndex) => {
      const analysis = analyzeLogicRule(survey, blockId, logicIndex, languageCode);
      if (analysis) {
        logicAnalyses.push(analysis);
      }
    });
  }

  const allCombinations = generateAllAnswerCombinationsForElement(survey, elementId, languageCode);
  const branches: TPathBranch[] = [];
  const allIssues: TPathIssue[] = [];
  let hasCycles = false;
  let hasInvalidJumps = false;

  const processedBranchKeys = new Set<string>();

  allCombinations.forEach((combination, comboIndex) => {
    let matchedLogicIndex: number | -1 = -1;
    let matchedLogicDescription: string | undefined;

    for (const logicAnalysis of logicAnalyses) {
      if (evaluateCombinationAgainstLogic(combination, logicAnalysis)) {
        matchedLogicIndex = logicAnalysis.logicIndex;
        matchedLogicDescription = logicAnalysis.description;
        break;
      }
    }

    const result = previewPathFromBlock(survey, blockId, matchedLogicIndex === -1 ? undefined : matchedLogicIndex);

    const branchKey = `${matchedLogicIndex}-${JSON.stringify(result.path)}`;

    if (processedBranchKeys.has(branchKey)) {
      return;
    }
    processedBranchKeys.add(branchKey);

    allIssues.push(...result.issues);
    if (result.issues.some((i) => i.type === "cycle")) {
      hasCycles = true;
    }
    if (result.issues.some((i) => i.type === "invalidJump" || i.type === "missingTarget")) {
      hasInvalidJumps = true;
    }

    branches.push({
      branchId: `branch-${comboIndex}`,
      answerChoices: combination.choices,
      description: combination.description,
      logicIndex: matchedLogicIndex,
      logicDescription: matchedLogicDescription,
      path: result.path,
      issues: result.issues,
      reachesEnding: result.reachesEnding,
      endingId: result.endingId,
    });
  });

  if (branches.length === 0 && block.logicFallback) {
    const fallbackResult = previewPathFromBlock(survey, blockId);
    allIssues.push(...fallbackResult.issues);
    if (fallbackResult.issues.some((i) => i.type === "cycle")) {
      hasCycles = true;
    }
    if (fallbackResult.issues.some((i) => i.type === "invalidJump" || i.type === "missingTarget")) {
      hasInvalidJumps = true;
    }

    branches.push({
      branchId: "branch-fallback",
      answerChoices: [],
      description: "Fallback (no logic matched)",
      logicIndex: -1,
      path: fallbackResult.path,
      issues: fallbackResult.issues,
      reachesEnding: fallbackResult.reachesEnding,
      endingId: fallbackResult.endingId,
    });
  }

  return {
    blockId,
    elementId,
    branches,
    allIssues,
    hasCycles,
    hasInvalidJumps,
    logicAnalyses,
  };
};
