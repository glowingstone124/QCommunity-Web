const specialImageMap: Record<string, string> = {
    PixelFantasia: 'https://bucket.glowingstone.cn/pixel_fantasia.png',
    'Shinra-Bansho': 'https://shinrabansho-music.com/sekaiseifuku/logo2.webp',
}

export function getSpecialImage(special: string): string | null {
    for (const key in specialImageMap) {
        if (special.includes(key)) {
            return specialImageMap[key]
        }
    }
    return null
}

export const rarityMap: Record<number, { style: string }> = {
    1: { style: 'common' },
    2: { style: 'uncommon' },
    3: { style: 'rare' },
    4: { style: 'limited' },
}

export function groupCardsBySpecial<T extends { special: string }>(
    cards: T[]
): Record<string, T[]> {
    const groups: Record<string, T[]> = {}
    for (const card of cards) {
        if (!groups[card.special]) {
            groups[card.special] = []
        }
        groups[card.special].push(card)
    }
    return groups
}
