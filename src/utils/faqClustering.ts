import {
  FaqCluster,
  SupportCategory,
  SupportTicket,
  UserRole,
} from '../types/support';

const STOP_WORDS = new Set([
  'а', 'без', 'более', 'бы', 'был', 'была', 'были', 'было', 'быть', 'в', 'вам',
  'вас', 'весь', 'во', 'вот', 'все', 'всего', 'всех', 'вы', 'где', 'да', 'даже',
  'для', 'до', 'его', 'ее', 'если', 'есть', 'еще', 'же', 'за', 'здесь', 'здравствуйте',
  'и', 'из', 'или', 'им', 'их', 'к', 'как', 'какая', 'какие', 'какой', 'каком',
  'когда', 'кого', 'кому', 'кто', 'ли', 'либо', 'мне', 'можно', 'мой', 'моя',
  'мое', 'можем', 'могу', 'мы', 'на', 'над', 'надо', 'наш', 'не', 'него', 'нее',
  'нет', 'ни', 'них', 'но', 'ну', 'нужно', 'о', 'об', 'один', 'он', 'она', 'они',
  'оно', 'от', 'очень', 'по', 'под', 'подскажите', 'пожалуйста', 'помогите',
  'после', 'почему', 'при', 'про', 'просто', 'с', 'сама', 'сами', 'сам', 'свой',
  'себе', 'себя', 'сейчас', 'скажите', 'сколько', 'со', 'так', 'также', 'такой',
  'там', 'те', 'тем', 'то', 'того', 'тоже', 'только', 'том', 'тут', 'ты', 'у',
  'уже', 'узнать', 'хочу', 'чего', 'чем', 'что', 'чтобы', 'чьи', 'эта', 'эти',
  'этим', 'это', 'этого', 'этой', 'этом', 'этот', 'эту', 'я',
]);

function stemRussianToken(token: string): string {
  if (token.length <= 4) return token;
  return token.replace(
    /(ами|ями|ого|ему|ому|ыми|ими|ать|ять|ить|еть|уть|ться|тся|ость|ение|ание|ием|ою|ею|ов|ев|ей|ам|ям|ах|ях|ом|ем|ую|юю|ий|ый|ой|ая|яя|ое|ее|ые|ие|а|я|у|ю|е|и|ы|о|ь)$/i,
    ''
  );
}

export function tokenizeRussian(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9\s]/gi, ' ');

  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const stems: string[] = [];

  for (const tok of rawTokens) {
    if (tok.length < 2 || STOP_WORDS.has(tok)) continue;
    const stemmed = stemRussianToken(tok);
    if (stemmed.length >= 2) {
      stems.push(stemmed);
    }
  }

  return stems.length > 0 ? Array.from(new Set(stems)) : rawTokens;
}

export function computeTokenSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;

  for (const item of setA) {
    if (setB.has(item)) {
      intersection++;
      continue;
    }
    // Partial prefix match for longer stems (handles close word forms)
    if (item.length >= 5) {
      for (const other of setB) {
        if (
          other.length >= 5 &&
          (other.startsWith(item.slice(0, 5)) || item.startsWith(other.slice(0, 5)))
        ) {
          intersection += 0.75;
          break;
        }
      }
    }
  }

  const union = setA.size + setB.size - Math.min(intersection, Math.min(setA.size, setB.size));
  if (union <= 0) return 0;
  return Math.min(1, intersection / union);
}

interface InternalGroup {
  tokens: string[];
  category: SupportCategory;
  tickets: SupportTicket[];
}

