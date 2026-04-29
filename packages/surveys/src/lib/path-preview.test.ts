import { describe, expect, test } from "vitest";
import {
  TSurvey,
  TSurveyEndScreenCard,
} from "@formbricks/types/surveys/types";
import {
  previewAllAnswerBranches,
  previewAllPaths,
  validateSurveyPaths,
  generateAllAnswerCombinationsForElement,
} from "@formbricks/types/surveys/path-preview";
import { TSurveyElementTypeEnum } from "@formbricks/types/surveys/constants";

const createMockSurvey = (overrides?: Partial<TSurvey>): TSurvey => ({
  id: "survey-1",
  name: "Test Survey",
  type: "link",
  welcomeCard: { enabled: false },
  blocks: [],
  endings: [],
  hiddenFields: { enabled: false },
  variables: [],
  languages: [],
  autoClose: null,
  delay: 0,
  displayLimit: 0,
  displayOption: "displayMultiple",
  displayPercentage: 0,
  isBackButtonHidden: false,
  isAutoProgressingEnabled: false,
  projectOverwrites: null,
  recaptcha: { enabled: false, threshold: 0.5 },
  recontactDays: null,
  segment: null,
  showLanguageSwitch: false,
  status: "inProgress",
  styling: null,
  triggers: [],
  verifyEmail: false,
  ...overrides,
});

const createEnding = (id: string, headline: string): TSurveyEndScreenCard => ({
  id,
  type: "endScreen",
  headline: { default: headline },
});

