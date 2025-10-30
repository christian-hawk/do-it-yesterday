/**
 * Utility functions for fuzzy string matching and comparison
 * Used for cross-verifying parsed data against master database
 */

/**
 * Calculate Levenshtein distance between two strings
 * @param str1 First string
 * @param str2 Second string
 * @returns Number of edits needed to transform str1 into str2
 */
export function levenshteinDistance(str1: string, str2: string): number {
    const len1 = str1.length;
    const len2 = str2.length;
    const matrix: number[][] = [];

    // Initialize matrix
    for (let i = 0; i <= len1; i++) {
        matrix[i] = [i];
    }
    for (let j = 0; j <= len2; j++) {
        matrix[0][j] = j;
    }

    // Fill matrix
    for (let i = 1; i <= len1; i++) {
        for (let j = 1; j <= len2; j++) {
            if (str1.charAt(i - 1) === str2.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1, // substitution
                    matrix[i][j - 1] + 1, // insertion
                    matrix[i - 1][j] + 1, // deletion
                );
            }
        }
    }

    return matrix[len1][len2];
}

/**
 * Calculate similarity score between two strings (0-1 range)
 * @param str1 First string
 * @param str2 Second string
 * @returns Similarity score where 1 = identical, 0 = completely different
 */
export function calculateSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return 0;
    if (str1 === str2) return 1;

    const distance = levenshteinDistance(str1, str2);
    const maxLength = Math.max(str1.length, str2.length);

    return maxLength === 0 ? 1 : 1 - distance / maxLength;
}

/**
 * Normalize string for comparison (lowercase, trim, remove extra spaces)
 * @param str String to normalize
 * @returns Normalized string
 */
export function normalizeString(str: string): string {
    if (!str) return '';
    return str.toLowerCase().trim().replace(/\s+/g, ' ');
}

/**
 * Check if two strings match with fuzzy logic
 * @param str1 First string
 * @param str2 Second string
 * @param threshold Minimum similarity threshold (0-1)
 * @returns Object with match result and similarity score
 */
export function fuzzyMatch(
    str1: string,
    str2: string,
    threshold: number = 0.8,
): { isMatch: boolean; similarity: number } {
    const normalized1 = normalizeString(str1);
    const normalized2 = normalizeString(str2);

    const similarity = calculateSimilarity(normalized1, normalized2);

    return {
        isMatch: similarity >= threshold,
        similarity,
    };
}

/**
 * Find best match from a list of strings
 * @param target Target string to match
 * @param candidates List of candidate strings
 * @param threshold Minimum similarity threshold
 * @returns Best match or null if no match above threshold
 */
export function findBestMatch(
    target: string,
    candidates: string[],
    threshold: number = 0.8,
): { match: string; similarity: number } | null {
    if (!target || !candidates || candidates.length === 0) return null;

    const normalizedTarget = normalizeString(target);

    let bestMatch: string | null = null;
    let bestSimilarity = 0;

    for (const candidate of candidates) {
        const normalizedCandidate = normalizeString(candidate);
        const similarity = calculateSimilarity(normalizedTarget, normalizedCandidate);

        if (similarity > bestSimilarity) {
            bestSimilarity = similarity;
            bestMatch = candidate;
        }
    }

    if (bestSimilarity >= threshold && bestMatch) {
        return { match: bestMatch, similarity: bestSimilarity };
    }

    return null;
}

/**
 * Extract numeric value from string (e.g., "6mg" -> 6)
 * @param str String containing numeric value
 * @returns Numeric value or null
 */
export function extractNumericValue(str: string): number | null {
    if (!str) return null;

    const match = str.match(/(\d+\.?\d*)/);
    return match ? parseFloat(match[1]) : null;
}

/**
 * Extract unit from string (e.g., "6mg" -> "mg")
 * @param str String containing unit
 * @returns Unit string or null
 */
export function extractUnit(str: string): string | null {
    if (!str) return null;

    const match = str.match(/(\d+\.?\d*)\s*([a-zA-Z]+)/);
    return match ? match[2].toLowerCase() : null;
}

/**
 * Check if string contains another string (case-insensitive)
 * @param str String to search in
 * @param searchTerm Term to search for
 * @returns True if contains
 */
export function containsIgnoreCase(str: string, searchTerm: string): boolean {
    if (!str || !searchTerm) return false;
    return normalizeString(str).includes(normalizeString(searchTerm));
}

/**
 * Compare two numeric values with tolerance
 * @param value1 First value
 * @param value2 Second value
 * @param tolerance Allowed difference (percentage, 0-1)
 * @returns True if values are within tolerance
 */
export function compareNumericValues(value1: number, value2: number, tolerance: number = 0.05): boolean {
    if (value1 === value2) return true;

    const diff = Math.abs(value1 - value2);
    const avg = (value1 + value2) / 2;

    return diff / avg <= tolerance;
}

/**
 * Parse product name into components (name, strength, form)
 * Example: "Neupro 6mg/24h Transdermal Patch" -> { name: "Neupro", strength: "6mg/24h", form: "Transdermal Patch" }
 * @param productName Full product name
 * @returns Parsed components
 */
export function parseProductName(productName: string): {
    name: string;
    strength: string | null;
    form: string | null;
} {
    if (!productName) {
        return { name: '', strength: null, form: null };
    }

    const normalized = productName.trim();

    // Extract strength (numbers with units)
    const strengthMatch = normalized.match(/(\d+\.?\d*\s*[a-zA-Z]+(?:\/\d+\.?\d*\s*[a-zA-Z]+)?)/);
    const strength = strengthMatch ? strengthMatch[1] : null;

    // Extract name (before strength or before first number)
    const nameParts = normalized.split(/\s+/);
    let name = '';
    for (const part of nameParts) {
        if (/\d/.test(part)) break; // Stop at first part with number
        name += (name ? ' ' : '') + part;
    }

    // Extract form (after strength)
    let form: string | null = null;
    if (strength) {
        const formMatch = normalized.split(strength)[1];
        form = formMatch ? formMatch.trim() : null;
    }

    return {
        name: name || normalized,
        strength,
        form,
    };
}
