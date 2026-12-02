/**
 * 刷题进度本地存储（localStorage）。
 *
 * 只记录答题结果与错题，不保存题面，题库更新后依然兼容。
 * 存储结构：
 *   { version: 1, attempts: { [questionId]: { a: 用户答案, t: 首次作答时间戳 } },
 *     stats: { answered, correct }, wrong: { [questionId]: 最近一次答错时间戳 } }
 */

import type { QuizChapter, QuizQuestion } from "@/data/quiz/types";

const STORAGE_KEY = "quiz:computer-network:v1";
const VERSION = 1;

export type OptionKey = "A" | "B" | "C" | "D";

export interface QuizState {
	version: number;
	attempts: Record<string, { a: OptionKey; t: number }>;
	stats: { answered: number; correct: number };
	wrong: Record<string, number>;
}

export interface ChapterProgress {
	answered: number;
	correct: number;
	total: number;
}

function emptyState(): QuizState {
	return {
		version: VERSION,
		attempts: {},
		stats: { answered: 0, correct: 0 },
		wrong: {},
	};
}

export function loadState(): QuizState {
	if (typeof localStorage === "undefined") return emptyState();
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return emptyState();
		const parsed = JSON.parse(raw) as QuizState;
		if (parsed.version !== VERSION) return emptyState();
		return {
			...emptyState(),
			...parsed,
			attempts: parsed.attempts ?? {},
			stats: parsed.stats ?? { answered: 0, correct: 0 },
			wrong: parsed.wrong ?? {},
		};
	} catch {
		return emptyState();
	}
}

function saveState(state: QuizState): void {
	if (typeof localStorage === "undefined") return;
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
	} catch {
		// 隐私模式或配额不足时静默失败，不影响刷题
	}
}

export interface AnswerResult {
	correct: boolean;
	/** 是否为本轮第一次作答 */
	firstTry: boolean;
}

/** 记录一次作答并返回判分信息 */
export function recordAnswer(
	state: QuizState,
	question: QuizQuestion,
	choice: OptionKey,
): AnswerResult {
	const correct = choice === question.answer;
	const previous = state.attempts[question.id];
	const firstTry = previous === undefined;

	if (correct) delete state.wrong[question.id];
	else state.wrong[question.id] = Date.now();

	state.stats.answered += 1;
	if (correct) state.stats.correct += 1;

	state.attempts[question.id] = { a: choice, t: previous?.t ?? Date.now() };
	saveState(state);
	return { correct, firstTry };
}

export function getQuestionAnswer(
	state: QuizState,
	questionId: string,
): OptionKey | undefined {
	return state.attempts[questionId]?.a;
}

export function getChapterProgress(
	state: QuizState,
	chapter: QuizChapter,
): ChapterProgress {
	let answered = 0;
	let correct = 0;
	for (const question of chapter.questions) {
		if (state.attempts[question.id]) {
			answered += 1;
			if (state.attempts[question.id].a === question.answer) correct += 1;
		}
	}
	return { answered, correct, total: chapter.questions.length };
}

export function getWrongQuestions(
	state: QuizState,
	chapters: QuizChapter[],
): QuizQuestion[] {
	const byId = new Map<string, QuizQuestion>();
	for (const chapter of chapters) {
		for (const question of chapter.questions) byId.set(question.id, question);
	}
	return Object.keys(state.wrong)
		.sort((a, b) => (state.wrong[b] ?? 0) - (state.wrong[a] ?? 0))
		.map((id) => byId.get(id))
		.filter((question): question is QuizQuestion => question !== undefined);
}

export function resetState(): QuizState {
	const state = emptyState();
	saveState(state);
	return state;
}

export function shuffle<T>(items: T[]): T[] {
	const result = items.slice();
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[result[i], result[j]] = [result[j], result[i]];
	}
	return result;
}