describe("Path Preview", () => {
  describe("Multi-Choice Single Questions", () => {
    test("should generate all answer combinations for single choice question", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.MultipleChoiceSingle,
                headline: { default: "Question 1" },
                subheader: { default: "Select one option" },
                required: true,
                choices: [
                  { id: "opt1", label: { default: "Option 1" } },
                  { id: "opt2", label: { default: "Option 2" } },
                  { id: "opt3", label: { default: "Option 3" } },
                ],
              },
            ],
          },
        ],
      });

      const combinations = generateAllAnswerCombinationsForElement(survey, "q1");

      expect(combinations.length).toBe(3);
      expect(combinations[0].choices.length).toBe(1);
      expect(combinations[1].choices.length).toBe(1);
      expect(combinations[2].choices.length).toBe(1);
    });

    test("should preview paths for single choice with conditional logic", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.MultipleChoiceSingle,
                headline: { default: "Question 1" },
                subheader: { default: "Select one option" },
                required: true,
                choices: [
                  { id: "opt1", label: { default: "Option 1" } },
                  { id: "opt2", label: { default: "Option 2" } },
                ],
              },
            ],
            logic: [
              {
                id: "logic-1",
                conditions: {
                  id: "cg-1",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-1",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "equals",
                      rightOperand: { type: "static", value: "opt1" },
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-1",
                    objective: "jumpToBlock",
                    target: "block-2",
                  },
                ],
              },
              {
                id: "logic-2",
                conditions: {
                  id: "cg-2",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-2",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "equals",
                      rightOperand: { type: "static", value: "opt2" },
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-2",
                    objective: "jumpToBlock",
                    target: "block-3",
                  },
                ],
              },
            ],
          },
          {
            id: "block-2",
            name: "Block 2",
            elements: [
              {
                id: "q2",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 2" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logicFallback: "ending-1",
          },
          {
            id: "block-3",
            name: "Block 3",
            elements: [
              {
                id: "q3",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 3" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logicFallback: "ending-2",
          },
        ],
        endings: [createEnding("ending-1", "Ending 1"), createEnding("ending-2", "Ending 2")],
      });

      const result = previewAllAnswerBranches(survey, "block-1");

      expect(result.branches.length).toBeGreaterThan(0);
    });
  });

  describe("Multi-Choice Multi Questions", () => {
    test("should generate all answer combinations for multi-choice question", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.MultipleChoiceMulti,
                headline: { default: "Question 1" },
                subheader: { default: "Select multiple options" },
                required: true,
                choices: [
                  { id: "opt1", label: { default: "Option 1" } },
                  { id: "opt2", label: { default: "Option 2" } },
                ],
              },
            ],
          },
        ],
      });

      const combinations = generateAllAnswerCombinationsForElement(survey, "q1");

      expect(combinations.length).toBe(3);

      const choiceCounts = combinations.map((c) => c.choices.length);
      expect(choiceCounts).toContain(1);
      expect(choiceCounts).toContain(2);
    });

    test("should preview paths for multi-choice with includesOneOf logic", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.MultipleChoiceMulti,
                headline: { default: "Question 1" },
                subheader: { default: "Select multiple options" },
                required: true,
                choices: [
                  { id: "opt1", label: { default: "Option 1" } },
                  { id: "opt2", label: { default: "Option 2" } },
                  { id: "opt3", label: { default: "Option 3" } },
                ],
              },
            ],
            logic: [
              {
                id: "logic-1",
                conditions: {
                  id: "cg-1",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-1",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "includesOneOf",
                      rightOperand: { type: "static", value: ["opt1", "opt2"] },
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-1",
                    objective: "jumpToBlock",
                    target: "block-2",
                  },
                ],
              },
            ],
            logicFallback: "ending-1",
          },
          {
            id: "block-2",
            name: "Block 2",
            elements: [
              {
                id: "q2",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 2" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logicFallback: "ending-1",
          },
        ],
        endings: [createEnding("ending-1", "Ending 1")],
      });

      const result = previewAllAnswerBranches(survey, "block-1");

      expect(result.branches.length).toBeGreaterThan(0);
    });
  });

  describe("Invalid Jump Targets", () => {
    test("should detect invalid jump to non-existent block", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 1" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logic: [
              {
                id: "logic-1",
                conditions: {
                  id: "cg-1",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-1",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "isSubmitted",
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-1",
                    objective: "jumpToBlock",
                    target: "non-existent-block",
                  },
                ],
              },
            ],
          },
        ],
        endings: [createEnding("ending-1", "Ending 1")],
      });

      const issues = validateSurveyPaths(survey);
      const invalidIssues = issues.filter((i) => i.type === "invalidJump");

      expect(invalidIssues.length).toBeGreaterThan(0);
    });

    test("should detect missing jump target (neither block nor ending)", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 1" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logic: [
              {
                id: "logic-1",
                conditions: {
                  id: "cg-1",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-1",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "isSubmitted",
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-1",
                    objective: "jumpToBlock",
                    target: "invalid-id",
                  },
                ],
              },
            ],
          },
        ],
        endings: [createEnding("ending-1", "Ending 1")],
      });

      const issues = validateSurveyPaths(survey);
      const missingIssues = issues.filter((i) => i.type === "missingTarget");

      expect(missingIssues.length).toBeGreaterThan(0);
    });

    test("should detect invalid fallback target", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 1" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logicFallback: "non-existent-ending",
          },
        ],
        endings: [createEnding("ending-1", "Ending 1")],
      });

      const issues = validateSurveyPaths(survey);

      expect(issues.length).toBeGreaterThan(0);
    });
  });

  describe("Cycle Detection", () => {
    test("should detect direct cycle between two blocks", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 1" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logic: [
              {
                id: "logic-1",
                conditions: {
                  id: "cg-1",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-1",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "isSubmitted",
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-1",
                    objective: "jumpToBlock",
                    target: "block-2",
                  },
                ],
              },
            ],
          },
          {
            id: "block-2",
            name: "Block 2",
            elements: [
              {
                id: "q2",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 2" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logic: [
              {
                id: "logic-2",
                conditions: {
                  id: "cg-2",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-2",
                      leftOperand: { type: "element", value: "q2" },
                      operator: "isSubmitted",
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-2",
                    objective: "jumpToBlock",
                    target: "block-1",
                  },
                ],
              },
            ],
          },
        ],
        endings: [createEnding("ending-1", "Ending 1")],
      });

      const result = previewAllPaths(survey);

      expect(result.hasCycles).toBe(true);
    });

    test("should detect cycle in longer chain", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 1" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logic: [
              {
                id: "logic-1",
                conditions: {
                  id: "cg-1",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-1",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "isSubmitted",
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-1",
                    objective: "jumpToBlock",
                    target: "block-2",
                  },
                ],
              },
            ],
          },
          {
            id: "block-2",
            name: "Block 2",
            elements: [
              {
                id: "q2",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 2" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logic: [
              {
                id: "logic-2",
                conditions: {
                  id: "cg-2",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-2",
                      leftOperand: { type: "element", value: "q2" },
                      operator: "isSubmitted",
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-2",
                    objective: "jumpToBlock",
                    target: "block-3",
                  },
                ],
              },
            ],
          },
          {
            id: "block-3",
            name: "Block 3",
            elements: [
              {
                id: "q3",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 3" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logic: [
              {
                id: "logic-3",
                conditions: {
                  id: "cg-3",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-3",
                      leftOperand: { type: "element", value: "q3" },
                      operator: "isSubmitted",
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-3",
                    objective: "jumpToBlock",
                    target: "block-1",
                  },
                ],
              },
            ],
          },
        ],
        endings: [createEnding("ending-1", "Ending 1")],
      });

      const result = previewAllPaths(survey);

      expect(result.hasCycles).toBe(true);
    });

    test("should not detect cycle when path ends at ending", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 1" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logic: [
              {
                id: "logic-1",
                conditions: {
                  id: "cg-1",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-1",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "isSubmitted",
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-1",
                    objective: "jumpToBlock",
                    target: "block-2",
                  },
                ],
              },
            ],
          },
          {
            id: "block-2",
            name: "Block 2",
            elements: [
              {
                id: "q2",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 2" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logic: [
              {
                id: "logic-2",
                conditions: {
                  id: "cg-2",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-2",
                      leftOperand: { type: "element", value: "q2" },
                      operator: "isSubmitted",
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-2",
                    objective: "jumpToBlock",
                    target: "ending-1",
                  },
                ],
              },
            ],
          },
        ],
        endings: [createEnding("ending-1", "Ending 1")],
      });

      const result = previewAllPaths(survey);

      expect(result.hasCycles).toBe(false);
    });
  });

  describe("Combined Scenarios", () => {
    test("should detect both cycles and invalid jumps in same survey", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.MultipleChoiceSingle,
                headline: { default: "Question 1" },
                subheader: { default: "Select one option" },
                required: true,
                choices: [
                  { id: "opt1", label: { default: "Option 1" } },
                  { id: "opt2", label: { default: "Option 2" } },
                  { id: "opt3", label: { default: "Option 3" } },
                ],
              },
            ],
            logic: [
              {
                id: "logic-1",
                conditions: {
                  id: "cg-1",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-1",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "equals",
                      rightOperand: { type: "static", value: "opt1" },
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-1",
                    objective: "jumpToBlock",
                    target: "block-2",
                  },
                ],
              },
              {
                id: "logic-2",
                conditions: {
                  id: "cg-2",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-2",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "equals",
                      rightOperand: { type: "static", value: "opt2" },
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-2",
                    objective: "jumpToBlock",
                    target: "block-1",
                  },
                ],
              },
              {
                id: "logic-3",
                conditions: {
                  id: "cg-3",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-3",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "equals",
                      rightOperand: { type: "static", value: "opt3" },
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-3",
                    objective: "jumpToBlock",
                    target: "non-existent-block",
                  },
                ],
              },
            ],
          },
          {
            id: "block-2",
            name: "Block 2",
            elements: [
              {
                id: "q2",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 2" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logicFallback: "ending-1",
          },
        ],
        endings: [createEnding("ending-1", "Ending 1")],
      });

      const result = previewAllPaths(survey);

      expect(result.hasCycles).toBe(true);
      expect(result.hasInvalidJumps).toBe(true);
    });

    test("validateSurveyPaths should return all issues", () => {
      const survey = createMockSurvey({
        blocks: [
          {
            id: "block-1",
            name: "Block 1",
            elements: [
              {
                id: "q1",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 1" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logic: [
              {
                id: "logic-1",
                conditions: {
                  id: "cg-1",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-1",
                      leftOperand: { type: "element", value: "q1" },
                      operator: "isSubmitted",
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-1",
                    objective: "jumpToBlock",
                    target: "block-2",
                  },
                ],
              },
            ],
          },
          {
            id: "block-2",
            name: "Block 2",
            elements: [
              {
                id: "q2",
                type: TSurveyElementTypeEnum.OpenText,
                headline: { default: "Question 2" },
                subheader: { default: "Enter text" },
                required: true,
                inputType: "text",
                charLimit: { enabled: false },
              },
            ],
            logic: [
              {
                id: "logic-2",
                conditions: {
                  id: "cg-2",
                  connector: "and",
                  conditions: [
                    {
                      id: "cond-2",
                      leftOperand: { type: "element", value: "q2" },
                      operator: "isSubmitted",
                    },
                  ],
                },
                actions: [
                  {
                    id: "action-2",
                    objective: "jumpToBlock",
                    target: "block-1",
                  },
                ],
              },
            ],
          },
        ],
        endings: [createEnding("ending-1", "Ending 1")],
      });

      const issues = validateSurveyPaths(survey);
      const cycleIssues = issues.filter((i) => i.type === "cycle");

      expect(cycleIssues.length).toBeGreaterThan(0);
    });
  });
});
