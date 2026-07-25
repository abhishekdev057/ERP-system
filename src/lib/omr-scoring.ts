export type ScorableAnswer = {
  question: number;
  value: string | null;
  status: string;
};

export type OmrScore = {
  correctCount: number;
  incorrectCount: number;
  blankCount: number;
  score: number;
  maxScore: number;
};

/**
 * Scores a set of extracted answers against an answer key. An empty
 * answer key is a valid state -- OMR reading/extraction never depends on
 * the key existing, since the key can be supplied before or after
 * extraction (or never, for pure data-capture use). Shared between the
 * extract route (initial scoring) and the test-update route (re-scoring
 * already-extracted results when the key is added or changed later).
 */
export function scoreAnswers(
  answers: ScorableAnswer[],
  answerKey: string[],
  marksPerCorrect: number,
  negativeMarks: number,
): OmrScore {
  if (!answerKey.length) {
    return {
      correctCount: 0,
      incorrectCount: 0,
      blankCount: answers.filter((answer) => !answer.value).length,
      score: 0,
      maxScore: 0,
    };
  }
  const answerMap = new Map(answers.map((answer) => [answer.question, answer]));
  let correctCount = 0;
  let incorrectCount = 0;
  let blankCount = 0;
  answerKey.forEach((key, index) => {
    const answer = answerMap.get(index + 1);
    if (!answer?.value || answer.status !== "single") blankCount += 1;
    else if (answer.value === key.toUpperCase()) correctCount += 1;
    else incorrectCount += 1;
  });
  return {
    correctCount,
    incorrectCount,
    blankCount,
    score: Math.round((correctCount * marksPerCorrect - incorrectCount * negativeMarks) * 100) / 100,
    maxScore: Math.round(answerKey.length * marksPerCorrect * 100) / 100,
  };
}
