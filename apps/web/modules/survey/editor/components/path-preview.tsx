"use client";

import { AlertTriangle, ArrowRight, CheckCircle, RotateCcw, XCircle, ChevronDown, ChevronUp } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  TPathIssue,
  TPathNode,
  TPathPreviewResult,
  TPathBranch,
  TAnswerLevelPathPreviewResult,
  getLogicTargetsForBlock,
  previewAllPaths,
  previewPathFromBlock,
  previewAllAnswerBranches,
} from "@formbricks/types/surveys/path-preview";
import { TSurvey } from "@formbricks/types/surveys/types";
import { getLocalizedValue } from "@/lib/i18n";
import { getTextContent } from "@formbricks/types/surveys/validation";

interface PathPreviewProps {
  survey: TSurvey;
  selectedLanguageCode: string;
  startBlockId?: string;
  logicIndex?: number;
}

const getNodeDisplayName = (
  node: TPathNode,
  survey: TSurvey,
  selectedLanguageCode: string
): string => {
  if (node.type === "block") {
    return node.name || `Block ${(node.blockIndex ?? 0) + 1}`;
  }

  if (node.type === "element") {
    const block = survey.blocks[node.blockIndex ?? 0];
    const element = block?.elements[node.elementIndex ?? 0];
    if (element?.headline) {
      const headline = getLocalizedValue(element.headline, selectedLanguageCode);
      return getTextContent(headline) || node.elementType || "Question";
    }
    return node.elementType || "Question";
  }

  if (node.type === "ending") {
    const ending = survey.endings.find((e) => e.id === node.id);
    if (ending) {
      if (ending.type === "endScreen" && ending.headline) {
        const headline = getLocalizedValue(ending.headline, selectedLanguageCode);
        return getTextContent(headline) || "End Screen";
      }
      if (ending.type === "redirectToUrl") {
        return ending.label || "Redirect";
      }
    }
    return node.name || "Ending";
  }

  return node.id;
};

const getIssueIcon = (issue: TPathIssue) => {
  switch (issue.type) {
    case "cycle":
      return <RotateCcw className="h-4 w-4" />;
    case "invalidJump":
    case "missingTarget":
      return <XCircle className="h-4 w-4" />;
    default:
      return <AlertTriangle className="h-4 w-4" />;
  }
};

const getIssueTypeLabel = (issue: TPathIssue, t: (key: string) => string): string => {
  switch (issue.type) {
    case "cycle":
      return t("environments.surveys.edit.issue_cycle");
    case "invalidJump":
      return t("environments.surveys.edit.issue_invalid_jump");
    case "missingTarget":
      return t("environments.surveys.edit.issue_missing_target");
    default:
      return t("environments.surveys.edit.issue_unknown");
  }
};

const PathNodeItem = ({
  node,
  survey,
  selectedLanguageCode,
  isLast,
}: {
  node: TPathNode;
  survey: TSurvey;
  selectedLanguageCode: string;
  isLast: boolean;
}) => {
  const displayName = getNodeDisplayName(node, survey, selectedLanguageCode);

  const getNodeIcon = () => {
    switch (node.type) {
      case "block":
        return <div className="h-2 w-2 rounded-full bg-slate-400" />;
      case "element":
        return <div className="h-2 w-2 rounded-full bg-blue-400" />;
      case "ending":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      default:
        return <div className="h-2 w-2 rounded-full bg-slate-400" />;
    }
  };

  return (
    <div className="flex items-center gap-2">
      <div className="flex flex-col items-center">
        {getNodeIcon()}
        {!isLast && <div className="mt-1 h-4 w-px bg-slate-300" />}
      </div>
      <div
        className={`flex-1 rounded px-2 py-1 text-sm ${node.type === "ending" ? "bg-green-50 text-green-700" : node.type === "block" ? "bg-slate-100 text-slate-700 font-medium" : "text-slate-600"}`}>
        {displayName}
      </div>
    </div>
  );
};