export function clusterFrequentQuestions(
  tickets: SupportTicket[],
  similarityThreshold = 0.28
): FaqCluster[] {
  if (tickets.length === 0) return [];

  const groups: InternalGroup[] = [];

  for (const ticket of tickets) {
    const tokens = tokenizeRussian(ticket.question);
    let bestGroup: InternalGroup | null = null;
    let bestScore = 0;

    for (const group of groups) {
      // Strongly prefer grouping within the same category unless text is nearly identical
      const sameCategory = group.category === ticket.category;
      const sim = computeTokenSimilarity(tokens, group.tokens);
      const effectiveThreshold = sameCategory ? similarityThreshold : Math.max(0.55, similarityThreshold + 0.25);

      if (sim >= effectiveThreshold && sim > bestScore) {
        bestScore = sim;
        bestGroup = group;
      }
    }

    if (bestGroup) {
      bestGroup.tickets.push(ticket);
      // Merge common tokens into group centroid lightly
      const merged = new Set([...bestGroup.tokens, ...tokens]);
      if (merged.size <= 14) {
        bestGroup.tokens = Array.from(merged);
      }
    } else {
      groups.push({
        tokens,
        category: ticket.category,
        tickets: [ticket],
      });
    }
  }

  const total = tickets.length;

  const clusters: FaqCluster[] = groups.map((group, idx) => {
    const variantCounts = new Map<string, number>();
    const roleCounts = new Map<UserRole, number>();
    let botResolvedCount = 0;
    let escalatedCount = 0;
    let unansweredCount = 0;
    let openCount = 0;

    for (const t of group.tickets) {
      const normalizedText = t.question.trim();
      variantCounts.set(normalizedText, (variantCounts.get(normalizedText) || 0) + 1);
      roleCounts.set(t.role, (roleCounts.get(t.role) || 0) + 1);

      if (t.botOutcome === 'Найден ответ') botResolvedCount++;
      else if (t.botOutcome === 'Передано администратору') escalatedCount++;
      else unansweredCount++;

      if (t.status === 'Открыто') openCount++;
    }

    const variants = Array.from(variantCounts.entries())
      .map(([text, count]) => ({ text, count }))
      .sort((a, b) => b.count - a.count || a.text.length - b.text.length);

    let dominantRole: UserRole = group.tickets[0].role;
    let maxRoleCount = 0;
    for (const [role, c] of roleCounts.entries()) {
      if (c > maxRoleCount) {
        maxRoleCount = c;
        dominantRole = role;
      }
    }

    const count = group.tickets.length;
    return {
      id: `FAQ-${idx + 1}`,
      representativeQuestion: variants[0]?.text || group.tickets[0].question,
      category: group.category,
      dominantRole,
      count,
      sharePercent: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
      botResolvedCount,
      escalatedCount,
      unansweredCount,
      openCount,
      botSuccessRate: count > 0 ? Math.round((botResolvedCount / count) * 100) : 0,
      variants,
      ticketIds: group.tickets.map((t) => t.id),
    };
  });

  return clusters.sort((a, b) => b.count - a.count || b.unansweredCount - a.unansweredCount);
}

export function searchSimilarQuestions(
  query: string,
  clusters: FaqCluster[]
): Array<{ cluster: FaqCluster; score: number }> {
  const trimmed = query.trim();
  if (!trimmed) {
    return clusters.map((cluster) => ({ cluster, score: 1 }));
  }

  const queryLower = trimmed.toLowerCase().replace(/ё/g, 'е');
  const queryTokens = tokenizeRussian(trimmed);

  const scored: Array<{ cluster: FaqCluster; score: number }> = [];

  for (const cluster of clusters) {
    let maxVariantScore = 0;
    for (const v of cluster.variants) {
      const vLower = v.text.toLowerCase().replace(/ё/g, 'е');
      if (vLower.includes(queryLower)) {
        maxVariantScore = Math.max(maxVariantScore, 0.95);
      } else {
        const vTokens = tokenizeRussian(v.text);
        const sim = computeTokenSimilarity(queryTokens, vTokens);
        maxVariantScore = Math.max(maxVariantScore, sim);
      }
    }
    if (cluster.category.toLowerCase().includes(queryLower)) {
      maxVariantScore = Math.max(maxVariantScore, 0.6);
    }

    if (maxVariantScore >= 0.18) {
      scored.push({ cluster, score: maxVariantScore });
    }
  }

  return scored.sort((a, b) => b.score - a.score || b.cluster.count - a.cluster.count);
}