const PathPreviewResult = ({
  result,
  survey,
  selectedLanguageCode,
  title,
}: {
  result: TPathPreviewResult;
  survey: TSurvey;
  selectedLanguageCode: string;
  title?: string;
}) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-2">
      {title && <h4 className="text-sm font-medium text-slate-700">{title}</h4>}

      {result.path.length === 0 ? (
        <p className="text-sm text-slate-500">{t("environments.surveys.edit.no_path_found")}</p>
      ) : (
        <div className="space-y-1">
          {result.path.map((node, index) => (
            <PathNodeItem
              key={`${node.id}-${index}`}
              node={node}
              survey={survey}
              selectedLanguageCode={selectedLanguageCode}
              isLast={index === result.path.length - 1}
            />
          ))}
        </div>
      )}

      {result.issues.length > 0 && (
        <div className="mt-3 space-y-2">
          {result.issues.map((issue, index) => (
            <div key={index} className="flex items-start gap-2 rounded bg-red-50 p-2">
              <span className="text-red-500">{getIssueIcon(issue)}</span>
              <div className="flex-1">
                <p className="text-xs font-medium text-red-700">{getIssueTypeLabel(issue, t)}</p>
                <p className="text-xs text-red-600">{issue.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {result.reachesEnding && (
        <div className="mt-2 flex items-center gap-2 rounded bg-green-50 p-2">
          <CheckCircle className="h-4 w-4 text-green-500" />
          <span className="text-xs text-green-700">{t("environments.surveys.edit.path_reaches_ending")}</span>
        </div>
      )}
    </div>
  );
};

const PathBranchCard = ({
  branch,
  survey,
  selectedLanguageCode,
  index,
  isFirst,
}: {
  branch: TPathBranch;
  survey: TSurvey;
  selectedLanguageCode: string;
  index: number;
  isFirst: boolean;
}) => {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(isFirst);

  const hasIssues = branch.issues.length > 0;
  const isFallback = branch.logicIndex === -1;

  return (
    <div className={`rounded-lg border ${hasIssues ? "border-red-200" : "border-slate-200"} overflow-hidden`}>
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className={`w-full flex items-center justify-between p-3 ${hasIssues ? "bg-red-50" : "bg-slate-50"}`}>
        <div className="flex items-center gap-2">
          {hasIssues && <AlertTriangle className="h-4 w-4 text-red-500" />}
          {branch.reachesEnding && <CheckCircle className="h-4 w-4 text-green-500" />}
          <div className="text-left">
            <p className="text-sm font-medium text-slate-700">
              {t("environments.surveys.edit.path")} {index + 1}
            </p>
            <p className="text-xs text-slate-500">
              {branch.description || (isFallback ? "Fallback" : branch.logicDescription)}
            </p>
            {branch.answerChoices.length > 0 && (
              <p className="text-xs text-blue-600 mt-1">
                {t("environments.surveys.edit.selected_answers")}:{" "}
                {branch.answerChoices.map((c) => c.choiceLabel || c.choiceId).join(", ")}
              </p>
            )}
          </div>
        </div>
        {isExpanded ? (
          <ChevronUp className="h-4 w-4 text-slate-500" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-500" />
        )}
      </button>

      {isExpanded && (
        <div className="p-3">
          <PathPreviewResult
            result={{
              path: branch.path,
              issues: branch.issues,
              reachesEnding: branch.reachesEnding,
              endingId: branch.endingId,
            }}
            survey={survey}
            selectedLanguageCode={selectedLanguageCode}
          />
        </div>
      )}
    </div>
  );
};

const AnswerLevelPathPreview = ({
  result,
  survey,
  selectedLanguageCode,
}: {
  result: TAnswerLevelPathPreviewResult;
  survey: TSurvey;
  selectedLanguageCode: string;
}) => {
  const { t } = useTranslation();

  if (result.branches.length === 0) {
    return (
      <div className="text-sm text-slate-500">
        {t("environments.surveys.edit.no_answer_branches_found")}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-slate-700">
          {t("environments.surveys.edit.all_possible_paths")} ({result.branches.length})
        </h4>
        {result.hasCycles && (
          <span className="flex items-center gap-1 text-xs text-red-600">
            <RotateCcw className="h-3 w-3" />
            {t("environments.surveys.edit.cycles_detected")}
          </span>
        )}
        {result.hasInvalidJumps && (
          <span className="flex items-center gap-1 text-xs text-red-600">
            <XCircle className="h-3 w-3" />
            {t("environments.surveys.edit.invalid_jumps_detected")}
          </span>
        )}
      </div>

      {result.branches.map((branch, index) => (
        <PathBranchCard
          key={branch.branchId}
          branch={branch}
          survey={survey}
          selectedLanguageCode={selectedLanguageCode}
          index={index}
          isFirst={index === 0}
        />
      ))}

      {result.allIssues.length > 0 && (
        <div className="mt-4">
          <h4 className="mb-2 text-sm font-medium text-red-600">
            {t("environments.surveys.edit.issues_found")} ({result.allIssues.length})
          </h4>
          <div className="space-y-2">
            {result.allIssues.map((issue, index) => (
              <div key={index} className="flex items-start gap-2 rounded bg-red-50 p-2">
                <span className="text-red-500">{getIssueIcon(issue)}</span>
                <div className="flex-1">
                  <p className="text-xs font-medium text-red-700">{getIssueTypeLabel(issue, t)}</p>
                  <p className="text-xs text-red-600">{issue.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const PathPreview = ({ survey, selectedLanguageCode, startBlockId, logicIndex }: PathPreviewProps) => {
  const { t } = useTranslation();

  const pathResult = useMemo(() => {
    if (!startBlockId) return null;
    return previewPathFromBlock(survey, startBlockId, logicIndex);
  }, [survey, startBlockId, logicIndex]);

  const allPathsResult = useMemo(() => {
    return previewAllPaths(survey);
  }, [survey]);

  const answerBranchesResult = useMemo(() => {
    if (!startBlockId) return null;
    return previewAllAnswerBranches(survey, startBlockId, selectedLanguageCode);
  }, [survey, startBlockId, selectedLanguageCode]);

  const availableTargets = useMemo(() => {
    if (!startBlockId) return [];
    const block = survey.blocks.find((b) => b.id === startBlockId);
    if (!block) return [];
    return getLogicTargetsForBlock(block);
  }, [survey, startBlockId]);

  if (!startBlockId) {
    return (
      <div className="space-y-4">
        <div>
          <h3 className="mb-2 text-sm font-medium text-slate-700">
            {t("environments.surveys.edit.all_possible_paths")}
          </h3>
          <p className="text-xs text-slate-500">
            {t("environments.surveys.edit.select_a_question_to_see_path_preview")}
          </p>
        </div>

        {allPathsResult.paths.length > 0 && (
          <div className="space-y-4">
            {allPathsResult.paths.map((result, index) => (
              <div key={index} className="rounded-lg border border-slate-200 p-3">
                <PathPreviewResult
                  result={result}
                  survey={survey}
                  selectedLanguageCode={selectedLanguageCode}
                  title={`${t("environments.surveys.edit.path")} ${index + 1}`}
                />
              </div>
            ))}
          </div>
        )}

        {allPathsResult.allIssues.length > 0 && (
          <div className="mt-4">
            <h4 className="mb-2 text-sm font-medium text-red-600">
              {t("environments.surveys.edit.issues_found")} ({allPathsResult.allIssues.length})
            </h4>
            <div className="space-y-2">
              {allPathsResult.allIssues.map((issue, index) => (
                <div key={index} className="flex items-start gap-2 rounded bg-red-50 p-2">
                  <span className="text-red-500">{getIssueIcon(issue)}</span>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-red-700">{getIssueTypeLabel(issue, t)}</p>
                    <p className="text-xs text-red-600">{issue.message}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="mb-2 text-sm font-medium text-slate-700">
          {t("environments.surveys.edit.path_preview")}
        </h3>
      </div>

      {answerBranchesResult && answerBranchesResult.branches.length > 0 ? (
        <AnswerLevelPathPreview
          result={answerBranchesResult}
          survey={survey}
          selectedLanguageCode={selectedLanguageCode}
        />
      ) : (
        pathResult && (
          <div className="rounded-lg border border-slate-200 p-3">
            <PathPreviewResult
              result={pathResult}
              survey={survey}
              selectedLanguageCode={selectedLanguageCode}
            />
          </div>
        )
      )}

      {availableTargets.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-medium text-slate-700">
            {t("environments.surveys.edit.all_jump_targets")}
          </h4>
          <div className="space-y-1">
            {availableTargets.map((target, index) => {
              const isBlock = survey.blocks.some((b) => b.id === target.targetId);
              const isEnding = survey.endings.some((e) => e.id === target.targetId);
              const targetBlock = survey.blocks.find((b) => b.id === target.targetId);
              const targetEnding = survey.endings.find((e) => e.id === target.targetId);

              let targetLabel = target.targetId;
              if (targetBlock) {
                targetLabel = targetBlock.name;
              } else if (targetEnding) {
                if (targetEnding.type === "endScreen" && targetEnding.headline) {
                  const headline = getLocalizedValue(targetEnding.headline, selectedLanguageCode);
                  targetLabel = getTextContent(headline) || "End Screen";
                } else if (targetEnding.type === "redirectToUrl") {
                  targetLabel = targetEnding.label || "Redirect";
                }
              }

              const isFallback = target.logicIndex === -1;
              const isValid = isBlock || isEnding;

              return (
                <div
                  key={index}
                  className={`flex items-center gap-2 rounded px-2 py-1 text-sm ${isValid ? "bg-slate-50" : "bg-red-50"}`}>
                  <ArrowRight className="h-3 w-3 text-slate-400" />
                  <span className="flex-1">
                    {isFallback
                      ? `${t("environments.surveys.edit.fallback")}: `
                      : `${t("environments.surveys.edit.logic")} ${target.logicIndex + 1}: `}
                    <span className={isValid ? "text-slate-700" : "text-red-600"}>{targetLabel}</span>
                  </span>
                  {!isValid && <XCircle className="h-4 w-4 text-red-500" />}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
